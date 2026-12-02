import app.focusramp.RampBudget;
import java.time.LocalDate;

public class RampBudgetTest {
    private static void equal(int expected, int actual) { if(expected != actual) throw new AssertionError(expected + " != " + actual); }
    public static void main(String[] args) {
        LocalDate day = LocalDate.of(2026,12,2);
        equal(60, RampBudget.calculate(60,20,day,day.plusDays(15),true));
        equal(60, RampBudget.calculate(60,20,day,day.plusDays(14),true));
        equal(40, RampBudget.calculate(60,20,day,day.plusDays(7),true));
        equal(20, RampBudget.calculate(60,20,day,day,true));
        equal(60, RampBudget.calculate(60,20,day,day.minusDays(1),true));
        equal(60, RampBudget.calculate(60,20,day,day,false));
        equal(20, RampBudget.calculate(20,20,day,day.plusDays(5),true));
        equal(60, RampBudget.calculate(60,20,day,null,true));
        boolean rejected = false;
        try { RampBudget.calculate(10,20,day,day,true); } catch(IllegalArgumentException e) { rejected = true; }
        if(!rejected) throw new AssertionError("Invalid budget accepted");
        System.out.println("9 ramp checks passed");
    }
}
