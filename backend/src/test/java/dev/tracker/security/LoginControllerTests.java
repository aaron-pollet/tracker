package dev.tracker.security;

import static org.assertj.core.api.Assertions.assertThat;

import dev.tracker.security.LoginController.LoginRequest;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** The controller only maps {@link LoginService} results to HTTP; the rules are tested in LoginServiceTests. */
class LoginControllerTests {

    private final Clock clock = Clock.fixed(Instant.parse("2026-12-04T12:00:00Z"), ZoneOffset.UTC);
    private final SessionTokens sessions =
            new SessionTokens("0123456789abcdef0123456789abcdef", "me@example.com", Duration.ofDays(30));

    private LoginController controller(String hash) {
        return new LoginController(new LoginService(sessions, clock, "me@example.com", hash));
    }

    @Test
    void mapsEachResultToItsStatus() {
        var login = controller(LoginServiceTests.HASH);
        var ok = login.login(new LoginRequest("me@example.com", LoginServiceTests.PASSWORD));
        assertThat(ok.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(ok.getBody().token()).startsWith("v1.");
        assertThat(ok.getHeaders().getCacheControl()).isEqualTo("no-store");

        assertThat(login.login(null).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        for (int i = 1; i < LoginService.MAX_FAILURES; i++) {
            login.login(new LoginRequest("me@example.com", "guess"));
        }
        var throttled = login.login(new LoginRequest("me@example.com", LoginServiceTests.PASSWORD));
        assertThat(throttled.getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
        assertThat(throttled.getHeaders().getFirst("Retry-After")).isEqualTo("900");

        assertThat(controller("").login(new LoginRequest("me@example.com", "x")).getStatusCode())
                .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
    }
}
