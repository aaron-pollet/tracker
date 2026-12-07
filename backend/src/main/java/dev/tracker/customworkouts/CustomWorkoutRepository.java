package dev.tracker.customworkouts;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CustomWorkoutRepository extends JpaRepository<CustomWorkout, String> {

    List<CustomWorkout> findAllByKindOrderByPosition(WorkoutKind kind);

    /** Runs at once, so saving the same ids again right after can't clash. */
    @Modifying
    @Query("delete from CustomWorkout w where w.kind = :kind")
    void deleteAllByKindNow(@Param("kind") WorkoutKind kind);
}
