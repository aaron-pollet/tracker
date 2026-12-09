package dev.tracker.meals;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface SavedMealRepository extends JpaRepository<SavedMeal, String> {

    List<SavedMeal> findAllByOrderByPosition();

    /** Runs at once (their foods go with them, by the foreign key), so the same ids can be saved again right after. */
    @Modifying
    @Query("delete from SavedMeal")
    void deleteAllNow();
}
