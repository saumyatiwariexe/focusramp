import app.focusramp.InterventionRamp;
import app.focusramp.AiIntensity;

public class InterventionRampTest {
    static void equal(long expected, long actual) {
        if (expected != actual) throw new AssertionError(expected + " != " + actual);
    }
    static void check(boolean value) { if (!value) throw new AssertionError("Expected true"); }
    public static void main(String[] args) {
        equal(0, InterventionRamp.stage(-1));
        equal(0, InterventionRamp.delayMs(-1,0));
        equal(1, InterventionRamp.stage(0));
        equal(1, InterventionRamp.stage(119_999));
        equal(2, InterventionRamp.stage(120_000));
        equal(2, InterventionRamp.stage(299_999));
        equal(3, InterventionRamp.stage(300_000));
        equal(28, InterventionRamp.washAlpha(0));
        equal(56, InterventionRamp.washAlpha(120_000));
        equal(84, InterventionRamp.washAlpha(300_000));
        equal(120_000, InterventionRamp.nextStageAt(0));
        equal(300_000, InterventionRamp.nextStageAt(120_000));
        equal(Long.MAX_VALUE, InterventionRamp.nextStageAt(300_000));
        for (long gesture=0;gesture<500;gesture++) {
            int mild=InterventionRamp.delayMs(0,gesture);
            int medium=InterventionRamp.delayMs(120_000,gesture);
            int strong=InterventionRamp.delayMs(300_000,gesture);
            check(mild>=250 && mild<=400);
            check(medium>=450 && medium<=600);
            check(strong>=650 && strong<=800);
            equal(mild,InterventionRamp.delayMs(0,gesture));
        }
        check(InterventionRamp.delayMs(0,0)!=InterventionRamp.delayMs(0,1));
        for (long gesture=0;gesture<500;gesture++) {
            equal(InterventionRamp.delayMs(300_000,gesture),
                    InterventionRamp.delayMsForStage(AiIntensity.effectiveStage(0,true,3),gesture));
            equal(InterventionRamp.delayMs(0,gesture),
                    InterventionRamp.delayMsForStage(AiIntensity.effectiveStage(0,false,3),gesture));
        }
        check(InterventionRamp.delayRangeForStage(3).equals(
                InterventionRamp.delayRangeForStage(AiIntensity.effectiveStage(0,true,3))));
        System.out.println("Intervention thresholds and 500 bounded gesture delays passed");
    }
}
