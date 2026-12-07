package dev.tracker.security;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

/**
 * Single-user sign-in. The account is configured, not stored: an email and a bcrypt hash of the password.
 * After too many wrong attempts in a short window, sign-in is paused for everyone (there is only one user),
 * which keeps password guessing impractically slow.
 */
@Service
public class LoginService {

    /** What a sign-in attempt led to. */
    public sealed interface Result permits SignedIn, Refused, Throttled, Unavailable {
    }

    /** Right email and password: here is a session token. */
    public record SignedIn(String token) implements Result {
    }

    /** Wrong email or password. */
    public record Refused() implements Result {
    }

    /** Too many wrong attempts: try again after this many seconds. */
    public record Throttled(long retryAfterSeconds) implements Result {
    }

    /** Sign-in isn't configured on this server. */
    public record Unavailable() implements Result {
    }

    private static final Logger log = LoggerFactory.getLogger(LoginService.class);
    static final int MAX_FAILURES = 10;
    static final Duration WINDOW = Duration.ofMinutes(15);
    private static final Pattern BCRYPT = Pattern.compile("\\$2[aby]?\\$\\d\\d\\$[./A-Za-z0-9]{53}");
    private static final int DEFAULT_COST = 10;

    private final BCryptPasswordEncoder bcrypt = new BCryptPasswordEncoder();
    private final SessionTokens sessions;
    private final Clock clock;
    private final String email;
    private final String passwordHash;
    private final Deque<Instant> failures = new ArrayDeque<>();
    /** Checked when the email is wrong, so a wrong email takes as long as a wrong password. */
    private final String dummyHash;

    public LoginService(
            SessionTokens sessions,
            Clock clock,
            @Value("${tracker.login.email:}") String email,
            @Value("${tracker.login.password-hash:}") String passwordHash) {
        this.sessions = sessions;
        this.clock = clock;
        this.email = email.strip();
        this.passwordHash = passwordHash.strip();
        this.dummyHash = new BCryptPasswordEncoder(costOf(this.passwordHash)).encode("not-the-password");
        if (this.passwordHash.isEmpty()) {
            log.warn("tracker.login.password-hash is not set: nobody can sign in");
        } else if (!BCRYPT.matcher(this.passwordHash).matches()) {
            log.warn("tracker.login.password-hash is not a bcrypt hash: nobody can sign in");
        }
    }

    /** Checks an email and password; null counts as empty. */
    public Result signIn(String givenEmail, String givenPassword) {
        if (!sessions.enabled() || passwordHash.isEmpty()) {
            return new Unavailable();
        }
        Instant now = clock.instant();
        long retryAfter = throttled(now);
        if (retryAfter > 0) {
            return new Throttled(retryAfter);
        }
        boolean emailOk = !email.isEmpty() && givenEmail != null && email.equalsIgnoreCase(givenEmail.strip());
        // Always run bcrypt, so timing doesn't reveal whether the email was right.
        boolean passwordOk = bcrypt.matches(givenPassword == null ? "" : givenPassword, emailOk ? passwordHash : dummyHash);
        if (!emailOk || !passwordOk) {
            recordFailure(now);
            log.warn("Failed sign-in attempt");
            return new Refused();
        }
        synchronized (failures) {
            failures.clear();
        }
        return new SignedIn(sessions.issue(email, now));
    }

    private static int costOf(String hash) {
        try {
            return Integer.parseInt(hash.substring(4, 6));
        } catch (RuntimeException e) {
            return DEFAULT_COST;
        }
    }

    /** Seconds until sign-in is allowed again, or 0. */
    private long throttled(Instant now) {
        synchronized (failures) {
            while (!failures.isEmpty() && failures.peekFirst().isBefore(now.minus(WINDOW))) {
                failures.pollFirst();
            }
            if (failures.size() < MAX_FAILURES) {
                return 0;
            }
            return Math.max(1, Duration.between(now, failures.peekFirst().plus(WINDOW)).toSeconds());
        }
    }

    private void recordFailure(Instant now) {
        synchronized (failures) {
            failures.addLast(now);
        }
    }
}
