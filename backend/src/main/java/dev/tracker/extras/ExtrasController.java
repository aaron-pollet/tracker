package dev.tracker.extras;

import dev.tracker.day.DayDto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Exercises added to a split's workout; see {@link ExtrasService}. PUT replaces them all. */
@RestController
@RequestMapping("/api/extras")
public class ExtrasController {

    static final String KEY = "^[A-Za-z0-9-]{1,40}/[A-Za-z0-9-]{1,40}$";

    public record ExtraDto(
            @NotNull @Pattern(regexp = DayDto.ID) @Size(max = 38) String id,
            @NotBlank @Size(max = 80) String name,
            @Min(1) @Max(20) int sets,
            @NotNull @Size(max = 20) String reps) {
    }

    public record ExtrasDto(
            @NotNull @Size(max = 100) Map<@Pattern(regexp = KEY) String, @NotNull @Size(max = 15) List<@Valid @NotNull ExtraDto>> extras) {
    }

    private final ExtrasService service;

    public ExtrasController(ExtrasService service) {
        this.service = service;
    }

    @GetMapping
    public ExtrasDto get() {
        return toDto(service.all());
    }

    @PutMapping
    public ExtrasDto put(@Valid @RequestBody ExtrasDto body) {
        Map<String, List<ExtrasService.Extra>> extras = new LinkedHashMap<>();
        body.extras().forEach((key, list) -> extras.put(key, list.stream()
                .map(x -> new ExtrasService.Extra(x.id(), x.name(), x.sets(), x.reps()))
                .toList()));
        return toDto(service.replaceAll(extras));
    }

    private static ExtrasDto toDto(Map<String, List<ExtrasService.Extra>> extras) {
        Map<String, List<ExtraDto>> out = new LinkedHashMap<>();
        extras.forEach((key, list) -> out.put(key, list.stream()
                .map(x -> new ExtraDto(x.id(), x.name(), x.sets(), x.reps()))
                .toList()));
        return new ExtrasDto(out);
    }
}
