package dev.tracker.photos;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.io.IOException;
import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.format.annotation.DateTimeFormat.ISO;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/** Progress photos over HTTP: list, fetch one image, upload (multipart) and delete. */
@RestController
@RequestMapping("/api/photos")
public class PhotosController {

    /** A photo's details; the image is at {@code /api/photos/{id}}. */
    public record PhotoDto(UUID id, LocalDate date, String pose) {
    }

    /** An image never changes once stored, so the phone may keep it. */
    private static final CacheControl IMMUTABLE = CacheControl.maxAge(Duration.ofDays(365)).cachePrivate().immutable();

    private final PhotosService service;

    public PhotosController(PhotosService service) {
        this.service = service;
    }

    @GetMapping
    public List<PhotoDto> list() {
        return service.list().stream().map(PhotosController::toDto).toList();
    }

    @GetMapping("/{id}")
    public ResponseEntity<byte[]> image(@PathVariable UUID id) {
        return service.image(id)
                .map(img -> ResponseEntity.ok()
                        .contentType(MediaType.parseMediaType(img.contentType()))
                        .cacheControl(IMMUTABLE)
                        .body(img.data()))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<PhotoDto> add(@RequestPart("file") @NotNull MultipartFile file,
                                        @RequestParam @DateTimeFormat(iso = ISO.DATE) LocalDate date,
                                        @RequestParam @Pattern(regexp = "front|side|back") String pose) throws IOException {
        return switch (service.add(date, pose, String.valueOf(file.getContentType()), file.getBytes())) {
            case PhotosService.Added a -> ResponseEntity.status(HttpStatus.CREATED).body(toDto(a.photo()));
            case PhotosService.Rejected r -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, r.reason());
        };
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        return service.delete(id) ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }

    private static PhotoDto toDto(PhotosService.Photo p) {
        return new PhotoDto(p.id(), p.date(), p.pose());
    }
}
