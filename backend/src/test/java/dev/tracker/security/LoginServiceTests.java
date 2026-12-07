package dev.tracker.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

class LoginServiceTests {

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
    private final LoginService login = new LoginService(sessions, clock, "me@example.com", HASH);

    @Test
    void rightEmailAndPasswordGiveAWorkingSession() {
        var res = login.signIn(" Me@Example.com ", PASSWORD);
        assertThat(res).isInstanceOf(LoginService.SignedIn.class);
        assertThat(sessions.verify(((LoginService.SignedIn) res).token(), now.get())).contains("me@example.com");
    }

    @Test
    void wrongEmailOrPasswordIsRefused() {
        assertThat(login.signIn("me@example.com", "wrong")).isInstanceOf(LoginService.Refused.class);
        assertThat(login.signIn("other@example.com", PASSWORD)).isInstanceOf(LoginService.Refused.class);
        assertThat(login.signIn(null, null)).isInstanceOf(LoginService.Refused.class);
    }

    @Test
    void pausesAfterTooManyFailuresThenRecovers() {
        for (int i = 0; i < LoginService.MAX_FAILURES; i++) {
            login.signIn("me@example.com", "guess" + i);
        }
        assertThat(login.signIn("me@example.com", PASSWORD)).isEqualTo(new LoginService.Throttled(900));

        now.set(now.get().plus(LoginService.WINDOW).plusSeconds(1));
        assertThat(login.signIn("me@example.com", PASSWORD)).isInstanceOf(LoginService.SignedIn.class);
    }

    @Test
    void unavailableWithoutAPasswordHash() {
        var unset = new LoginService(sessions, clock, "me@example.com", "");
        assertThat(unset.signIn("me@example.com", "")).isInstanceOf(LoginService.Unavailable.class);
        var notBcrypt = new LoginService(sessions, clock, "me@example.com", "plaintext-password");
        assertThat(notBcrypt.signIn("me@example.com", "plaintext-password")).isInstanceOf(LoginService.Refused.class);
    }
}
