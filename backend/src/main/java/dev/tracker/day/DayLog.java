package dev.tracker.day;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "day_log")
public class DayLog {

    @Id
    @Column(name = "day_date")
    private LocalDate date;

    private BigDecimal weight;

    private boolean tennis;

    @Column(name = "workout_split")
    private String workoutSplit;

    @Column(name = "workout_type")
    private String workoutType;

    @Column(name = "workout_started_at")
    private Instant workoutStartedAt;

    @Column(name = "workout_finished_at")
    private Instant workoutFinishedAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @OneToMany(mappedBy = "day", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position")
    private List<FoodEntry> foods = new ArrayList<>();

    @OneToMany(mappedBy = "day", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("exerciseId, setIndex")
    private List<WorkoutSet> sets = new ArrayList<>();

    @OneToMany(mappedBy = "day", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("part")
    private List<BodyMeasurement> measurements = new ArrayList<>();

    protected DayLog() {
    }

    public DayLog(LocalDate date) {
        this.date = date;
    }

    public LocalDate getDate() { return date; }
    public BigDecimal getWeight() { return weight; }
    public void setWeight(BigDecimal weight) { this.weight = weight; }
    public boolean isTennis() { return tennis; }
    public void setTennis(boolean tennis) { this.tennis = tennis; }
    public String getWorkoutSplit() { return workoutSplit; }
    public void setWorkoutSplit(String workoutSplit) { this.workoutSplit = workoutSplit; }
    public String getWorkoutType() { return workoutType; }
    public void setWorkoutType(String workoutType) { this.workoutType = workoutType; }
    public Instant getWorkoutStartedAt() { return workoutStartedAt; }
    public void setWorkoutStartedAt(Instant workoutStartedAt) { this.workoutStartedAt = workoutStartedAt; }
    public Instant getWorkoutFinishedAt() { return workoutFinishedAt; }
    public void setWorkoutFinishedAt(Instant workoutFinishedAt) { this.workoutFinishedAt = workoutFinishedAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
    public List<FoodEntry> getFoods() { return foods; }
    public List<WorkoutSet> getSets() { return sets; }
    public List<BodyMeasurement> getMeasurements() { return measurements; }
}
