package app.focusramp;

/** Staged effects after the student's daily selected-app allowance is exhausted. */
public final class InterventionRamp {
    public static final long MEDIUM_MS = 120_000L;
    public static final long STRONG_MS = 300_000L;

    private InterventionRamp() {}

    public static int stage(long overageMs) {
        if (overageMs < 0) return 0;
        if (overageMs < MEDIUM_MS) return 1;
        if (overageMs < STRONG_MS) return 2;
        return 3;
    }

    /** A bounded, repeatable variation for each real single-finger gesture. */
    public static int delayMs(long overageMs, long gestureNumber) {
        return delayMsForStage(stage(overageMs),gestureNumber);
    }

    public static int delayMsForStage(int level,long gestureNumber) {
        int jitter=(int)Math.floorMod(gestureNumber*73L+41L,151L);
        switch (level) {
            case 1: return 250+jitter;
            case 2: return 450+jitter;
            case 3: return 650+jitter;
            default: return 0;
        }
    }

    public static String delayRange(long overageMs) {
        return delayRangeForStage(stage(overageMs));
    }

    public static String delayRangeForStage(int level) {
        switch (level) {
            case 1: return "250-400 ms";
            case 2: return "450-600 ms";
            case 3: return "650-800 ms";
            default: return "off";
        }
    }

    /** Neutral tint opacity. This is a visual wash, not partial system grayscale. */
    public static int washAlpha(long overageMs) {
        return washAlphaForStage(stage(overageMs));
    }

    public static int washAlphaForStage(int level) {
        switch (level) {
            case 1: return 28;
            case 2: return 56;
            case 3: return 84;
            default: return 0;
        }
    }

    public static long nextStageAt(long overageMs) {
        if (overageMs < 0) return 0;
        if (overageMs < MEDIUM_MS) return MEDIUM_MS;
        if (overageMs < STRONG_MS) return STRONG_MS;
        return Long.MAX_VALUE;
    }
}
