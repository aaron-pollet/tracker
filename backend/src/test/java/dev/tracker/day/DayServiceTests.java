package dev.tracker.day;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class DayServiceTests {

    private static DayService.Workout workout(DayService.SetEntry... sets) {
        return new DayService.Workout("fullbody", "A", Map.of("squat", List.of(sets)), null, null);
    }

    @Test
    void onlyATickedOffSetCountsAsHavingTrained() {
        var typed = new DayService.SetEntry(new BigDecimal("80"), 8, false, true);
        var ticked = new DayService.SetEntry(new BigDecimal("80"), 8, false, false);
        var empty = new DayService.SetEntry(null, null, true, false);

        assertThat(DayService.trained(null)).isFalse();
        assertThat(DayService.trained(workout())).isFalse();
        assertThat(DayService.trained(workout(typed, empty))).isFalse();
        assertThat(DayService.trained(workout(typed, ticked))).isTrue();
    }
}
