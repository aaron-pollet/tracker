package dev.tracker.reminders;

import static dev.tracker.reminders.ReminderSchedule.CHECK_IN;
import static dev.tracker.reminders.ReminderSchedule.WEIGH_IN;
import static dev.tracker.reminders.ReminderSchedule.WORKOUT;
import static org.assertj.core.api.Assertions.assertThat;

import dev.tracker.reminders.ReminderSchedule.Logged;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.Set;
import org.junit.jupiter.api.Test;

class ReminderScheduleTests {

    private static final ZoneId BRUSSELS = ZoneId.of("Europe/Brussels");
    private static final ReminderSchedule.Settings S = new ReminderSchedule.Settings(BRUSSELS,
            LocalTime.of(7, 30), LocalTime.of(17, 0), Set.of(DayOfWeek.MONDAY, DayOfWeek.WEDNESDAY), LocalTime.of(19, 0));
    private static final Logged NOTHING = new Logged(false, false);

    /** A local Brussels time on a date, as an instant. */
    private static Instant at(String date, int h, int m) {
        return LocalDate.parse(date).atTime(h, m).atZone(BRUSSELS).toInstant();
    }

    @Test
    void sendsWhatFellDueInTheWindowInLocalTime() {
        // Monday 14 Dec 2026: weigh-in at 07:30 local (06:30 UTC).
        assertThat(ReminderSchedule.due(S, at("2026-12-14", 7, 15), at("2026-12-14", 7, 45), d -> NOTHING))
                .containsExactly(WEIGH_IN);
        assertThat(ReminderSchedule.due(S, at("2026-12-14", 7, 30), at("2026-12-14", 8, 0), d -> NOTHING)).isEmpty();
        assertThat(ReminderSchedule.due(S, at("2026-12-14", 16, 45), at("2026-12-14", 17, 15), d -> NOTHING))
                .containsExactly(WORKOUT);
    }

    @Test
    void workoutsOnlyOnChosenDaysAndCheckInOnSundays() {
        // Tuesday: no workout reminder.
        assertThat(ReminderSchedule.due(S, at("2026-12-15", 16, 45), at("2026-12-15", 17, 15), d -> NOTHING)).isEmpty();
        // Sunday 20 Dec: check-in at 19:00; Saturday: none.
        assertThat(ReminderSchedule.due(S, at("2026-12-20", 18, 45), at("2026-12-20", 19, 15), d -> NOTHING))
                .containsExactly(CHECK_IN);
        assertThat(ReminderSchedule.due(S, at("2026-12-19", 18, 45), at("2026-12-19", 19, 15), d -> NOTHING)).isEmpty();
    }

    @Test
    void skipsWhatIsAlreadyLogged() {
        assertThat(ReminderSchedule.due(S, at("2026-12-14", 7, 15), at("2026-12-14", 7, 45),
                d -> new Logged(true, false))).isEmpty();
        assertThat(ReminderSchedule.due(S, at("2026-12-14", 16, 45), at("2026-12-14", 17, 15),
                d -> new Logged(false, true))).isEmpty();
    }

    @Test
    void offRemindersNeverFire() {
        var off = new ReminderSchedule.Settings(BRUSSELS, null, null, Set.of(), null);
        assertThat(ReminderSchedule.due(off, at("2026-12-13", 0, 0), at("2026-12-14", 23, 0), d -> NOTHING)).isEmpty();
    }
}
