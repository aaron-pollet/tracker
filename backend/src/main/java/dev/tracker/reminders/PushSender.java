package dev.tracker.reminders;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.interfaces.ECPrivateKey;
import java.time.Clock;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Sends Web Push messages to push services (Apple's, Google's, Mozilla's), signed with this server's VAPID
 * keys. Without keys configured, push is off.
 */
@Component
public class PushSender {

    private static final Logger log = LoggerFactory.getLogger(PushSender.class);
    /** How long a push service keeps trying to deliver to a phone that's off. */
    private static final Duration TTL = Duration.ofHours(4);
    /** The VAPID token's lifetime (push services accept up to 24 h). */
    private static final Duration TOKEN_LIFETIME = Duration.ofHours(12);

    /** What became of one message. */
    public enum Outcome { SENT, GONE, FAILED }

    private final byte[] publicKey;
    private final ECPrivateKey privateKey;
    private final String subject;
    private final Clock clock;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    public PushSender(@Value("${tracker.push.public-key:}") String publicKey,
                      @Value("${tracker.push.private-key:}") String privateKey,
                      @Value("${tracker.push.subject:}") String subject,
                      @Value("${tracker.cors-origins:}") String origins,
                      Clock clock) {
        this.clock = clock;
        this.subject = !subject.isBlank() ? subject.strip() : origins.split(",")[0].strip();
        byte[] pub = null;
        ECPrivateKey priv = null;
        if (!publicKey.isBlank() && !privateKey.isBlank()) {
            try {
                pub = WebPushCrypto.base64Url(publicKey);
                WebPushCrypto.publicKey(pub);
                priv = WebPushCrypto.privateKey(WebPushCrypto.base64Url(privateKey));
            } catch (GeneralSecurityException | IllegalArgumentException e) {
                log.warn("TRACKER_PUSH_PUBLIC_KEY / TRACKER_PUSH_PRIVATE_KEY are not valid VAPID keys: push is off");
                pub = null;
                priv = null;
            }
        }
        this.publicKey = pub;
        this.privateKey = priv;
    }

    /** Whether VAPID keys are configured. */
    public boolean enabled() {
        return privateKey != null;
    }

    /** The public key the app subscribes with (base64url), or empty when push is off. */
    public String publicKey() {
        return publicKey == null ? "" : WebPushCrypto.base64Url(publicKey);
    }

    /** Sends one message; GONE means the phone unsubscribed (forget it). */
    public Outcome send(PushSubscription to, String json) {
        if (!enabled()) {
            return Outcome.FAILED;
        }
        try {
            byte[] body = WebPushCrypto.encrypt(json.getBytes(StandardCharsets.UTF_8),
                    WebPushCrypto.base64Url(to.getP256dh()), WebPushCrypto.base64Url(to.getAuth()));
            HttpRequest req = HttpRequest.newBuilder(URI.create(to.getEndpoint()))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", WebPushCrypto.vapidAuthorization(to.getEndpoint(), subject,
                            clock.instant().plus(TOKEN_LIFETIME), privateKey, publicKey))
                    .header("Content-Encoding", "aes128gcm")
                    .header("Content-Type", "application/octet-stream")
                    .header("TTL", String.valueOf(TTL.toSeconds()))
                    .header("Urgency", "normal")
                    .POST(HttpRequest.BodyPublishers.ofByteArray(body))
                    .build();
            int status = http.send(req, HttpResponse.BodyHandlers.discarding()).statusCode();
            if (status == 404 || status == 410) {
                return Outcome.GONE;
            }
            if (status >= 300) {
                log.warn("Push service answered {} for {}", status, URI.create(to.getEndpoint()).getHost());
                return Outcome.FAILED;
            }
            return Outcome.SENT;
        } catch (GeneralSecurityException | IllegalArgumentException | IOException e) {
            log.warn("Could not send a push message: {}", e.toString());
            return Outcome.FAILED;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return Outcome.FAILED;
        }
    }
}
