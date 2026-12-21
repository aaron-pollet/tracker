package dev.tracker.health;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;

/** The Shortcut's key (as a SHA-256) and when it last imported. One row. */
@Entity
@Table(name = "health_import")
public class HealthImport {

    static final int ID = 1;

    @Id
    private int id = ID;

    @Column(name = "key_hash", nullable = false)
    private String keyHash;

    @Column(name = "key_created_at", nullable = false)
    private Instant keyCreatedAt;

    @Column(name = "last_import_at")
    private Instant lastImportAt;

    @Column(name = "last_import_date")
    private LocalDate lastImportDate;

    protected HealthImport() {
    }

    public HealthImport(String keyHash, Instant createdAt) {
        replaceKey(keyHash, createdAt);
    }

    /** A new key: the old one stops working and the import history starts over. */
    public void replaceKey(String keyHash, Instant createdAt) {
        this.keyHash = keyHash;
        this.keyCreatedAt = createdAt;
        this.lastImportAt = null;
        this.lastImportDate = null;
    }

    public void imported(LocalDate date, Instant at) {
        this.lastImportDate = date;
        this.lastImportAt = at;
    }

    public String getKeyHash() { return keyHash; }
    public Instant getKeyCreatedAt() { return keyCreatedAt; }
    public Instant getLastImportAt() { return lastImportAt; }
    public LocalDate getLastImportDate() { return lastImportDate; }
}
