package dev.tracker.day;

import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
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
        return service.list(from, to);
    }

    @GetMapping("/{date}")
    public DayDto get(@PathVariable @DateTimeFormat(iso = ISO.DATE) LocalDate date) {
        return service.get(date).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    @PutMapping("/{date}")
    public DayDto put(@PathVariable @DateTimeFormat(iso = ISO.DATE) LocalDate date,
                      @Valid @RequestBody DayDto body) {
        if (!date.equals(body.date())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Path date and body date differ");
        }
        return service.put(body);
    }

    @DeleteMapping("/{date}")
    public ResponseEntity<Void> delete(@PathVariable @DateTimeFormat(iso = ISO.DATE) LocalDate date) {
        return service.delete(date) ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }
}
