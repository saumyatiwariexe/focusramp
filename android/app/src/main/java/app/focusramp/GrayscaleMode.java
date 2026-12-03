package app.focusramp;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.provider.Settings;
import android.util.Log;

/** Optional ADB-enabled experiment. Ordinary Android installs cannot write secure color settings. */
final class GrayscaleMode {
    private static final String ENABLED="accessibility_display_daltonizer_enabled";
    private static final String MODE="accessibility_display_daltonizer";
    private static final String NONE="<unset>";
    private GrayscaleMode() {}
    private static SharedPreferences prefs(Context context) { return context.getSharedPreferences("focusramp_display",Context.MODE_PRIVATE); }

    static boolean available(Context context) {
        return context.checkSelfPermission(Manifest.permission.WRITE_SECURE_SETTINGS)==PackageManager.PERMISSION_GRANTED;
    }
    static boolean apply(Context context) {
        if(!available(context)) { Log.w("FocusRampGray","Development permission unavailable"); return false; }
        SharedPreferences p=prefs(context);
        if(p.getBoolean("gray.active",false)) {
            String currentEnabled=Settings.Secure.getString(context.getContentResolver(),ENABLED);
            String currentMode=Settings.Secure.getString(context.getContentResolver(),MODE);
            if("1".equals(currentEnabled) && "0".equals(currentMode)) return true;
            p.edit().remove("gray.active").remove("gray.mode").remove("gray.enabled").apply();
            if("1".equals(currentEnabled)) return false;
        }
        String enabled=Settings.Secure.getString(context.getContentResolver(),ENABLED);
        String mode=Settings.Secure.getString(context.getContentResolver(),MODE);
        // Preserve the student's own color correction; never replace an enabled mode.
        if("1".equals(enabled)) { Log.i("FocusRampGray","Existing color correction preserved"); return false; }
        p.edit().putString("gray.enabled",enabled==null?NONE:enabled)
                .putString("gray.mode",mode==null?NONE:mode)
                .putBoolean("gray.active",true).commit();
        try {
            if(Settings.Secure.putInt(context.getContentResolver(),MODE,0)
                    && Settings.Secure.putInt(context.getContentResolver(),ENABLED,1)) {
                Log.i("FocusRampGray","Grayscale setting enabled"); return true;
            }
        } catch(SecurityException ignored) { Log.w("FocusRampGray","Secure setting write denied"); }
        Log.w("FocusRampGray","Secure setting write failed");
        restore(context);
        return false;
    }
    static void restore(Context context) {
        SharedPreferences p=prefs(context);
        if(!p.getBoolean("gray.active",false)) {
            // 0.5.1 saved its recovery state in the older unscoped preferences.
            SharedPreferences legacy=context.getSharedPreferences("focusramp",Context.MODE_PRIVATE);
            if(legacy.getBoolean("gray.active",false))p=legacy;
        }
        if(!p.getBoolean("gray.active",false) || !available(context)) return;
        String enabled=Settings.Secure.getString(context.getContentResolver(),ENABLED);
        String mode=Settings.Secure.getString(context.getContentResolver(),MODE);
        try {
            // Respect changes made by the student while the experiment was active.
            if("1".equals(enabled) && "0".equals(mode)) {
                String originalMode=p.getString("gray.mode",NONE);
                String originalEnabled=p.getString("gray.enabled",NONE);
                Settings.Secure.putString(context.getContentResolver(),MODE,NONE.equals(originalMode)?null:originalMode);
                Settings.Secure.putString(context.getContentResolver(),ENABLED,NONE.equals(originalEnabled)?null:originalEnabled);
                Log.i("FocusRampGray","Original color setting restored");
            }
            p.edit().remove("gray.active").remove("gray.mode").remove("gray.enabled").apply();
        } catch(SecurityException ignored) { /* Preserve backup for the next service start. */ }
    }
}
