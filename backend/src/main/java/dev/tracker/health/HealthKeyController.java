package dev.tracker.health;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Setting up the Apple Health Shortcut from the signed-in app: its key and when it last imported. */
@RestController
@RequestMapping("/api/health")
public class HealthKeyController {

    /** A new key, shown once. */
    public record KeyDto(String key) {
    }

    private final HealthImportService service;

    public HealthKeyController(HealthImportService service) {
        this.service = service;
    }

    @GetMapping
    public HealthImportService.Status status() {
        return service.status();
    }

    /** Makes a new key; the old one stops working. */
    @PostMapping("/key")
    public KeyDto newKey() {
        return new KeyDto(service.newKey());
    }

    @DeleteMapping("/key")
    public ResponseEntity<Void> revoke() {
        service.revokeKey();
        return ResponseEntity.noContent().build();
    }
}
