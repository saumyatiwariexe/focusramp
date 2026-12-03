package app.focusramp;

/** Pure, bounded client decisions around an optional Gemini response. */
public final class AiIntensity {
    private AiIntensity() {}

    public static final class Snapshot {
        public final int selectedMinutes, budgetMinutes, overageMinutes;
        public final int scrolls, pauses, continued, left;
        Snapshot(int selectedMinutes,int budgetMinutes,int scrolls,int pauses,int continued,int left) {
            this.selectedMinutes=selectedMinutes;
            this.budgetMinutes=budgetMinutes;
            this.overageMinutes=Math.max(0,selectedMinutes-budgetMinutes);
            this.scrolls=scrolls;
            this.pauses=pauses;
            this.continued=continued;
            this.left=left;
        }
    }

    public static int bounded(int value,int maximum) { return Math.min(maximum,Math.max(0,value)); }

    public static Snapshot snapshot(long selectedMs,int budget,int scrolls,int pauses,int continued,int left) {
        return new Snapshot((int)Math.min(1440,Math.max(0,selectedMs)/60_000L),
                Math.min(1440,Math.max(1,budget)),bounded(scrolls,100_000),bounded(pauses,10_000),
                bounded(continued,10_000),bounded(left,10_000));
    }

    /** A validated model response may advance effects; the local ramp remains the safe floor. */
    public static int effectiveStage(long overageMs,boolean optedIn,int modelLevel) {
        int local=InterventionRamp.stage(overageMs);
        if(local==0 || !optedIn || modelLevel<1 || modelLevel>3) return local;
        return Math.max(local,modelLevel);
    }

    public static boolean validReason(String reason) {
        return reason!=null && !reason.trim().isEmpty() && reason.length()<=160
                && reason.indexOf('\n')<0 && reason.indexOf('\r')<0;
    }

    public static boolean shouldRequest(int baselineStage,int alreadyRequestedStage,int overageMinutes) {
        return baselineStage>=1 && baselineStage<=3 && alreadyRequestedStage<baselineStage
                && overageMinutes>=1;
    }

    /** At the first threshold, wait for one complete overage minute so integer API metrics stay truthful. */
    public static long firstRequestAt(long overageMs,int alreadyRequestedStage) {
        return overageMs>=0 && overageMs<60_000L && alreadyRequestedStage<1
                ? 60_000L : Long.MAX_VALUE;
    }
}
