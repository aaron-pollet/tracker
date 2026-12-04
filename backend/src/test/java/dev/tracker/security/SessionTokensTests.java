package dev.tracker.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class SessionTokensTests {

    private static final String SECRET = "0123456789abcdef0123456789abcdef";
    private static final Instant NOW = Instant.parse("2026-12-04T12:00:00Z");
    private final SessionTokens tokens = new SessionTokens(SECRET, "octo-cat", Duration.ofDays(30));

    @Test
    void issuedTokenVerifiesUntilItExpires() {
        String t = tokens.issue("Octo-Cat", NOW);
        assertThat(tokens.verify(t, NOW)).contains("Octo-Cat");
        assertThat(tokens.verify(t, NOW.plus(Duration.ofDays(29)))).isPresent();
        assertThat(tokens.verify(t, NOW.plus(Duration.ofDays(30)))).isEmpty();
    }

    @Test
    void rejectsTamperedOrForeignTokens() {
        String t = tokens.issue("octo-cat", NOW);
        String[] p = t.split("\\.");
        String otherPayload = java.util.Base64.getUrlEncoder().withoutPadding()
                .encodeToString("octo-cat:9999999999".getBytes());
        assertThat(tokens.verify(p[0] + "." + otherPayload + "." + p[2], NOW)).isEmpty();
        assertThat(tokens.verify(t.substring(0, t.length() - 2), NOW)).isEmpty();
        assertThat(tokens.verify("v1.!!.??", NOW)).isEmpty();
        assertThat(tokens.verify("garbage", NOW)).isEmpty();
        assertThat(tokens.verify(null, NOW)).isEmpty();

        var otherSecret = new SessionTokens("ffffffffffffffffffffffffffffffff", "octo-cat", Duration.ofDays(30));
        assertThat(otherSecret.verify(t, NOW)).isEmpty();
    }

    @Test
    void changingTheAllowedLoginRevokesOldTokens() {
        String t = tokens.issue("octo-cat", NOW);
        var renamed = new SessionTokens(SECRET, "someone-else", Duration.ofDays(30));
        assertThat(renamed.verify(t, NOW)).isEmpty();
    }

    @Test
    void refusesToIssueForOtherUsers() {
        assertThat(tokens.isAllowed("intruder")).isFalse();
        assertThatThrownBy(() -> tokens.issue("intruder", NOW)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void disabledWithoutAStrongSecretOrAllowedLogin() {
        assertThat(new SessionTokens("short", "octo-cat", Duration.ofDays(1)).enabled()).isFalse();
        assertThat(new SessionTokens(null, "octo-cat", Duration.ofDays(1)).enabled()).isFalse();
        var noLogin = new SessionTokens(SECRET, " ", Duration.ofDays(1));
        assertThat(noLogin.enabled()).isFalse();
        assertThat(noLogin.isAllowed("")).isFalse();
    }
}
