package dev.tracker.day;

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

@Entity
@Table(name = "food_entry")
public class FoodEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "day_date")
    private DayLog day;

    @Column(nullable = false)
    private int position;

    @Column(nullable = false)
    private String name;

    private BigDecimal kcal;
    private BigDecimal protein;
    private BigDecimal carbs;
    private BigDecimal fat;

    /** Came from Apple Health: replaced by the next import, never by the app's own saves. */
    @Column(nullable = false)
    private boolean imported;

    protected FoodEntry() {
    }

    public FoodEntry(DayLog day, int position, String name,
                     BigDecimal kcal, BigDecimal protein, BigDecimal carbs, BigDecimal fat, boolean imported) {
        this.day = day;
        this.position = position;
        this.name = name;
        this.kcal = kcal;
        this.protein = protein;
        this.carbs = carbs;
        this.fat = fat;
        this.imported = imported;
    }

    public String getName() { return name; }
    public BigDecimal getKcal() { return kcal; }
    public BigDecimal getProtein() { return protein; }
    public BigDecimal getCarbs() { return carbs; }
    public BigDecimal getFat() { return fat; }
    public boolean isImported() { return imported; }
}
