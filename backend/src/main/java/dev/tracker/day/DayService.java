package dev.tracker.day;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Days of the log: each is stored and replaced as a whole. */
@Service
public class DayService {

    /**
     * One day's log. {@code measurements} (cm by body part) is null when the sender doesn't know them: keep what's
     * stored. {@code weightImported}: the weight came from Apple Health.
     */
    public record Day(LocalDate date, BigDecimal weight, boolean weightImported, boolean tennis, List<Food> foods,
                      Workout workout, Map<String, BigDecimal> measurements) {
    }

    /** One food eaten; missing amounts count as zero. {@code imported}: it came from Apple Health. */
    public record Food(String name, BigDecimal kcal, BigDecimal protein, BigDecimal carbs, BigDecimal fat,
                       boolean imported) {
    }

    /** A day's totals from Apple Health, under the name of the app that logged them (e.g. "Cronometer"). */
    public record Nutrition(String source, BigDecimal kcal, BigDecimal protein, BigDecimal carbs, BigDecimal fat) {
    }

    /** The day's workout: sets per exercise id, by set index; the timer is optional. */
    public record Workout(String split, String type, Map<String, List<SetEntry>> sets,
                          Instant startedAt, Instant finishedAt) {
    }

    /**
     * One set; either value may be missing (body weight, or not done yet). A warm-up is kept even when empty.
     * {@code pending}: typed in but not ticked off, so it doesn't count yet.
     */
    public record SetEntry(BigDecimal kg, Integer reps, boolean warmup, boolean pending) {

        static final SetEntry EMPTY = new SetEntry(null, null, false, false);

        boolean isEmpty() {
            return kg == null && reps == null && !warmup;
        }

        /** Something was lifted and ticked off. */
        public boolean isDone() {
            return (kg != null || reps != null) && !pending;
        }
    }

    /** Whether the workout has a set that was ticked off: one that counts as having trained. */
    public static boolean trained(Workout w) {
        return w != null && w.sets().values().stream().flatMap(List::stream).anyMatch(SetEntry::isDone);
    }

    /** Imported food sorts before the food logged in the app. */
    private static final int IMPORTED_POSITION = -1;

    private static final LocalDate MIN = LocalDate.of(2000, 1, 1);
    private static final LocalDate MAX = LocalDate.of(2100, 1, 1);

    private final DayLogRepository repo;

    public DayService(DayLogRepository repo) {
        this.repo = repo;
    }

    /** Days in [from, to], oldest first; an open end means no limit. */
    @Transactional(readOnly = true)
    public List<Day> list(LocalDate from, LocalDate to) {
        return repo.findByDateBetweenOrderByDate(from == null ? MIN : from, to == null ? MAX : to)
                .stream().map(DayService::toDay).toList();
    }

    @Transactional(readOnly = true)
    public Optional<Day> get(LocalDate date) {
        return repo.findById(date).map(DayService::toDay);
    }

    /**
     * Replaces everything stored for the day with the given state, except what came from Apple Health: the app may
     * not have seen the latest import yet, so imported food is kept and so is an imported weight it sent no
     * other weight for.
     */
    @Transactional
    public Day put(Day day) {
        DayLog log = repo.findById(day.date()).orElseGet(() -> new DayLog(day.date()));
        putWeight(log, day.weight());
        log.setTennis(day.tennis());
        log.setUpdatedAt(Instant.now());
        replaceFoods(log, day.foods());
        replaceWorkout(log, day.workout());
        if (day.measurements() != null) {
            replaceMeasurements(log, day.measurements());
        }
        return toDay(repo.save(log));
    }

    /**
     * Stores a day's numbers from Apple Health, exactly as received (the caller makes sure every macro came with the
     * calories). Nutrition replaces the previous import's entry (none with 0 kcal:
     * Cronometer may not have synced yet); food logged in the app stays. The weight is taken unless one was typed
     * in the app. Returns the day, or empty when there was nothing to store.
     */
    @Transactional
    public Optional<Day> importHealth(LocalDate date, Nutrition nutrition, BigDecimal weight) {
        boolean food = nutrition != null && nutrition.kcal() != null && nutrition.kcal().signum() > 0;
        Optional<DayLog> stored = repo.findById(date);
        boolean takeWeight = weight != null
                && stored.map(d -> d.getWeight() == null || d.isWeightImported()).orElse(true);
        if (!food && !takeWeight) {
            return stored.map(DayService::toDay);
        }
        DayLog log = stored.orElseGet(() -> new DayLog(date));
        if (food) {
            log.getFoods().removeIf(FoodEntry::isImported);
            log.getFoods().add(new FoodEntry(log, IMPORTED_POSITION, nutrition.source(), nutrition.kcal(),
                    nutrition.protein(), nutrition.carbs(), nutrition.fat(), true));
        }
        if (takeWeight) {
            log.setWeight(weight, true);
        }
        log.setUpdatedAt(Instant.now());
        return Optional.of(toDay(repo.save(log)));
    }

