package dev.tracker.reminders;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.function.Function;

/**
 * Which reminders are due between two runs: each reminder's time on each local day in the window. A weigh-in
 * or workout reminder is skipped when that day already has a weight or a workout logged.
 */
final class ReminderSchedule {

    /** When to remind; a null time means that reminder is off. */
    record Settings(ZoneId zone, LocalTime weighIn, LocalTime workout, Set<DayOfWeek> workoutDays, LocalTime checkIn) {
    }

    /** What a day already has logged. */
    record Logged(boolean weight, boolean workout) {
    }

    /** A notification to send; {@code path} is the app screen it opens (e.g. "#/today"). */
    record Reminder(String title, String body, String path) {
    }

    static final Reminder WEIGH_IN = new Reminder("Morning weigh-in", "Step on the scale before breakfast and log it.", "#/today");
    static final Reminder WORKOUT = new Reminder("Workout day", "Time to train: your workout is ready in the app.", "#/train");
    static final Reminder CHECK_IN = new Reminder("Weekly check-in", "See how your week went and what to change.", "#/progress");

    private ReminderSchedule() {
    }

    /** Reminders whose time falls in (from, to], oldest day first. */
    static List<Reminder> due(Settings s, Instant from, Instant to, Function<LocalDate, Logged> logged) {
        List<Reminder> out = new ArrayList<>();
        LocalDate first = from.atZone(s.zone()).toLocalDate();
        LocalDate last = to.atZone(s.zone()).toLocalDate();
        for (LocalDate day = first; !day.isAfter(last); day = day.plusDays(1)) {
            LocalDate d = day;
            boolean weighIn = at(s, d, s.weighIn(), from, to);
            boolean workout = at(s, d, s.workout(), from, to) && s.workoutDays().contains(d.getDayOfWeek());
            boolean checkIn = at(s, d, s.checkIn(), from, to) && d.getDayOfWeek() == DayOfWeek.SUNDAY;
            Logged l = weighIn || workout ? logged.apply(d) : new Logged(false, false);
            if (weighIn && !l.weight()) {
                out.add(WEIGH_IN);
            }
            if (workout && !l.workout()) {
                out.add(WORKOUT);
            }
            if (checkIn) {
                out.add(CHECK_IN);
            }
        }
        return out;
    }

    private static boolean at(Settings s, LocalDate day, LocalTime time, Instant from, Instant to) {
        if (time == null) {
            return false;
        }
        Instant when = day.atTime(time).atZone(s.zone()).toInstant();
        return when.isAfter(from) && !when.isAfter(to);
    }
}
