package dev.tracker.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Every /api request must carry "Authorization: Bearer <credential>", where the credential is either
 * a session token from signing in ({@link LoginController}, {@link SessionTokens}) or, if one is configured, the static
 * API token (meant for local development; leave TRACKER_API_TOKEN unset in production).
 * Fails closed: with neither configured, all API requests are rejected.
 */
public class ApiTokenFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(ApiTokenFilter.class);
    private static final String PREFIX = "Bearer ";

    private final byte[] staticToken;
    private final SessionTokens sessions;
    private final Clock clock;

    public ApiTokenFilter(String token, SessionTokens sessions, Clock clock) {
        this.staticToken = token == null || token.isBlank() ? null : token.strip().getBytes(StandardCharsets.UTF_8);
        this.sessions = sessions;
        this.clock = clock;
        if (staticToken == null && !sessions.enabled()) {
            log.warn("Neither tracker.api-token nor sign-in is configured: all /api requests will be rejected");
        }
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String header = req.getHeader(HttpHeaders.AUTHORIZATION);
        if (header != null && header.startsWith(PREFIX)) {
            String given = header.substring(PREFIX.length()).strip();
            if (matchesStaticToken(given) || sessions.verify(given, clock.instant()).isPresent()) {
                chain.doFilter(req, res);
                return;
            }
        }
        res.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        res.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer");
    }

    private boolean matchesStaticToken(String given) {
        return staticToken != null && MessageDigest.isEqual(staticToken, given.getBytes(StandardCharsets.UTF_8));
    }
}
