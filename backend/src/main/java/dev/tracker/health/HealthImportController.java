package dev.tracker.health;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * The iPhone Shortcut's door: POST /import/health with the day's Apple Health numbers and the X-Import-Key header.
 * Outside /api, so it needs no session; the key (see {@link HealthImportService}) is all it can use.
 */
@RestController
@RequestMapping("/import")
public class HealthImportController {

    /**
     * One day from Apple Health. Numbers are text or JSON numbers, with or without a unit ("1850 kcal",
     * "104,6 kg"); a blank or missing one is not imported. Weight is in kg.
     */
    public record ImportDto(
            @NotNull LocalDate date,
            @Size(max = 80) String source,
            String kcal,
            String protein,
            String carbs,
            String fat,
            String weight) {
    }

    /** What was stored, so the Shortcut's result shows it. */
    public record ImportedDto(LocalDate date, BigDecimal kcal, BigDecimal weight) {
    }

    /** The plausible range of each number; the same limits as a day logged in the app. */
    private record Range(String field, BigDecimal min, BigDecimal max) {

        BigDecimal check(String raw) {
            BigDecimal v;
            try {
                v = Amounts.parse(raw);
            } catch (IllegalArgumentException e) {
                throw badRequest(field + " is not a number: " + raw);
            }
            if (v != null && (v.compareTo(min) < 0 || v.compareTo(max) > 0)) {
                throw badRequest(field + " must be between " + min + " and " + max + ", got " + raw);
            }
            return v;
        }
    }

    private static final Range KCAL = new Range("kcal", BigDecimal.ZERO, new BigDecimal("20000"));
    private static final Range PROTEIN = new Range("protein", BigDecimal.ZERO, new BigDecimal("2000"));
    private static final Range CARBS = new Range("carbs", BigDecimal.ZERO, new BigDecimal("2000"));
    private static final Range FAT = new Range("fat", BigDecimal.ZERO, new BigDecimal("2000"));
    private static final Range WEIGHT = new Range("weight (kg)", new BigDecimal("30"), new BigDecimal("300"));

    private final HealthImportService service;

    public HealthImportController(HealthImportService service) {
        this.service = service;
    }

    @PostMapping("/health")
    public ImportedDto importDay(@RequestHeader(name = "X-Import-Key", required = false) String key,
                                 @Valid @RequestBody ImportDto body) {
        var in = new HealthImportService.Import(body.date(), body.source(), KCAL.check(body.kcal()),
                PROTEIN.check(body.protein()), CARBS.check(body.carbs()), FAT.check(body.fat()),
                WEIGHT.check(body.weight()));
        return switch (service.importDay(key, in)) {
            case HealthImportService.Outcome.Imported i -> new ImportedDto(i.date(), i.kcal(), i.weight());
            case HealthImportService.Outcome.BadKey b -> throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    "Wrong or revoked import key: make a new one in the app's Settings");
            case HealthImportService.Outcome.BadDate b -> throw badRequest(
                    "date must be today or a past day (yyyy-MM-dd), got " + body.date());
            case HealthImportService.Outcome.MissingMacros m -> throw badRequest(
                    "kcal came without " + String.join(", ", m.missing()) + ": nothing was imported");
        };
    }

    /** The Shortcut shows the response body: say what to fix. */
    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<Map<String, String>> refused(ResponseStatusException e) {
        return ResponseEntity.status(e.getStatusCode()).body(Map.of("error", String.valueOf(e.getReason())));
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentNotValidException.class})
    ResponseEntity<Map<String, String>> unreadable() {
        return ResponseEntity.badRequest().body(Map.of("error",
                "Send JSON with a date (yyyy-MM-dd) and any of kcal, protein, carbs, fat, weight"));
    }

    private static ResponseStatusException badRequest(String reason) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, reason);
    }
}
