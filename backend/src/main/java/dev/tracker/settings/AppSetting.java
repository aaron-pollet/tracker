package dev.tracker.settings;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "app_setting")
public class AppSetting {

    @Id
    private String name;

    @Column(nullable = false)
    private String value;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected AppSetting() {
    }

    public AppSetting(String name) {
        this.name = name;
    }

    public String getValue() { return value; }

    public void setValue(String value) {
        this.value = value;
        this.updatedAt = Instant.now();
    }
}
