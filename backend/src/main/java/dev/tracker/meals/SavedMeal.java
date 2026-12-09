package dev.tracker.meals;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.List;

/** A meal you saved: its name, place in the list and foods. */
@Entity
@Table(name = "saved_meal")
public class SavedMeal {

    @Id
    private String id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private int position;

    @OneToMany(mappedBy = "meal", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position")
    private List<SavedMealFood> foods = new ArrayList<>();

    protected SavedMeal() {
    }

    public SavedMeal(String id, String name, int position) {
        this.id = id;
        this.name = name;
        this.position = position;
    }

    public String getId() { return id; }
    public String getName() { return name; }
    public List<SavedMealFood> getFoods() { return foods; }
}
