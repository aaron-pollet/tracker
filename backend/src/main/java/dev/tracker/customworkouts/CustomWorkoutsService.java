package dev.tracker.customworkouts;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Workouts you built yourself, in the order you made them: free workouts and the days of your own split, each
 * kind its own list. Stored as a whole: saving one kind replaces that list and leaves the other alone.
 * Their exercises live with the extras ("custom/<id>", "mysplit/<id>"), their logged sets with the day.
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
    public List<Workout> all(WorkoutKind kind) {
        return repo.findAllByKindOrderByPosition(kind).stream()
                .map(w -> new Workout(w.getId(), w.getName(), w.isArchived()))
                .toList();
    }

    /** Replaces the list of this kind. A workout listed twice is kept once, at its first place. */
    @Transactional
    public List<Workout> replaceAll(WorkoutKind kind, List<Workout> workouts) {
        repo.deleteAllByKindNow(kind);
        Set<String> seen = new HashSet<>();
        List<CustomWorkout> rows = new ArrayList<>();
        for (Workout w : workouts) {
            if (seen.add(w.id())) {
                rows.add(new CustomWorkout(kind, w.id(), w.name().strip(), rows.size(), w.archived()));
            }
        }
        repo.saveAll(rows);
        return all(kind);
    }
}
