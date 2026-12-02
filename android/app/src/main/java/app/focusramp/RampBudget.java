package app.focusramp;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

public final class RampBudget {
    private RampBudget() {}
    public static int calculate(int base, int minimum, LocalDate today, LocalDate exam, boolean enabled) {
        if(base < 1 || base > 1440 || minimum < 1 || minimum > base) throw new IllegalArgumentException("Invalid budget");
        if(!enabled || exam == null) return base;
        long days = ChronoUnit.DAYS.between(today, exam);
        if(days < 0 || days > 14) return base;
        return (int)Math.round(minimum + (base - minimum) * days / 14.0);
    }
}