    /** Deletes the day; false if there was nothing stored. */
    @Transactional
    public boolean delete(LocalDate date) {
        if (!repo.existsById(date)) {
            return false;
        }
        repo.deleteById(date);
        return true;
    }

    /**
     * The same weight sent back keeps its source; no weight keeps an imported one (the app may predate the import);
     * any other weight was typed in the app.
     */
    private static void putWeight(DayLog log, BigDecimal weight) {
        BigDecimal stored = log.getWeight();
        if (weight != null && stored != null && weight.compareTo(stored) == 0) {
            return;
        }
        if (weight == null && log.isWeightImported()) {
            return;
        }
        log.setWeight(weight, false);
    }

    /** Replaces the food logged in the app; imported entries are the import's to replace, so they stay. */
    private static void replaceFoods(DayLog log, List<Food> foods) {
        log.getFoods().removeIf(f -> !f.isImported());
        int pos = 0;
        for (Food f : foods) {
            if (f.imported()) {
                continue;
            }
            log.getFoods().add(new FoodEntry(log, pos++, f.name().strip(),
                    orZero(f.kcal()), orZero(f.protein()), orZero(f.carbs()), orZero(f.fat()), false));
        }
    }

    /**
     * Updates parts in place rather than clearing and re-adding: Hibernate inserts before it deletes, so a
     * re-added part would break the (day, part) unique key.
     */
    private static void replaceMeasurements(DayLog log, Map<String, BigDecimal> measurements) {
        log.getMeasurements().removeIf(m -> !measurements.containsKey(m.getPart()));
        measurements.forEach((part, cm) -> log.getMeasurements().stream()
                .filter(m -> m.getPart().equals(part))
                .findFirst()
                .ifPresentOrElse(m -> m.setCm(cm), () -> log.getMeasurements().add(new BodyMeasurement(log, part, cm))));
    }

    /** Empty sets (not warm-ups) are not stored: the set index keeps the others in place. A finish before the start is dropped. */
    private static void replaceWorkout(DayLog log, Workout w) {
        log.getSets().clear();
        log.setWorkoutSplit(w == null ? null : w.split());
        log.setWorkoutType(w == null ? null : w.type());
        log.setWorkoutStartedAt(w == null ? null : w.startedAt());
        log.setWorkoutFinishedAt(w == null ? null : finishAfterStart(w.startedAt(), w.finishedAt()));
        if (w == null) {
            return;
        }
        w.sets().forEach((exerciseId, entries) -> {
            for (int i = 0; i < entries.size(); i++) {
                SetEntry s = entries.get(i);
                if (s != null && !s.isEmpty()) {
                    log.getSets().add(new WorkoutSet(log, exerciseId, i, s.kg(), s.reps(), s.warmup(), s.pending()));
                }
            }
        });
    }

    private static Instant finishAfterStart(Instant started, Instant finished) {
        return started != null && finished != null && !finished.isBefore(started) ? finished : null;
    }

    private static Day toDay(DayLog d) {
        List<Food> foods = d.getFoods().stream()
                .map(f -> new Food(f.getName(), f.getKcal(), f.getProtein(), f.getCarbs(), f.getFat(), f.isImported()))
                .toList();
        Workout workout = d.getWorkoutType() == null ? null : new Workout(d.getWorkoutSplit(), d.getWorkoutType(),
                setsByExercise(d.getSets()), d.getWorkoutStartedAt(), d.getWorkoutFinishedAt());
        Map<String, BigDecimal> measurements = new LinkedHashMap<>();
        d.getMeasurements().forEach(m -> measurements.put(m.getPart(), m.getCm()));
        return new Day(d.getDate(), d.getWeight(), d.isWeightImported(), d.isTennis(), foods, workout, measurements);
    }

    /** Rebuilds each exercise's list by set index; skipped sets come back as empty entries. */
    private static Map<String, List<SetEntry>> setsByExercise(List<WorkoutSet> stored) {
        Map<String, List<SetEntry>> sets = new LinkedHashMap<>();
        for (WorkoutSet s : stored) {
            List<SetEntry> list = sets.computeIfAbsent(s.getExerciseId(), k -> new ArrayList<>());
            while (list.size() < s.getSetIndex()) {
                list.add(SetEntry.EMPTY);
            }
            list.add(new SetEntry(s.getKg(), s.getReps(), s.isWarmup(), s.isPending()));
        }
        return sets;
    }

    private static BigDecimal orZero(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }
}
