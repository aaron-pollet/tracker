package dev.tracker.day;

import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DayLogRepository extends JpaRepository<DayLog, LocalDate> {

    List<DayLog> findByDateBetweenOrderByDate(LocalDate from, LocalDate to);
}
