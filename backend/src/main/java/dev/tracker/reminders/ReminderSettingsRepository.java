package dev.tracker.reminders;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ReminderSettingsRepository extends JpaRepository<ReminderSettingsRow, Integer> {
}
