package dev.tracker.reminders;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * The scheduler's door: GitHub Actions calls POST /cron/reminders every half hour with the shared
 * TRACKER_CRON_TOKEN (outside /api, so it needs no session). Off (404) when no token is configured.
 */
@RestController
@RequestMapping("/cron")
public class CronController {

    private final byte[] token;
    private final RemindersService service;
    private final Clock clock;

    public CronController(@Value("${tracker.cron-token:}") String token, RemindersService service, Clock clock) {
        this.token = token.isBlank() ? null : token.strip().getBytes(StandardCharsets.UTF_8);
        this.service = service;
        this.clock = clock;
    }

    @PostMapping("/reminders")
    public RemindersService.RunResult run(@RequestHeader(name = "X-Cron-Token", required = false) String given) {
        if (token == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        if (given == null || !MessageDigest.isEqual(token, given.strip().getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        return service.run(clock.instant());
    }
}
