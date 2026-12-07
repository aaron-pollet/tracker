package dev.tracker.customworkouts;

import dev.tracker.shared.Ids;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Workouts you built yourself ({@code /api/custom-workouts}) and the days of your own split
 * ({@code /api/split-days}); see {@link CustomWorkoutsService}. PUT replaces that whole list.
 */
@RestController
@RequestMapping("/api")
public class CustomWorkoutsController {

    /** {@code archived} may be left out (false). */
    public record WorkoutDto(
            @NotNull @Pattern(regexp = Ids.ID) String id,
            @NotBlank @Size(max = 40) String name,
            Boolean archived) {
    }

    public record CustomWorkoutsDto(@NotNull @Size(max = 100) List<@Valid @NotNull WorkoutDto> workouts) {
    }

    private final CustomWorkoutsService service;

    public CustomWorkoutsController(CustomWorkoutsService service) {
        this.service = service;
    }

    @GetMapping("/custom-workouts")
    public CustomWorkoutsDto getFree() {
        return toDto(service.all(WorkoutKind.FREE));
    }

    @PutMapping("/custom-workouts")
    public CustomWorkoutsDto putFree(@Valid @RequestBody CustomWorkoutsDto body) {
        return toDto(service.replaceAll(WorkoutKind.FREE, fromDto(body)));
    }

    @GetMapping("/split-days")
    public CustomWorkoutsDto getSplitDays() {
        return toDto(service.all(WorkoutKind.SPLIT_DAY));
    }

    @PutMapping("/split-days")
    public CustomWorkoutsDto putSplitDays(@Valid @RequestBody CustomWorkoutsDto body) {
        return toDto(service.replaceAll(WorkoutKind.SPLIT_DAY, fromDto(body)));
    }

    private static List<CustomWorkoutsService.Workout> fromDto(CustomWorkoutsDto body) {
        return body.workouts().stream()
                .map(w -> new CustomWorkoutsService.Workout(w.id(), w.name(), Boolean.TRUE.equals(w.archived())))
                .toList();
    }

    private static CustomWorkoutsDto toDto(List<CustomWorkoutsService.Workout> workouts) {
        return new CustomWorkoutsDto(workouts.stream()
                .map(w -> new WorkoutDto(w.id(), w.name(), w.archived()))
                .toList());
    }
}
