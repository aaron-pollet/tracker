package dev.tracker.security;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Stateless session tokens issued after you sign in: {@code v1.<base64url(email:expiry)>.<base64url(hmac)>},
 * signed with HMAC-SHA256. Nothing is stored server-side, so rotating the secret signs everyone out.
 * A token is only accepted while its email is still the configured one, so changing that setting also revokes it.
 * Disabled (issues nothing, accepts nothing) when the secret is missing or shorter than 32 characters.
 */
public class SessionTokens {

    private static final Logger log = LoggerFactory.getLogger(SessionTokens.class);
    private static final String VERSION = "v1";
    private static final int MIN_SECRET_LENGTH = 32;
    private static final Base64.Encoder B64 = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder B64D = Base64.getUrlDecoder();

    private final SecretKeySpec key;
    private final String allowedLogin;
    private final Duration lifetime;

    public SessionTokens(String secret, String allowedLogin, Duration lifetime) {
        boolean secretOk = secret != null && secret.strip().length() >= MIN_SECRET_LENGTH;
        this.key = secretOk ? new SecretKeySpec(secret.strip().getBytes(StandardCharsets.UTF_8), "HmacSHA256") : null;
        this.allowedLogin = allowedLogin == null || allowedLogin.isBlank() ? null : allowedLogin.strip();
        this.lifetime = lifetime;
        if (key == null) {
            log.warn("tracker.session-secret is missing or shorter than {} characters: sign-in is disabled",
                    MIN_SECRET_LENGTH);
        }
        if (this.allowedLogin == null) {
            log.warn("tracker.login.email is not set: nobody can sign in");
        }
    }

    public boolean enabled() {
        return key != null && allowedLogin != null;
    }

    /** True if this is the account allowed to use the app (case-insensitive, like email addresses). */
    public boolean isAllowed(String login) {
        return allowedLogin != null && login != null && allowedLogin.equalsIgnoreCase(login);
    }

    public String issue(String login, Instant now) {
        if (!enabled() || !isAllowed(login)) {
            throw new IllegalStateException("cannot issue a session for this login");
        }
        long expires = now.plus(lifetime).getEpochSecond();
        String payload = B64.encodeToString((login + ":" + expires).getBytes(StandardCharsets.UTF_8));
        return VERSION + "." + payload + "." + B64.encodeToString(sign(VERSION + "." + payload));
    }

    /** Returns the login if the token is genuine, unexpired and for the allowed user. */
    public Optional<String> verify(String token, Instant now) {
        if (!enabled() || token == null) return Optional.empty();
        String[] parts = token.split("\\.", -1);
        if (parts.length != 3 || !VERSION.equals(parts[0])) return Optional.empty();
        try {
            byte[] given = B64D.decode(parts[2]);
            if (!MessageDigest.isEqual(sign(parts[0] + "." + parts[1]), given)) return Optional.empty();
            String payload = new String(B64D.decode(parts[1]), StandardCharsets.UTF_8);
            int sep = payload.lastIndexOf(':');
            if (sep <= 0) return Optional.empty();
            String login = payload.substring(0, sep);
            long expires = Long.parseLong(payload.substring(sep + 1));
            if (now.getEpochSecond() >= expires || !isAllowed(login)) return Optional.empty();
            return Optional.of(login);
        } catch (IllegalArgumentException e) { // bad base64 or number
            return Optional.empty();
        }
    }

    private byte[] sign(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(key);
            return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
