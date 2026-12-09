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

    /** One day's log. {@code measurements} (cm by body part) is null when the sender doesn't know them: keep what's stored. */
    public record Day(LocalDate date, BigDecimal weight, boolean tennis, List<Food> foods, Workout workout,
                      Map<String, BigDecimal> measurements) {
    }

    /** One food eaten; missing amounts count as zero. */
    public record Food(String name, BigDecimal kcal, BigDecimal protein, BigDecimal carbs, BigDecimal fat) {
    }

    /** The day's workout: sets per exercise id, by set index; the timer is optional. */
    public record Workout(String split, String type, Map<String, List<SetEntry>> sets,
                          Instant startedAt, Instant finishedAt) {
    }

    /** One set; either value may be missing (body weight, or not done yet). A warm-up is kept even when empty. */
    public record SetEntry(BigDecimal kg, Integer reps, boolean warmup) {

        static final SetEntry EMPTY = new SetEntry(null, null, false);

        boolean isEmpty() {
            return kg == null && reps == null && !warmup;
        }
    }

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

    /** Replaces everything stored for the day with the given state. */
    @Transactional
    public Day put(Day day) {
        DayLog log = repo.findById(day.date()).orElseGet(() -> new DayLog(day.date()));
        log.setWeight(day.weight());
        log.setTennis(day.tennis());
        log.setUpdatedAt(Instant.now());
        replaceFoods(log, day.foods());
        replaceWorkout(log, day.workout());
        if (day.measurements() != null) {
            replaceMeasurements(log, day.measurements());
        }
        return toDay(repo.save(log));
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

    private static void replaceFoods(DayLog log, List<Food> foods) {
        log.getFoods().clear();
        int pos = 0;
        for (Food f : foods) {
            log.getFoods().add(new FoodEntry(log, pos++, f.name().strip(),
                    orZero(f.kcal()), orZero(f.protein()), orZero(f.carbs()), orZero(f.fat())));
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
                    log.getSets().add(new WorkoutSet(log, exerciseId, i, s.kg(), s.reps(), s.warmup()));
                }
            }
        });
    }

    private static Instant finishAfterStart(Instant started, Instant finished) {
        return started != null && finished != null && !finished.isBefore(started) ? finished : null;
    }

    private static Day toDay(DayLog d) {
        List<Food> foods = d.getFoods().stream()
                .map(f -> new Food(f.getName(), f.getKcal(), f.getProtein(), f.getCarbs(), f.getFat()))
                .toList();
        Workout workout = d.getWorkoutType() == null ? null : new Workout(d.getWorkoutSplit(), d.getWorkoutType(),
                setsByExercise(d.getSets()), d.getWorkoutStartedAt(), d.getWorkoutFinishedAt());
        Map<String, BigDecimal> measurements = new LinkedHashMap<>();
        d.getMeasurements().forEach(m -> measurements.put(m.getPart(), m.getCm()));
        return new Day(d.getDate(), d.getWeight(), d.isTennis(), foods, workout, measurements);
    }

    /** Rebuilds each exercise's list by set index; skipped sets come back as empty entries. */
    private static Map<String, List<SetEntry>> setsByExercise(List<WorkoutSet> stored) {
        Map<String, List<SetEntry>> sets = new LinkedHashMap<>();
        for (WorkoutSet s : stored) {
            List<SetEntry> list = sets.computeIfAbsent(s.getExerciseId(), k -> new ArrayList<>());
            while (list.size() < s.getSetIndex()) {
                list.add(SetEntry.EMPTY);
            }
            list.add(new SetEntry(s.getKg(), s.getReps(), s.isWarmup()));
        }
        return sets;
    }

    private static BigDecimal orZero(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }
}
