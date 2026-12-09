package dev.tracker.reminders;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Clock;
import java.time.DateTimeException;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Push subscriptions and reminder settings; see {@link RemindersService}. */
@RestController
@RequestMapping("/api")
public class RemindersController {

    /** "HH:mm", or null for off. */
    private static final String TIME = "^([01]\\d|2[0-3]):[0-5]\\d$";

    /** The server's public VAPID key; empty when push isn't set up on the server. */
    public record PushKeyDto(String publicKey) {
    }

    public record SubscriptionDto(
            @NotNull @Size(max = 1000) @Pattern(regexp = "^https://.+") String endpoint,
            @NotNull @Valid Keys keys,
            @NotNull @Size(max = 300) @Pattern(regexp = "^https?://.+/$") String appUrl) {

        public record Keys(
                @NotNull @Size(max = 200) @Pattern(regexp = "^[A-Za-z0-9_=-]+$") String p256dh,
                @NotNull @Size(max = 100) @Pattern(regexp = "^[A-Za-z0-9_=-]+$") String auth) {
        }
    }

    public record EndpointDto(@NotNull @Size(max = 1000) String endpoint) {
    }

    public record RemindersDto(
            @NotNull @Size(max = 60) String timeZone,
            @Pattern(regexp = TIME) String weighIn,
            @Pattern(regexp = TIME) String workout,
            @NotNull @Size(max = 7) List<@NotNull @Min(1) @Max(7) Integer> workoutDays,
            @Pattern(regexp = TIME) String checkIn) {
    }

    public record SentDto(int sent) {
    }

    private final RemindersService service;
    private final Clock clock;

    public RemindersController(RemindersService service, Clock clock) {
        this.service = service;
        this.clock = clock;
    }

    @GetMapping("/push/key")
    public PushKeyDto key() {
        return new PushKeyDto(service.publicKey());
    }

    @PutMapping("/push/subscription")
    public ResponseEntity<Void> subscribe(@Valid @RequestBody SubscriptionDto body) {
        service.subscribe(body.endpoint(), body.keys().p256dh(), body.keys().auth(), body.appUrl(), clock.instant());
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/push/subscription")
    public ResponseEntity<Void> unsubscribe(@Valid @RequestBody EndpointDto body) {
        service.unsubscribe(body.endpoint());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/push/test")
    public SentDto test() {
        if (!service.pushEnabled()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Push isn't set up on the server");
        }
        return new SentDto(service.sendTest());
    }

    @GetMapping("/reminders")
    public RemindersDto get() {
        return toDto(service.settings());
    }

    @PutMapping("/reminders")
    public RemindersDto put(@Valid @RequestBody RemindersDto body) {
        ZoneId zone;
        try {
            zone = ZoneId.of(body.timeZone());
        } catch (DateTimeException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown time zone");
        }
        return toDto(service.saveSettings(new RemindersService.Settings(zone.getId(), time(body.weighIn()),
                time(body.workout()), body.workoutDays().stream().map(DayOfWeek::of).collect(Collectors.toSet()),
                time(body.checkIn()))));
    }

    private static LocalTime time(String s) {
        return s == null ? null : LocalTime.parse(s);
    }

    private static String text(LocalTime t) {
        return t == null ? null : t.toString();
    }

    private static RemindersDto toDto(RemindersService.Settings s) {
        return new RemindersDto(s.timeZone(), text(s.weighIn()), text(s.workout()),
                s.workoutDays().stream().map(DayOfWeek::getValue).sorted().toList(), text(s.checkIn()));
    }
}
