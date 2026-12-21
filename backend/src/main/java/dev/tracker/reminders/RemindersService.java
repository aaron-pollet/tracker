package dev.tracker.reminders;

import dev.tracker.day.DayService;
import dev.tracker.reminders.ReminderSchedule.Logged;
import dev.tracker.reminders.ReminderSchedule.Reminder;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/**
 * Reminders by push notification: the phones that subscribed, when to remind, and the run that a scheduler
 * (GitHub Actions, see .github/workflows/reminders.yml) triggers every half hour. Each run sends what fell due
 * since the last one.
 */
@Service
public class RemindersService {

    /** When to remind; a null time means that reminder is off. */
    public record Settings(String timeZone, LocalTime weighIn, LocalTime workout, Set<DayOfWeek> workoutDays,
                           LocalTime checkIn) {
    }

    /** How a run went: reminders due, and messages sent. */
    public record RunResult(int due, int sent) {
    }

    /** A run after a long gap only catches up this far, so old reminders don't all arrive at once. */
    static final Duration MAX_CATCH_UP = Duration.ofHours(2);
    /** The first run looks back a little over one scheduler interval. */
    static final Duration FIRST_WINDOW = Duration.ofMinutes(31);
    private static final Settings OFF = new Settings("UTC", null, null, Set.of(), null);

    private final ReminderSettingsRepository settingsRepo;
    private final PushSubscriptionRepository subscriptions;
    private final PushSender push;
    private final DayService days;
    private final JsonMapper json;

    public RemindersService(ReminderSettingsRepository settingsRepo, PushSubscriptionRepository subscriptions,
                            PushSender push, DayService days, JsonMapper json) {
        this.settingsRepo = settingsRepo;
        this.subscriptions = subscriptions;
        this.push = push;
        this.days = days;
        this.json = json;
    }

    public boolean pushEnabled() {
        return push.enabled();
    }

    public String publicKey() {
        return push.publicKey();
    }

    @Transactional(readOnly = true)
    public Settings settings() {
        return settingsRepo.findById(ReminderSettingsRow.ID).map(RemindersService::toSettings).orElse(OFF);
    }

    @Transactional
    public Settings saveSettings(Settings s) {
        ReminderSettingsRow row = settingsRepo.findById(ReminderSettingsRow.ID)
                .orElseGet(() -> new ReminderSettingsRow(s.timeZone()));
        row.setTimeZone(s.timeZone());
        row.setWeighIn(s.weighIn());
        row.setWorkout(s.workout());
        row.setWorkoutDays(s.workoutDays().stream().sorted().map(d -> String.valueOf(d.getValue()))
                .collect(Collectors.joining(",")));
        row.setCheckIn(s.checkIn());
        return toSettings(settingsRepo.save(row));
    }

    /** Adds this phone, or updates its keys. */
    @Transactional
    public void subscribe(String endpoint, String p256dh, String auth, String appUrl, Instant now) {
        subscriptions.save(new PushSubscription(endpoint, p256dh, auth, appUrl, now));
    }

    @Transactional
    public void unsubscribe(String endpoint) {
        subscriptions.deleteById(endpoint);
    }

    /** Sends the reminders due since the last run. */
    public RunResult run(Instant now) {
        ReminderSettingsRow row = settingsRepo.findById(ReminderSettingsRow.ID).orElse(null);
        if (row == null) {
            return new RunResult(0, 0);
        }
        Instant last = row.getLastRunAt();
        Instant from = last == null || last.isBefore(now.minus(MAX_CATCH_UP)) ? now.minus(FIRST_WINDOW) : last;
        row.setLastRunAt(now);
        settingsRepo.save(row);
        Settings s = toSettings(row);
        ZoneId zone = ZoneId.of(s.timeZone());
        List<Reminder> due = ReminderSchedule.due(
                new ReminderSchedule.Settings(zone, s.weighIn(), s.workout(), s.workoutDays(), s.checkIn()),
                from, now, this::logged);
        int sent = 0;
        for (Reminder r : due) {
            sent += sendToAll(r);
        }
        return new RunResult(due.size(), sent);
    }

    /** A test notification to every subscribed phone; returns how many got it. */
    public int sendTest() {
        return sendToAll(new Reminder("Reminders are on", "This is how your reminders will look.", "#/settings"));
    }

    private Logged logged(LocalDate date) {
        return days.get(date)
                .map(d -> new Logged(d.weight() != null, DayService.trained(d.workout())))
                .orElse(new Logged(false, false));
    }

    private int sendToAll(Reminder r) {
        int sent = 0;
        for (PushSubscription sub : subscriptions.findAll()) {
            switch (push.send(sub, message(r, sub.getAppUrl()))) {
                case SENT -> sent++;
                case GONE -> subscriptions.delete(sub);
                case FAILED -> { }
            }
        }
        return sent;
    }

    /** The message as the app's service worker (Angular's ngsw) shows it; tapping opens the reminder's screen. */
    private String message(Reminder r, String appUrl) {
        String url = appUrl + r.path();
        return json.writeValueAsString(Map.of("notification", Map.of(
                "title", r.title(),
                "body", r.body(),
                "icon", appUrl + "icons/icon-192x192.png",
                "tag", r.title(),
                "data", Map.of("onActionClick", Map.of("default",
                        Map.of("operation", "navigateLastFocusedOrOpen", "url", url))))));
    }

    private static Settings toSettings(ReminderSettingsRow row) {
        Set<DayOfWeek> days = EnumSet.noneOf(DayOfWeek.class);
        Arrays.stream(row.getWorkoutDays().split(",")).filter(x -> !x.isBlank())
                .forEach(x -> days.add(DayOfWeek.of(Integer.parseInt(x.strip()))));
        return new Settings(row.getTimeZone(), row.getWeighIn(), row.getWorkout(), days, row.getCheckIn());
    }
}
