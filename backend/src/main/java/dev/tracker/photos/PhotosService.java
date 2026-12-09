package dev.tracker.photos;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Progress photos: stored in the database, small enough (resized on the phone) to stay on the free plan. */
@Service
public class PhotosService {

    /** Largest photo accepted; the app resizes to well under this. */
    public static final int MAX_BYTES = 2 * 1024 * 1024;
    /** Most photos kept, so a bug can't fill the database. */
    static final int MAX_PHOTOS = 1000;
    static final Set<String> TYPES = Set.of("image/jpeg", "image/png", "image/webp");

    /** A photo's details. */
    public record Photo(UUID id, LocalDate date, String pose) {
    }

    /** A photo's bytes. */
    public record Image(String contentType, byte[] data) {
    }

    /** What happened to an upload. */
    public sealed interface AddResult permits Added, Rejected {
    }

    public record Added(Photo photo) implements AddResult {
    }

    /** Not stored; {@code reason} says what to fix. */
    public record Rejected(String reason) implements AddResult {
    }

    private final ProgressPhotoRepository repo;

    public PhotosService(ProgressPhotoRepository repo) {
        this.repo = repo;
    }

    /** Every photo, newest first, without the bytes. */
    @Transactional(readOnly = true)
    public List<Photo> list() {
        return repo.findAllByOrderByTakenOnDescCreatedAtDesc().stream()
                .map(p -> new Photo(p.getId(), p.getTakenOn(), p.getPose()))
                .toList();
    }

    @Transactional(readOnly = true)
    public Optional<Image> image(UUID id) {
        return repo.findById(id).map(p -> new Image(p.getContentType(), p.getData()));
    }

    @Transactional
    public AddResult add(LocalDate date, String pose, String contentType, byte[] data) {
        if (!TYPES.contains(contentType)) {
            return new Rejected("Send a JPEG, PNG or WebP image.");
        }
        if (data.length == 0 || data.length > MAX_BYTES) {
            return new Rejected("The photo must be under 2 MB.");
        }
        if (repo.count() >= MAX_PHOTOS) {
            return new Rejected("You have " + MAX_PHOTOS + " photos: delete some first.");
        }
        ProgressPhoto p = repo.save(new ProgressPhoto(UUID.randomUUID(), date, pose, contentType, data, Instant.now()));
        return new Added(new Photo(p.getId(), p.getTakenOn(), p.getPose()));
    }

    /** Deletes the photo; false if there was none. */
    @Transactional
    public boolean delete(UUID id) {
        if (!repo.existsById(id)) {
            return false;
        }
        repo.deleteById(id);
        return true;
    }
}
