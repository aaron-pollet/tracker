package dev.tracker.meals;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;

/** One food of a saved meal. */
@Entity
@Table(name = "saved_meal_food")
public class SavedMealFood {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "meal_id")
    private SavedMeal meal;

    @Column(nullable = false)
    private int position;

    @Column(nullable = false)
    private String name;

    private BigDecimal kcal;
    private BigDecimal protein;
    private BigDecimal carbs;
    private BigDecimal fat;

    protected SavedMealFood() {
    }

    public SavedMealFood(SavedMeal meal, int position, String name,
                         BigDecimal kcal, BigDecimal protein, BigDecimal carbs, BigDecimal fat) {
        this.meal = meal;
        this.position = position;
        this.name = name;
        this.kcal = kcal;
        this.protein = protein;
        this.carbs = carbs;
        this.fat = fat;
    }

    public String getName() { return name; }
    public BigDecimal getKcal() { return kcal; }
    public BigDecimal getProtein() { return protein; }
    public BigDecimal getCarbs() { return carbs; }
    public BigDecimal getFat() { return fat; }
}
