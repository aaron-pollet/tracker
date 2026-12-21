package dev.tracker.day;

import dev.tracker.shared.Ids;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * One day as the frontend sees it, validated at the edge. PUT replaces the whole day, so the client
 * always sends the complete state and retries are harmless. {@code measurements} (cm by body part) may be
 * left out, by app versions that predate it: the stored ones are then kept. {@code weightImported} and a food's
 * {@code imported} say what came from Apple Health; they are only read out (the server decides them). Mapped to {@link DayService.Day} by the controller.
 */
public record DayDto(
        @NotNull LocalDate date,
        @DecimalMin("30.0") @DecimalMax("300.0") BigDecimal weight,
        Boolean weightImported,
        boolean tennis,
        @NotNull @Size(max = 100) List<@Valid Food> foods,
        @Valid Workout workout,
        @Size(max = 10) Map<@NotNull @Pattern(regexp = DayDto.BODY_PART) String,
                @NotNull @DecimalMin("10.0") @DecimalMax("300.0") BigDecimal> measurements) {

    /** The body parts that can be measured. */
    public static final String BODY_PART = "waist|chest|hips|arm|thigh|neck";

    public record Food(
            @NotNull @Size(min = 1, max = 80) String name,
            @PositiveOrZero @DecimalMax("20000") BigDecimal kcal,
            @PositiveOrZero @DecimalMax("2000") BigDecimal p,
            @PositiveOrZero @DecimalMax("2000") BigDecimal c,
            @PositiveOrZero @DecimalMax("2000") BigDecimal f,
            Boolean imported) {
    }

    /** startedAt / finishedAt come from the workout timer; either may be null. */
    public record Workout(
            @NotNull @Pattern(regexp = Ids.ID) String split,
            @NotNull @Pattern(regexp = Ids.ID) String type,
            @NotNull @Size(max = 30) Map<@Pattern(regexp = Ids.ID) String, @Size(max = 20) List<@Valid SetEntry>> sets,
            Instant startedAt,
            Instant finishedAt) {
    }

    /**
     * {@code warmup} may be left out (false): warm-ups are logged but don't count for progression. {@code pending}
     * (typed, not ticked off yet) may be left out too, by app versions that predate it: such a set counts.
     */
    public record SetEntry(
            @PositiveOrZero @DecimalMax("1000") BigDecimal kg,
            @Min(0) @Max(1000) Integer reps,
            Boolean warmup,
            Boolean pending) {
    }
}
