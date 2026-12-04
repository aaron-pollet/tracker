package dev.tracker.security;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * Single-user sign-in: {@code POST /auth/login {"email", "password"}} returns {@code {"token"}}, a session token
 * for the API. The account is configured, not stored: an email and a bcrypt hash of the password.
 * After too many wrong attempts in a short window, sign-in is paused for everyone (there is only one user),
 * which keeps password guessing impractically slow.
 */
@RestController
public class LoginController {

    private static final Logger log = LoggerFactory.getLogger(LoginController.class);
    static final int MAX_FAILURES = 10;
    static final Duration WINDOW = Duration.ofMinutes(15);

    private final BCryptPasswordEncoder bcrypt = new BCryptPasswordEncoder();
    private final SessionTokens sessions;
    private final Clock clock;
    private final String email;
    private final String passwordHash;
    private final Deque<Instant> failures = new ArrayDeque<>();
    /** Checked when the email is wrong, so a wrong email takes as long as a wrong password. */
    private final String dummyHash;

    public LoginController(
            SessionTokens sessions,
            Clock clock,
            @Value("${tracker.login.email:}") String email,
            @Value("${tracker.login.password-hash:}") String passwordHash) {
        this.sessions = sessions;
        this.clock = clock;
        this.email = email.strip();
        this.passwordHash = passwordHash.strip();
        this.dummyHash = new BCryptPasswordEncoder(costOf(this.passwordHash)).encode("not-the-password");
        if (!this.passwordHash.isEmpty() && !this.passwordHash.matches("\\$2[aby]?\\$\\d\\d\\$[./A-Za-z0-9]{53}")) {
            log.warn("tracker.login.password-hash is not a bcrypt hash: nobody can sign in");
        } else if (this.passwordHash.isEmpty()) {
            log.warn("tracker.login.password-hash is not set: nobody can sign in");
        }
    }

    public record LoginRequest(String email, String password) {}

    public record LoginResponse(String token) {}

    @PostMapping("/auth/login")
    ResponseEntity<LoginResponse> login(@RequestBody LoginRequest req) {
        if (!sessions.enabled() || passwordHash.isEmpty()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).build();
        }
        Instant now = clock.instant();
        long retryAfter = throttled(now);
        if (retryAfter > 0) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .header(HttpHeaders.RETRY_AFTER, Long.toString(retryAfter))
                    .build();
        }
        String givenEmail = req == null || req.email() == null ? "" : req.email().strip();
        String givenPassword = req == null || req.password() == null ? "" : req.password();
        boolean emailOk = !email.isEmpty() && email.equalsIgnoreCase(givenEmail);
        // Always run bcrypt, so timing doesn't reveal whether the email was right.
        boolean passwordOk = bcrypt.matches(givenPassword, emailOk ? passwordHash : dummyHash);
        if (!emailOk || !passwordOk) {
            recordFailure(now);
            log.warn("Failed sign-in attempt");
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        synchronized (failures) {
            failures.clear();
        }
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(new LoginResponse(sessions.issue(email, now)));
    }

    private static int costOf(String hash) {
        try {
            return Integer.parseInt(hash.substring(4, 6));
        } catch (RuntimeException e) {
            return 10;
        }
    }

    /** Seconds until sign-in is allowed again, or 0. */
    private long throttled(Instant now) {
        synchronized (failures) {
            while (!failures.isEmpty() && failures.peekFirst().isBefore(now.minus(WINDOW))) {
                failures.pollFirst();
            }
            if (failures.size() < MAX_FAILURES) return 0;
            return Math.max(1, Duration.between(now, failures.peekFirst().plus(WINDOW)).toSeconds());
        }
    }

    private void recordFailure(Instant now) {
        synchronized (failures) {
            failures.addLast(now);
        }
    }
}
