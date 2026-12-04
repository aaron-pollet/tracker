package dev.tracker.notes;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ExerciseNoteRepository extends JpaRepository<ExerciseNote, String> {
}
