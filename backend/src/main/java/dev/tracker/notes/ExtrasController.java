package dev.tracker.notes;

import dev.tracker.day.DayDto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exercises added to a split's workout ("split/workout" -> list, in order). Synced as a whole like the
 * notes: PUT replaces everything. Logged sets for these exercises live with the day, like any other.
 */
@RestController
@RequestMapping("/api/extras")
public class ExtrasController {

    static final String KEY = "^[A-Za-z0-9-]{1,40}/[A-Za-z0-9-]{1,40}$";

    public record Extra(
            @NotNull @Pattern(regexp = DayDto.ID) @Size(max = 38) String id,
            @NotBlank @Size(max = 80) String name,
            @Min(1) @Max(20) int sets,
            @NotNull @Size(max = 20) String reps) {
    }

    public record ExtrasDto(
            @NotNull @Size(max = 100) Map<@Pattern(regexp = KEY) String, @NotNull @Size(max = 15) List<@Valid @NotNull Extra>> extras) {
    }

    private final WorkoutExtraRepository repo;

    public ExtrasController(WorkoutExtraRepository repo) {
        this.repo = repo;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public ExtrasDto get() {
        Map<String, List<Extra>> out = new TreeMap<>();
        repo.findAll().stream()
                .sorted(Comparator.comparing(WorkoutExtra::getWorkoutKey).thenComparing(WorkoutExtra::getPosition))
                .forEach(x -> out.computeIfAbsent(x.getWorkoutKey(), k -> new ArrayList<>())
                        .add(new Extra(x.getExerciseId(), x.getName(), x.getSets(), x.getReps())));
        return new ExtrasDto(out);
    }

    @PutMapping
    @Transactional
    public ExtrasDto put(@Valid @RequestBody ExtrasDto body) {
        repo.deleteAllInBatch(); // runs at once, so re-adding the same exercises can't clash
        List<WorkoutExtra> rows = new ArrayList<>();
        body.extras().forEach((key, list) -> {
            Set<String> seen = new HashSet<>();
            int pos = 0;
            for (Extra x : list) {
                if (!seen.add(x.id())) continue; // an exercise appears once per workout
                rows.add(new WorkoutExtra(key, pos++, x.id(), x.name().strip(), x.sets(), x.reps().strip()));
            }
        });
        repo.saveAll(rows);
        return get();
    }
}
