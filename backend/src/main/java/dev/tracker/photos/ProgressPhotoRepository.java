package dev.tracker.photos;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProgressPhotoRepository extends JpaRepository<ProgressPhoto, UUID> {

    /** A photo without its bytes, so listing them all stays cheap. */
    interface Info {
        UUID getId();
        LocalDate getTakenOn();
        String getPose();
    }

    List<Info> findAllByOrderByTakenOnDescCreatedAtDesc();
}
