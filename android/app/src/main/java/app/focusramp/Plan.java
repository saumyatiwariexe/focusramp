package app.focusramp;

import android.content.Context;
import android.content.SharedPreferences;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Set;
import java.util.HashSet;

final class Plan {
    static final String[] PACKAGES = {"com.google.android.youtube", "com.instagram.android", "com.reddit.frontpage", "com.facebook.katana", "com.twitter.android", "com.zhiliaoapp.musically"};
    static final String[] LABELS = {"YouTube", "Instagram (including messages)", "Reddit", "Facebook", "X", "TikTok"};
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("focusramp", Context.MODE_PRIVATE); }
    static int budget(SharedPreferences p) {
        int base = p.getInt("base", 60), floor = p.getInt("floor", 20);
        try {
            return RampBudget.calculate(base, floor, LocalDate.now(), LocalDate.parse(p.getString("exam", "")), p.getBoolean("ramp", true));
        } catch (Exception e) { return base; }
    }
    static boolean target(SharedPreferences p, String name) {
        boolean supported = false;
        for (String candidate : PACKAGES) if (candidate.equals(name)) supported = true;
        return supported && p.getStringSet("targets", new HashSet<>()).contains(name);
    }
    static void count(SharedPreferences p, String metric) {
        String key = "metric." + LocalDate.now() + "." + metric;
        p.edit().putInt(key, p.getInt(key, 0) + 1).apply();
    }
}
