package app.focusramp;

import android.content.Context;
import android.content.SharedPreferences;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Set;
import java.util.HashSet;
import java.util.Map;

final class Plan {
    static final String[] PACKAGES = {"com.google.android.youtube", "com.instagram.android", "com.reddit.frontpage", "com.facebook.katana", "com.twitter.android", "com.zhiliaoapp.musically"};
    static final String[] LABELS = {"YouTube", "Instagram (including messages)", "Reddit", "Facebook", "X", "TikTok"};
    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(AccountScope.preferences(CloudSync.accountId(c)),Context.MODE_PRIVATE);
    }
    static boolean legacyAvailable(Context c) {
        if(!CloudSync.signedIn(c) || !CloudSync.authPrefs(c).getString("legacy.claimedBy","").isEmpty())return false;
        for(String key:c.getSharedPreferences("focusramp",Context.MODE_PRIVATE).getAll().keySet())
            if(!key.startsWith("sync.") && !key.startsWith("gray."))return true;
        return false;
    }
    static void importLegacy(Context c) {
        if(!legacyAvailable(c))throw new IllegalStateException("Previous phone data is no longer available to import.");
        SharedPreferences source=c.getSharedPreferences("focusramp",Context.MODE_PRIVATE),target=prefs(c);
        SharedPreferences.Editor edit=target.edit();
        for(Map.Entry<String,?> entry:source.getAll().entrySet()) {
            String key=entry.getKey();Object value=entry.getValue();
            if(key.startsWith("sync.")||key.startsWith("gray."))continue;
            if(value instanceof String)edit.putString(key,(String)value);
            else if(value instanceof Boolean)edit.putBoolean(key,(Boolean)value);
            else if(value instanceof Integer)edit.putInt(key,(Integer)value);
            else if(value instanceof Long)edit.putLong(key,(Long)value);
            else if(value instanceof Float)edit.putFloat(key,(Float)value);
            else if(value instanceof Set) {
                HashSet<String> strings=new HashSet<>();boolean valid=true;
                for(Object item:(Set<?>)value)if(item instanceof String)strings.add((String)item);else valid=false;
                if(valid)edit.putStringSet(key,strings);
            }
        }
        if(!edit.commit())throw new IllegalStateException("Phone data could not be imported.");
        if(!CloudSync.authPrefs(c).edit().putString("legacy.claimedBy",CloudSync.accountId(c)).commit())
            throw new IllegalStateException("Import completed, but its account marker could not be saved.");
    }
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
