import app.focusramp.AiIntensity;

public class AiIntensityTest {
    static void equal(int expected,int actual) { if(expected!=actual) throw new AssertionError(expected+" != "+actual); }
    static void check(boolean value) { if(!value) throw new AssertionError("Expected true"); }
    public static void main(String[] args) {
        AiIntensity.Snapshot sample=AiIntensity.snapshot(91*60_000L,60,120,5,3,2);
        equal(91,sample.selectedMinutes);equal(60,sample.budgetMinutes);equal(31,sample.overageMinutes);
        equal(120,sample.scrolls);equal(5,sample.pauses);equal(3,sample.continued);equal(2,sample.left);
        AiIntensity.Snapshot corrupt=AiIntensity.snapshot(Long.MAX_VALUE,-5,Integer.MAX_VALUE,-1,999999,-8);
        equal(1440,corrupt.selectedMinutes);equal(1,corrupt.budgetMinutes);
        equal(1439,corrupt.overageMinutes);equal(100000,corrupt.scrolls);
        equal(0,corrupt.pauses);equal(10000,corrupt.continued);equal(0,corrupt.left);
        equal(0,AiIntensity.effectiveStage(-1,true,3));
        equal(1,AiIntensity.effectiveStage(0,false,3));
        equal(1,AiIntensity.effectiveStage(0,true,0));
        equal(3,AiIntensity.effectiveStage(0,true,3));
        equal(2,AiIntensity.effectiveStage(120_000,true,1));
        equal(3,AiIntensity.effectiveStage(300_000,true,1));
        equal(1,AiIntensity.effectiveStage(0,true,99));
        check(AiIntensity.validReason("Selected-app use is rising today"));
        check(!AiIntensity.validReason(""));
        check(!AiIntensity.validReason("A\nB"));
        check(!AiIntensity.validReason("x".repeat(161)));
        AiIntensity.Snapshot partialMinute=AiIntensity.snapshot(60*60_000L+59_999,60,0,0,0,0);
        equal(0,partialMinute.overageMinutes);
        check(!AiIntensity.shouldRequest(1,0,partialMinute.overageMinutes));
        AiIntensity.Snapshot fullMinute=AiIntensity.snapshot(61*60_000L,60,0,0,0,0);
        equal(1,fullMinute.overageMinutes);
        check(AiIntensity.shouldRequest(1,0,fullMinute.overageMinutes));
        check(!AiIntensity.shouldRequest(1,1,1));
        check(AiIntensity.shouldRequest(3,1,5));
        check(!AiIntensity.shouldRequest(3,3,5));
        check(!AiIntensity.shouldRequest(0,0,1));
        equal(60_000,(int)AiIntensity.firstRequestAt(0,0));
        equal(60_000,(int)AiIntensity.firstRequestAt(59_999,0));
        check(AiIntensity.firstRequestAt(60_000,0)==Long.MAX_VALUE);
        check(AiIntensity.firstRequestAt(0,1)==Long.MAX_VALUE);
        System.out.println("Gemini snapshot bounds, stage fallback, and response checks passed");
    }
}
