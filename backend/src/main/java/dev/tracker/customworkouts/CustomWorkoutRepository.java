package dev.tracker.customworkouts;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CustomWorkoutRepository extends JpaRepository<CustomWorkout, String> {

    List<CustomWorkout> findAllByOrderByPosition();
}
