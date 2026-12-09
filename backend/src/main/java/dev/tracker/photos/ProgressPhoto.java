package dev.tracker.photos;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** A progress photo: the image bytes and when and how it was taken. */
@Entity
@Table(name = "progress_photo")
public class ProgressPhoto {

    @Id
    private UUID id;

    @Column(name = "taken_on", nullable = false)
    private LocalDate takenOn;

    @Column(nullable = false)
    private String pose;

    @Column(name = "content_type", nullable = false)
    private String contentType;

    @Column(nullable = false)
    private byte[] data;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected ProgressPhoto() {
    }

    public ProgressPhoto(UUID id, LocalDate takenOn, String pose, String contentType, byte[] data, Instant createdAt) {
        this.id = id;
        this.takenOn = takenOn;
        this.pose = pose;
        this.contentType = contentType;
        this.data = data;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public LocalDate getTakenOn() { return takenOn; }
    public String getPose() { return pose; }
    public String getContentType() { return contentType; }
    public byte[] getData() { return data; }
}
