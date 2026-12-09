package dev.tracker.reminders;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** A phone that asked for push notifications. */
@Entity
@Table(name = "push_subscription")
public class PushSubscription {

    @Id
    private String endpoint;

    @Column(nullable = false)
    private String p256dh;

    @Column(nullable = false)
    private String auth;

    @Column(name = "app_url", nullable = false)
    private String appUrl;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected PushSubscription() {
    }

    public PushSubscription(String endpoint, String p256dh, String auth, String appUrl, Instant createdAt) {
        this.endpoint = endpoint;
        this.p256dh = p256dh;
        this.auth = auth;
        this.appUrl = appUrl;
        this.createdAt = createdAt;
    }

    public String getEndpoint() { return endpoint; }
    public String getP256dh() { return p256dh; }
    public String getAuth() { return auth; }
    public String getAppUrl() { return appUrl; }
}
