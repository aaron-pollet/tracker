package dev.tracker.health;

import org.springframework.data.jpa.repository.JpaRepository;

public interface HealthImportRepository extends JpaRepository<HealthImport, Integer> {
}
