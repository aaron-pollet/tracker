package dev.tracker.customworkouts;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** A workout you built yourself, or a day of your own split (see CustomWorkoutsService). */
@Entity
@Table(name = "custom_workout")
public class CustomWorkout {

    @Id
    private String id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private int position;

    @Column(nullable = false)
    private boolean archived;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private WorkoutKind kind;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected CustomWorkout() {
    }

    public CustomWorkout(WorkoutKind kind, String id, String name, int position, boolean archived) {
        this.kind = kind;
        this.id = id;
        this.name = name;
        this.position = position;
        this.archived = archived;
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public String getName() { return name; }
    public int getPosition() { return position; }
    public boolean isArchived() { return archived; }
}
