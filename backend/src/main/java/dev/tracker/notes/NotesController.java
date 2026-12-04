package dev.tracker.notes;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.HashMap;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Standing notes on exercises in a split ("split/workout/slot" -> text). The app keeps them on the device
 * and syncs the whole set, like the other preferences: PUT replaces everything, so a removed note is deleted.
 */
@RestController
@RequestMapping("/api/notes")
public class NotesController {

    static final String KEY = "^[A-Za-z0-9-]{1,40}/[A-Za-z0-9-]{1,40}/[A-Za-z0-9-]{1,40}$";

    public record NotesDto(
            @NotNull @Size(max = 500) Map<@Pattern(regexp = KEY) String, @NotNull @Size(max = 300) String> notes) {
    }

    private final ExerciseNoteRepository repo;

    public NotesController(ExerciseNoteRepository repo) {
        this.repo = repo;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public NotesDto get() {
        Map<String, String> out = new TreeMap<>();
        repo.findAll().forEach(n -> out.put(n.getKey(), n.getNote()));
        return new NotesDto(out);
    }

    @PutMapping
    @Transactional
    public NotesDto put(@Valid @RequestBody NotesDto body) {
        Map<String, String> wanted = new HashMap<>();
        body.notes().forEach((k, v) -> {
            if (!v.isBlank()) wanted.put(k, v.strip());
        });
        Map<String, ExerciseNote> existing = new HashMap<>();
        repo.findAll().forEach(n -> existing.put(n.getKey(), n));
        existing.values().stream().filter(n -> !wanted.containsKey(n.getKey())).forEach(repo::delete);
        wanted.forEach((k, v) -> {
            ExerciseNote n = existing.get(k);
            if (n == null) n = new ExerciseNote(k);
            if (!v.equals(n.getNote())) {
                n.setNote(v);
                repo.save(n);
            }
        });
        return get();
    }
}
