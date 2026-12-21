package dev.tracker.health;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;

class AmountsTests {

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "1850|1850",
            "1850.5|1850.5",
            "104,6 kg|104.6",
            "1 850 kcal|1850",
            "1,850|1850",
            "1.850|1850",
            "1,850.25|1850.25",
            "1.850,25|1850.25",
            "0,125|0.125",
            "2.5 g|2.5",
            "  162.40 g  |162.40"})
    void readsNumbersTheWayShortcutsWritesThem(String raw, String expected) {
        assertThat(Amounts.parse(raw)).isEqualByComparingTo(new BigDecimal(expected));
    }

    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = {"   "})
    void blankIsUnknown(String raw) {
        assertThat(Amounts.parse(raw)).isNull();
    }

    @ParameterizedTest
    @ValueSource(strings = {"kcal", "abc 12", "--"})
    void refusesText(String raw) {
        assertThatThrownBy(() -> Amounts.parse(raw)).isInstanceOf(IllegalArgumentException.class);
    }
}
