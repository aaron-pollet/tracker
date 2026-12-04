package dev.tracker.notes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "exercise_note")
public class ExerciseNote {

    @Id
    @Column(name = "note_key")
    private String key;

    @Column(nullable = false)
    private String note;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected ExerciseNote() {
    }

    public ExerciseNote(String key) {
        this.key = key;
    }

    public String getKey() { return key; }

    public String getNote() { return note; }

    public void setNote(String note) {
        this.note = note;
        this.updatedAt = Instant.now();
    }
}
