package dev.tracker.health;

import dev.tracker.day.DayService;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Imports from Apple Health through an iPhone Shortcut. The Shortcut can't sign in, so it carries its own key:
 * random, shown once, stored only as a SHA-256, and good for nothing but importing. Making a new key revokes the old.
 */
@Service
public class HealthImportService {

    /** What the Shortcut sends for one day; any number may be missing. */
    public record Import(LocalDate date, String source, BigDecimal kcal, BigDecimal protein, BigDecimal carbs,
                         BigDecimal fat, BigDecimal weight) {
    }

    /** Whether a key is set up, and the last import it made. */
    public record Status(boolean hasKey, Instant keyCreatedAt, Instant lastImportAt, LocalDate lastImportDate) {
    }

    /** How an import ended (Result type: the controller maps it to an HTTP status). */
    public sealed interface Outcome {
        record Imported(LocalDate date, BigDecimal kcal, BigDecimal weight) implements Outcome {}
        record BadKey() implements Outcome {}
        record BadDate() implements Outcome {}
        /** Calories came without all the macros: nothing is stored rather than guessing them. */
        record MissingMacros(List<String> missing) implements Outcome {}
    }

    /** Name of the food entry when the Shortcut doesn't say which app logged it. */
    static final String DEFAULT_SOURCE = "Apple Health";
    private static final int KEY_BYTES = 32;
    /** Dates the Shortcut may send: the phone's today can be a day ahead of UTC, and old days can be resent. */
    private static final int MAX_DAYS_AHEAD = 1;
    private static final int MAX_DAYS_BACK = 366;

    private final HealthImportRepository repo;
    private final DayService days;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    public HealthImportService(HealthImportRepository repo, DayService days, Clock clock) {
        this.repo = repo;
        this.days = days;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Status status() {
        return repo.findById(HealthImport.ID)
                .map(h -> new Status(true, h.getKeyCreatedAt(), h.getLastImportAt(), h.getLastImportDate()))
                .orElse(new Status(false, null, null, null));
    }

    /** Makes a new key, replacing any old one. Returns the key itself: it can't be read back later. */
    @Transactional
    public String newKey() {
        byte[] bytes = new byte[KEY_BYTES];
        random.nextBytes(bytes);
        String key = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        Instant now = clock.instant();
        HealthImport h = repo.findById(HealthImport.ID).orElse(null);
        if (h == null) {
            h = new HealthImport(hash(key), now);
        } else {
            h.replaceKey(hash(key), now);
        }
        repo.save(h);
        return key;
    }

    /** Turns the Shortcut off: its key stops working. */
    @Transactional
    public void revokeKey() {
        repo.deleteById(HealthImport.ID);
    }

    /** Checks the key, then stores the day's numbers. */
    @Transactional
    public Outcome importDay(String key, Import in) {
        Optional<HealthImport> stored = repo.findById(HealthImport.ID);
        if (key == null || stored.isEmpty() || !matches(stored.get().getKeyHash(), key.strip())) {
            return new Outcome.BadKey();
        }
        LocalDate today = LocalDate.now(clock.withZone(ZoneOffset.UTC));
        if (in.date().isAfter(today.plusDays(MAX_DAYS_AHEAD)) || in.date().isBefore(today.minusDays(MAX_DAYS_BACK))) {
            return new Outcome.BadDate();
        }
        List<String> missing = missingMacros(in);
        if (!missing.isEmpty()) {
            return new Outcome.MissingMacros(missing);
        }
        String source = in.source() == null || in.source().isBlank() ? DEFAULT_SOURCE : in.source().strip();
        var nutrition = new DayService.Nutrition(source, in.kcal(), in.protein(), in.carbs(), in.fat());
        Optional<DayService.Day> day = days.importHealth(in.date(), nutrition, in.weight());
        stored.get().imported(in.date(), clock.instant());
        return new Outcome.Imported(in.date(), in.kcal(), day.map(DayService.Day::weight).orElse(null));
    }

    /**
     * Only numbers that were sent are stored: with calories, all three macros must come too (0 is a number, blank
     * is not). Without calories the macros are ignored, as nothing is imported for food.
     */
    private static List<String> missingMacros(Import in) {
        List<String> missing = new ArrayList<>();
        if (in.kcal() == null || in.kcal().signum() == 0) {
            return missing;
        }
        if (in.protein() == null) missing.add("protein");
        if (in.carbs() == null) missing.add("carbs");
        if (in.fat() == null) missing.add("fat");
        return missing;
    }

    private static boolean matches(String storedHash, String key) {
        return MessageDigest.isEqual(storedHash.getBytes(StandardCharsets.US_ASCII),
                hash(key).getBytes(StandardCharsets.US_ASCII));
    }

    private static String hash(String key) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(key.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
