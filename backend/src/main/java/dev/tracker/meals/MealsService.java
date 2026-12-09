package dev.tracker.meals;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Meals you saved to log again in one tap. Stored as a whole: saving replaces the list. */
@Service
public class MealsService {

    /** A saved meal, in list order. */
    public record Meal(String id, String name, List<Food> foods) {
    }

    /** One of its foods; missing amounts count as zero. */
    public record Food(String name, BigDecimal kcal, BigDecimal protein, BigDecimal carbs, BigDecimal fat) {
    }

    private final SavedMealRepository repo;

    public MealsService(SavedMealRepository repo) {
        this.repo = repo;
    }

    @Transactional(readOnly = true)
    public List<Meal> all() {
        return repo.findAllByOrderByPosition().stream()
                .map(m -> new Meal(m.getId(), m.getName(), m.getFoods().stream()
                        .map(f -> new Food(f.getName(), f.getKcal(), f.getProtein(), f.getCarbs(), f.getFat()))
                        .toList()))
                .toList();
    }

    /** Replaces every saved meal. A meal listed twice is kept once, at its first place. */
    @Transactional
    public List<Meal> replaceAll(List<Meal> meals) {
        repo.deleteAllNow();
        Set<String> seen = new HashSet<>();
        int position = 0;
        for (Meal m : meals) {
            if (!seen.add(m.id())) {
                continue;
            }
            SavedMeal row = new SavedMeal(m.id(), m.name().strip(), position++);
            int i = 0;
            for (Food f : m.foods()) {
                row.getFoods().add(new SavedMealFood(row, i++, f.name().strip(),
                        orZero(f.kcal()), orZero(f.protein()), orZero(f.carbs()), orZero(f.fat())));
            }
            repo.save(row);
        }
        return all();
    }

    private static BigDecimal orZero(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }
}
