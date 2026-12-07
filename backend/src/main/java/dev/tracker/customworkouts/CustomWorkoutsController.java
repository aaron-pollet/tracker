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

/** Workouts you built yourself; see {@link CustomWorkoutsService}. PUT replaces them all. */
@RestController
@RequestMapping("/api/custom-workouts")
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

    @GetMapping
    public CustomWorkoutsDto get() {
        return toDto(service.all());
    }

    @PutMapping
    public CustomWorkoutsDto put(@Valid @RequestBody CustomWorkoutsDto body) {
        List<CustomWorkoutsService.Workout> workouts = body.workouts().stream()
                .map(w -> new CustomWorkoutsService.Workout(w.id(), w.name(), Boolean.TRUE.equals(w.archived())))
                .toList();
        return toDto(service.replaceAll(workouts));
    }

    private static CustomWorkoutsDto toDto(List<CustomWorkoutsService.Workout> workouts) {
        return new CustomWorkoutsDto(workouts.stream()
                .map(w -> new WorkoutDto(w.id(), w.name(), w.archived()))
                .toList());
    }
}
