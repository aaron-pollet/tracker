package dev.tracker.reminders;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalTime;

/** The one row of reminder settings, and when reminders last ran. */
@Entity
@Table(name = "reminder_settings")
public class ReminderSettingsRow {

    static final int ID = 1;

    @Id
    private int id = ID;

    @Column(name = "time_zone", nullable = false)
    private String timeZone;

    @Column(name = "weigh_in")
    private LocalTime weighIn;

    private LocalTime workout;

    @Column(name = "workout_days", nullable = false)
    private String workoutDays = "";

    @Column(name = "check_in")
    private LocalTime checkIn;

    @Column(name = "last_run_at")
    private Instant lastRunAt;

    protected ReminderSettingsRow() {
    }

    public ReminderSettingsRow(String timeZone) {
        this.timeZone = timeZone;
    }

    public String getTimeZone() { return timeZone; }
    public void setTimeZone(String timeZone) { this.timeZone = timeZone; }
    public LocalTime getWeighIn() { return weighIn; }
    public void setWeighIn(LocalTime weighIn) { this.weighIn = weighIn; }
    public LocalTime getWorkout() { return workout; }
    public void setWorkout(LocalTime workout) { this.workout = workout; }
    public String getWorkoutDays() { return workoutDays; }
    public void setWorkoutDays(String workoutDays) { this.workoutDays = workoutDays; }
    public LocalTime getCheckIn() { return checkIn; }
    public void setCheckIn(LocalTime checkIn) { this.checkIn = checkIn; }
    public Instant getLastRunAt() { return lastRunAt; }
    public void setLastRunAt(Instant lastRunAt) { this.lastRunAt = lastRunAt; }
}
