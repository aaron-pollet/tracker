package dev.tracker.day;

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
 * One day as the frontend sees it. PUT replaces the whole day, so the client
 * always sends the complete state and retries are harmless.
 */
public record DayDto(
        @NotNull LocalDate date,
        @DecimalMin("30.0") @DecimalMax("300.0") BigDecimal weight,
        boolean tennis,
        @NotNull @Size(max = 100) List<@Valid Food> foods,
        @Valid Workout workout) {

    public record Food(
            @NotNull @Size(min = 1, max = 80) String name,
            @PositiveOrZero @DecimalMax("20000") BigDecimal kcal,
            @PositiveOrZero @DecimalMax("2000") BigDecimal p,
            @PositiveOrZero @DecimalMax("2000") BigDecimal c,
            @PositiveOrZero @DecimalMax("2000") BigDecimal f) {
    }

    /** Split and workout ids are defined by the frontend; the API only checks their shape. */
    public static final String ID = "[A-Za-z0-9-]{1,40}";

    /** startedAt / finishedAt come from the workout timer; either may be null. */
    public record Workout(
            @NotNull @Pattern(regexp = ID) String split,
            @NotNull @Pattern(regexp = ID) String type,
            @NotNull @Size(max = 30) Map<@Pattern(regexp = ID) String, @Size(max = 20) List<@Valid SetEntry>> sets,
            Instant startedAt,
            Instant finishedAt) {

        public Workout(String split, String type, Map<String, List<SetEntry>> sets) {
            this(split, type, sets, null, null);
        }
    }

    public record SetEntry(
            @PositiveOrZero @DecimalMax("1000") BigDecimal kg,
            @Min(0) @Max(1000) Integer reps) {
    }
}
