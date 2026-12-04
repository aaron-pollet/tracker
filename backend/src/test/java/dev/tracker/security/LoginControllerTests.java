package dev.tracker.security;

import static org.assertj.core.api.Assertions.assertThat;

import dev.tracker.security.LoginController.LoginRequest;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class LoginControllerTests {

    /** bcrypt (cost 4, for speed) of "correct horse battery". */
    static final String HASH = "$2y$04$NJnhZFAQw1kSlKN1ei.60OKe1lEUo4ajAr3URrnYyrjNRRv6UFIfG";
    static final String PASSWORD = "correct horse battery";

    private final AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-12-04T12:00:00Z"));
    private final Clock clock = new Clock() {
        @Override public ZoneOffset getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(java.time.ZoneId zone) { return this; }
        @Override public Instant instant() { return now.get(); }
    };
    private final SessionTokens sessions =
            new SessionTokens("0123456789abcdef0123456789abcdef", "me@example.com", Duration.ofDays(30));
    private final LoginController login = new LoginController(sessions, clock, "me@example.com", HASH);

    @Test
    void rightEmailAndPasswordGiveAWorkingSession() {
        var res = login.login(new LoginRequest(" Me@Example.com ", PASSWORD));
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(sessions.verify(res.getBody().token(), now.get())).contains("me@example.com");
    }

    @Test
    void wrongEmailOrPasswordIsRefused() {
        assertThat(login.login(new LoginRequest("me@example.com", "wrong")).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(login.login(new LoginRequest("other@example.com", PASSWORD)).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(login.login(new LoginRequest(null, null)).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(login.login(null).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void pausesAfterTooManyFailuresThenRecovers() {
        for (int i = 0; i < LoginController.MAX_FAILURES; i++) {
            login.login(new LoginRequest("me@example.com", "guess" + i));
        }
        var blocked = login.login(new LoginRequest("me@example.com", PASSWORD));
        assertThat(blocked.getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
        assertThat(blocked.getHeaders().getFirst("Retry-After")).isEqualTo("900");

        now.set(now.get().plus(LoginController.WINDOW).plusSeconds(1));
        assertThat(login.login(new LoginRequest("me@example.com", PASSWORD)).getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    void unavailableWithoutAPasswordHash() {
        var unset = new LoginController(sessions, clock, "me@example.com", "");
        assertThat(unset.login(new LoginRequest("me@example.com", "")).getStatusCode())
                .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
        var notBcrypt = new LoginController(sessions, clock, "me@example.com", "plaintext-password");
        assertThat(notBcrypt.login(new LoginRequest("me@example.com", "plaintext-password")).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
    }
}
