package dev.tracker.day;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;

@Entity
@Table(name = "workout_set")
public class WorkoutSet {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "day_date")
    private DayLog day;

    @Column(name = "exercise_id", nullable = false)
    private String exerciseId;

    @Column(name = "set_index", nullable = false)
    private int setIndex;

    private BigDecimal kg;
    private Integer reps;

    @Column(nullable = false)
    private boolean warmup;

    protected WorkoutSet() {
    }

    public WorkoutSet(DayLog day, String exerciseId, int setIndex, BigDecimal kg, Integer reps, boolean warmup) {
        this.day = day;
        this.exerciseId = exerciseId;
        this.setIndex = setIndex;
        this.kg = kg;
        this.reps = reps;
        this.warmup = warmup;
    }

    public String getExerciseId() { return exerciseId; }
    public int getSetIndex() { return setIndex; }
    public BigDecimal getKg() { return kg; }
    public Integer getReps() { return reps; }
    public boolean isWarmup() { return warmup; }
}
