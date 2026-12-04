package dev.tracker.extras;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Exercises added to a split's workout ("split/workout" -> list, in order). Stored as a whole: saving
 * replaces everything. Logged sets for these exercises live with the day, like any other.
 */
@Service
public class ExtrasService {

    /** One added exercise, as the app sends and receives it. */
    public record Extra(String id, String name, int sets, String reps) {
    }

    private final WorkoutExtraRepository repo;

    public ExtrasService(WorkoutExtraRepository repo) {
        this.repo = repo;
    }

    @Transactional(readOnly = true)
    public Map<String, List<Extra>> all() {
        Map<String, List<Extra>> out = new TreeMap<>();
        repo.findAll().stream()
                .sorted(Comparator.comparing(WorkoutExtra::getWorkoutKey).thenComparing(WorkoutExtra::getPosition))
                .forEach(x -> out.computeIfAbsent(x.getWorkoutKey(), k -> new ArrayList<>())
                        .add(new Extra(x.getExerciseId(), x.getName(), x.getSets(), x.getReps())));
        return out;
    }

    /** Replaces all extras. An exercise listed twice for one workout is kept once, at its first place. */
    @Transactional
    public Map<String, List<Extra>> replaceAll(Map<String, List<Extra>> extras) {
        repo.deleteAllInBatch(); // runs at once, so re-adding the same exercises can't clash
        List<WorkoutExtra> rows = new ArrayList<>();
        extras.forEach((key, list) -> {
            Set<String> seen = new HashSet<>();
            int pos = 0;
            for (Extra x : list) {
                if (seen.add(x.id())) {
                    rows.add(new WorkoutExtra(key, pos++, x.id(), x.name().strip(), x.sets(), x.reps().strip()));
                }
            }
        });
        repo.saveAll(rows);
        return all();
    }
}
