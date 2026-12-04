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

@Service
public class DayService {

    private static final LocalDate MIN = LocalDate.of(2000, 1, 1);
    private static final LocalDate MAX = LocalDate.of(2100, 1, 1);

    private final DayLogRepository repo;

    public DayService(DayLogRepository repo) {
        this.repo = repo;
    }

    @Transactional(readOnly = true)
    public List<DayDto> list(LocalDate from, LocalDate to) {
        return repo.findByDateBetweenOrderByDate(from == null ? MIN : from, to == null ? MAX : to)
                .stream().map(DayService::toDto).toList();
    }

    @Transactional(readOnly = true)
    public Optional<DayDto> get(LocalDate date) {
        return repo.findById(date).map(DayService::toDto);
    }

    /** Replaces everything stored for the day with the given state. */
    @Transactional
    public DayDto put(DayDto dto) {
        DayLog day = repo.findById(dto.date()).orElseGet(() -> new DayLog(dto.date()));
        day.setWeight(dto.weight());
        day.setTennis(dto.tennis());
        day.setUpdatedAt(Instant.now());

        day.getFoods().clear();
        int pos = 0;
        for (DayDto.Food f : dto.foods()) {
            day.getFoods().add(new FoodEntry(day, pos++, f.name().strip(),
                    orZero(f.kcal()), orZero(f.p()), orZero(f.c()), orZero(f.f())));
        }

        day.getSets().clear();
        if (dto.workout() == null) {
            day.setWorkoutSplit(null);
            day.setWorkoutType(null);
            day.setWorkoutStartedAt(null);
            day.setWorkoutFinishedAt(null);
        } else {
            day.setWorkoutSplit(dto.workout().split());
            day.setWorkoutType(dto.workout().type());
            Instant started = dto.workout().startedAt();
            Instant finished = dto.workout().finishedAt();
            // A finish only makes sense after a start.
            day.setWorkoutStartedAt(started);
            day.setWorkoutFinishedAt(started != null && finished != null && !finished.isBefore(started) ? finished : null);
            dto.workout().sets().forEach((exerciseId, entries) -> {
                for (int i = 0; i < entries.size(); i++) {
                    DayDto.SetEntry s = entries.get(i);
                    if (s != null && (s.kg() != null || s.reps() != null)) {
                        day.getSets().add(new WorkoutSet(day, exerciseId, i, s.kg(), s.reps()));
                    }
                }
            });
        }
        return toDto(repo.save(day));
    }

    @Transactional
    public boolean delete(LocalDate date) {
        if (!repo.existsById(date)) {
            return false;
        }
        repo.deleteById(date);
        return true;
    }

    static DayDto toDto(DayLog d) {
        List<DayDto.Food> foods = d.getFoods().stream()
                .map(f -> new DayDto.Food(f.getName(), f.getKcal(), f.getProtein(), f.getCarbs(), f.getFat()))
                .toList();

        DayDto.Workout workout = null;
        if (d.getWorkoutType() != null) {
            // Rebuild each exercise's list by set index; skipped sets come back as empty entries.
            Map<String, List<DayDto.SetEntry>> sets = new LinkedHashMap<>();
            for (WorkoutSet s : d.getSets()) {
                List<DayDto.SetEntry> list = sets.computeIfAbsent(s.getExerciseId(), k -> new ArrayList<>());
                while (list.size() < s.getSetIndex()) {
                    list.add(new DayDto.SetEntry(null, null));
                }
                list.add(new DayDto.SetEntry(s.getKg(), s.getReps()));
            }
            workout = new DayDto.Workout(d.getWorkoutSplit(), d.getWorkoutType(), sets,
                    d.getWorkoutStartedAt(), d.getWorkoutFinishedAt());
        }
        return new DayDto(d.getDate(), d.getWeight(), d.isTennis(), foods, workout);
    }

    private static BigDecimal orZero(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }
}
