package dev.tracker.notes;

import java.util.HashMap;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Standing notes on exercises in a split ("split/workout/slot" -> text). Saved as a whole set. */
@Service
public class NotesService {

    private final ExerciseNoteRepository repo;

    public NotesService(ExerciseNoteRepository repo) {
        this.repo = repo;
    }

    @Transactional(readOnly = true)
    public Map<String, String> all() {
        Map<String, String> out = new TreeMap<>();
        repo.findAll().forEach(n -> out.put(n.getKey(), n.getNote()));
        return out;
    }

    /** Makes the stored notes equal to `notes`: blank ones and ones left out are deleted, changed ones updated. */
    @Transactional
    public Map<String, String> replaceAll(Map<String, String> notes) {
        Map<String, String> wanted = new HashMap<>();
        notes.forEach((k, v) -> {
            if (!v.isBlank()) wanted.put(k, v.strip());
        });
        Map<String, ExerciseNote> existing = new HashMap<>();
        repo.findAll().forEach(n -> existing.put(n.getKey(), n));
        existing.values().stream().filter(n -> !wanted.containsKey(n.getKey())).forEach(repo::delete);
        wanted.forEach((k, v) -> {
            ExerciseNote n = existing.getOrDefault(k, new ExerciseNote(k));
            if (!v.equals(n.getNote())) {
                n.setNote(v);
                repo.save(n);
            }
        });
        return all();
    }
}
