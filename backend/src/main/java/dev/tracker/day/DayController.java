package dev.tracker.day;

import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.format.annotation.DateTimeFormat.ISO;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** The day log over HTTP; maps {@link DayDto} to and from the service's records. */
@RestController
@RequestMapping("/api/days")
public class DayController {

    private final DayService service;

    public DayController(DayService service) {
        this.service = service;
    }

    /** All days, or only those in [from, to] when given. */
    @GetMapping
    public List<DayDto> list(@RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) LocalDate from,
                             @RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) LocalDate to) {
        return service.list(from, to).stream().map(DayController::toDto).toList();
    }

    @GetMapping("/{date}")
    public DayDto get(@PathVariable @DateTimeFormat(iso = ISO.DATE) LocalDate date) {
        return service.get(date).map(DayController::toDto).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    @PutMapping("/{date}")
    public DayDto put(@PathVariable @DateTimeFormat(iso = ISO.DATE) LocalDate date,
                      @Valid @RequestBody DayDto body) {
        if (!date.equals(body.date())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Path date and body date differ");
        }
        return toDto(service.put(fromDto(body)));
    }

    @DeleteMapping("/{date}")
    public ResponseEntity<Void> delete(@PathVariable @DateTimeFormat(iso = ISO.DATE) LocalDate date) {
        return service.delete(date) ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }

    private static DayDto toDto(DayService.Day d) {
        List<DayDto.Food> foods = d.foods().stream()
                .map(f -> new DayDto.Food(f.name(), f.kcal(), f.protein(), f.carbs(), f.fat(), f.imported()))
                .toList();
        DayService.Workout w = d.workout();
        DayDto.Workout workout = w == null ? null : new DayDto.Workout(w.split(), w.type(),
                mapSets(w.sets(), s -> new DayDto.SetEntry(s.kg(), s.reps(), s.warmup(), s.pending())),
                w.startedAt(), w.finishedAt());
        return new DayDto(d.date(), d.weight(), d.weightImported(), d.tennis(), foods, workout, d.measurements());
    }

    private static DayService.Day fromDto(DayDto d) {
        List<DayService.Food> foods = d.foods().stream()
                .map(f -> new DayService.Food(f.name(), f.kcal(), f.p(), f.c(), f.f(), Boolean.TRUE.equals(f.imported())))
                .toList();
        DayDto.Workout w = d.workout();
        DayService.Workout workout = w == null ? null : new DayService.Workout(w.split(), w.type(),
                mapSets(w.sets(), s -> s == null ? null
                        : new DayService.SetEntry(s.kg(), s.reps(), Boolean.TRUE.equals(s.warmup()),
                                Boolean.TRUE.equals(s.pending()))),
                w.startedAt(), w.finishedAt());
        // weightImported is the server's to decide (see DayService.put).
        return new DayService.Day(d.date(), d.weight(), false, d.tennis(), foods, workout, d.measurements());
    }

    /** Maps every set, keeping exercise order and set positions (Stream.toList keeps nulls). */
    private static <A, B> Map<String, List<B>> mapSets(Map<String, List<A>> sets, Function<A, B> f) {
        Map<String, List<B>> out = new LinkedHashMap<>();
        sets.forEach((id, list) -> out.put(id, list.stream().map(f).toList()));
        return out;
    }
}
