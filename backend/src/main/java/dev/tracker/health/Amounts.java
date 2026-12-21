package dev.tracker.health;

import java.math.BigDecimal;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Numbers as the iPhone Shortcut sends them: a JSON number, or text with a unit and either decimal mark
 * ("1850", "1 850 kcal", "104,6 kg", "1,850.5"). Blank means "not known".
 */
final class Amounts {

    /** Digits with optional spaces or a thousands mark, then an optional decimal part. */
    private static final Pattern NUMBER = Pattern.compile("^-?[\\d\\s.,]*\\d");

    private Amounts() {
    }

    /** The number, or null for blank text; throws IllegalArgumentException for anything else. */
    static BigDecimal parse(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        Matcher m = NUMBER.matcher(raw.strip());
        if (!m.find()) {
            throw new IllegalArgumentException("not a number: " + raw);
        }
        String digits = m.group().replaceAll("\\s", "");
        int lastDot = digits.lastIndexOf('.');
        int lastComma = digits.lastIndexOf(',');
        int decimalMark = Math.max(lastDot, lastComma);
        // One mark followed by exactly three digits is a thousands mark ("1,850", not "0,125"); otherwise the last
        // mark is the decimal one.
        boolean onlyThousands = lastDot >= 0 != lastComma >= 0
                && digits.length() - decimalMark - 1 == 3
                && digits.indexOf(digits.charAt(decimalMark)) == decimalMark
                && !digits.substring(0, decimalMark).matches("-?0");
        String whole = decimalMark < 0 || onlyThousands ? digits : digits.substring(0, decimalMark);
        String fraction = decimalMark < 0 || onlyThousands ? "" : "." + digits.substring(decimalMark + 1);
        return new BigDecimal(whole.replaceAll("[.,]", "") + fraction);
    }
}
