package dev.tracker.customworkouts;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Workouts you built yourself, in the order you made them. Stored as a whole: saving replaces the list.
 * Their exercises live with the extras ("custom/<id>"), their logged sets with the day, like any other.
 */
@Service
public class CustomWorkoutsService {

    /** One workout you built; an archived one is hidden but keeps its name for old days. */
    public record Workout(String id, String name, boolean archived) {
    }

    private final CustomWorkoutRepository repo;

    public CustomWorkoutsService(CustomWorkoutRepository repo) {
        this.repo = repo;
    }

    @Transactional(readOnly = true)
    public List<Workout> all() {
        return repo.findAllByOrderByPosition().stream()
                .map(w -> new Workout(w.getId(), w.getName(), w.isArchived()))
                .toList();
    }

    /** Replaces the list. A workout listed twice is kept once, at its first place. */
    @Transactional
    public List<Workout> replaceAll(List<Workout> workouts) {
        repo.deleteAllInBatch(); // runs at once, so saving the same ids again can't clash
        Set<String> seen = new HashSet<>();
        List<CustomWorkout> rows = new ArrayList<>();
        for (Workout w : workouts) {
            if (seen.add(w.id())) {
                rows.add(new CustomWorkout(w.id(), w.name().strip(), rows.size(), w.archived()));
            }
        }
        repo.saveAll(rows);
        return all();
    }
}
