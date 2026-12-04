package dev.tracker.notes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** An exercise added to one workout of a split (see ExtrasController). */
@Entity
@Table(name = "workout_extra")
public class WorkoutExtra {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "workout_key", nullable = false)
    private String workoutKey;

    @Column(nullable = false)
    private int position;

    @Column(name = "exercise_id", nullable = false)
    private String exerciseId;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private int sets;

    @Column(nullable = false)
    private String reps;

    protected WorkoutExtra() {
    }

    public WorkoutExtra(String workoutKey, int position, String exerciseId, String name, int sets, String reps) {
        this.workoutKey = workoutKey;
        this.position = position;
        this.exerciseId = exerciseId;
        this.name = name;
        this.sets = sets;
        this.reps = reps;
    }

    public String getWorkoutKey() { return workoutKey; }
    public int getPosition() { return position; }
    public String getExerciseId() { return exerciseId; }
    public String getName() { return name; }
    public int getSets() { return sets; }
    public String getReps() { return reps; }
}
