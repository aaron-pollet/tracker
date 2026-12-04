package dev.tracker.notes;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Standing notes on exercises; see {@link NotesService}. PUT replaces them all, so a removed note is deleted. */
@RestController
@RequestMapping("/api/notes")
public class NotesController {

    static final String KEY = "^[A-Za-z0-9-]{1,40}/[A-Za-z0-9-]{1,40}/[A-Za-z0-9-]{1,40}$";

    public record NotesDto(
            @NotNull @Size(max = 500) Map<@Pattern(regexp = KEY) String, @NotNull @Size(max = 300) String> notes) {
    }

    private final NotesService service;

    public NotesController(NotesService service) {
        this.service = service;
    }

    @GetMapping
    public NotesDto get() {
        return new NotesDto(service.all());
    }

    @PutMapping
    public NotesDto put(@Valid @RequestBody NotesDto body) {
        return new NotesDto(service.replaceAll(body.notes()));
    }
}
