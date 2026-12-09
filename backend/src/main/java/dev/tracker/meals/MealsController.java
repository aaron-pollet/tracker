package dev.tracker.meals;

import dev.tracker.shared.Ids;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Saved meals; see {@link MealsService}. PUT replaces them all, so a removed meal is deleted. */
@RestController
@RequestMapping("/api/meals")
public class MealsController {

    public record MealsDto(@NotNull @Size(max = 50) List<@NotNull @Valid MealDto> meals) {
    }

    public record MealDto(
            @NotNull @Pattern(regexp = Ids.ID) String id,
            @NotNull @Size(min = 1, max = 80) String name,
            @NotNull @Size(min = 1, max = 30) List<@NotNull @Valid FoodDto> foods) {
    }

    /** Same shape and limits as a logged food. */
    public record FoodDto(
            @NotNull @Size(min = 1, max = 80) String name,
            @PositiveOrZero @DecimalMax("20000") BigDecimal kcal,
            @PositiveOrZero @DecimalMax("2000") BigDecimal p,
            @PositiveOrZero @DecimalMax("2000") BigDecimal c,
            @PositiveOrZero @DecimalMax("2000") BigDecimal f) {
    }

    private final MealsService service;

    public MealsController(MealsService service) {
        this.service = service;
    }

    @GetMapping
    public MealsDto get() {
        return toDto(service.all());
    }

    @PutMapping
    public MealsDto put(@Valid @RequestBody MealsDto body) {
        return toDto(service.replaceAll(body.meals().stream()
                .map(m -> new MealsService.Meal(m.id(), m.name(), m.foods().stream()
                        .map(f -> new MealsService.Food(f.name(), f.kcal(), f.p(), f.c(), f.f()))
                        .toList()))
                .toList()));
    }

    private static MealsDto toDto(List<MealsService.Meal> meals) {
        return new MealsDto(meals.stream()
                .map(m -> new MealDto(m.id(), m.name(), m.foods().stream()
                        .map(f -> new FoodDto(f.name(), f.kcal(), f.protein(), f.carbs(), f.fat()))
                        .toList()))
                .toList());
    }
}
