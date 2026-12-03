package app.focusramp;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.GestureDescription;
import android.content.*;
import android.graphics.PixelFormat;
import android.graphics.Color;
import android.graphics.Path;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.*;
import android.util.Log;
import android.view.*;
import android.view.accessibility.AccessibilityEvent;
import android.widget.*;
import java.time.LocalDate;
import java.time.ZoneId;
import java.lang.ref.WeakReference;
import java.util.HashMap;

public class PauseService extends AccessibilityService {
    private static WeakReference<PauseService> active = new WeakReference<>(null);
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Handler usageHandler = new Handler(Looper.getMainLooper());
    private final Handler touchHandler = new Handler(Looper.getMainLooper());
    private final Handler rampHandler = new Handler(Looper.getMainLooper());
    private final HashMap<String,Long> allowed = new HashMap<>();
    private WindowManager wm;
    private View overlay;
    private TextView island;
    private View islandView;
    private boolean islandEffects;
    private View touchView;
    private TextView touchLabel;
    private View grayWashView;
    private Path touchPath;
    private long touchStarted;
    private boolean replaying;
    private boolean ownerVisible;
    private long lastScrollAt;
    private String shownPackage = "";
    private String foregroundPackage = "";
    private String usagePackage = "";
    private SharedPreferences usagePrefs;
    private long usageStarted;
    private String activeAccountId = "";
    private long gestureNumber;
    private long suppressUntil;
    private long lastSelectedActivityAt;
    private final BroadcastReceiver screen = new BroadcastReceiver() { public void onReceive(Context c, Intent i) { stopUsage(); rampHandler.removeCallbacksAndMessages(null); foregroundPackage = ""; touchHandler.removeCallbacksAndMessages(null); replaying=false; dismiss(); hideIsland(); hideTouchGate(); hideGrayWash(); GrayscaleMode.restore(PauseService.this); } };
    static void dismissActive() { PauseService s = active.get(); if(s != null) {
        s.ownerVisible=true; s.stopUsage(); s.rampHandler.removeCallbacksAndMessages(null); s.foregroundPackage="";
        s.dismiss(); s.hideIsland(); s.hideTouchGate(); s.hideGrayWash(); GrayscaleMode.restore(s);
    } }
    static void ownerHidden() { PauseService s=active.get(); if(s!=null) s.ownerVisible=false; }
    @Override protected void onServiceConnected() {
        active = new WeakReference<>(this); wm = (WindowManager)getSystemService(WINDOW_SERVICE);
        activeAccountId=CloudSync.accountId(this);
        GrayscaleMode.restore(this); // Recover the user's original colors after a service restart.
        if(Build.VERSION.SDK_INT >= 33) registerReceiver(screen, new IntentFilter(Intent.ACTION_SCREEN_OFF), Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(screen, new IntentFilter(Intent.ACTION_SCREEN_OFF));
    }
    @Override public void onAccessibilityEvent(AccessibilityEvent event) {
        String account=CloudSync.accountId(this);
        if(!account.equals(activeAccountId)) {
            stopUsage();rampHandler.removeCallbacksAndMessages(null);touchHandler.removeCallbacksAndMessages(null);
            replaying=false;dismiss();hideIsland();hideTouchGate();hideGrayWash();GrayscaleMode.restore(this);
            allowed.clear();foregroundPackage="";activeAccountId=account;
        }
        if(event.getPackageName() == null) return;
        String name = event.getPackageName().toString();
        if(event.getEventType() == AccessibilityEvent.TYPE_VIEW_SCROLLED) {
            if(!ownerVisible && !name.equals(foregroundPackage) && Plan.target(Plan.prefs(this),name)) handleForeground(name);
            countScroll(name, event);
            return;
        }
        if(event.getEventType()==AccessibilityEvent.TYPE_VIEW_CLICKED
                || event.getEventType()==AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED) {
            if(!ownerVisible && !name.equals(foregroundPackage) && Plan.target(Plan.prefs(this),name)) {
                Log.i("FocusRampWindow","Selected app activity event="+event.getEventType());
                lastSelectedActivityAt=SystemClock.elapsedRealtime();
                handleForeground(name);
            }
            return;
        }
        if(event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return;
        // On this device a stale system ListView event can arrive just after the selected
        // app's return event. The actual Recents launcher event still hides our effects.
        if(name.equals("com.android.systemui") && event.getClassName()!=null
                && "android.widget.ListView".contentEquals(event.getClassName())
                && SystemClock.elapsedRealtime()-lastSelectedActivityAt<300) return;
        if(name.equals("com.android.systemui") || name.equals("com.nothing.launcher"))
            Log.i("FocusRampWindow","System window class="+event.getClassName());
        // Ignore events generated by our own overlay; no screen nodes or event text are read.
        if(name.equals(getPackageName())) {
            // Our accessibility overlays also emit window events. Only the real activity ends the session.
            if(event.getClassName()!=null && MainActivity.class.getName().contentEquals(event.getClassName())) {
                ownerVisible=true;
                stopUsage(); rampHandler.removeCallbacksAndMessages(null); foregroundPackage="";
                hideTouchGate(); hideGrayWash(); GrayscaleMode.restore(this);
            }
            return;
        }
        handleForeground(name);
    }
    void handleForeground(String name) {
        if(ownerVisible && Plan.target(Plan.prefs(this),name)) return;
        if(!name.equals(foregroundPackage)) { stopUsage(); rampHandler.removeCallbacksAndMessages(null); touchHandler.removeCallbacksAndMessages(null); replaying=false; }
        foregroundPackage = name;
        SharedPreferences p = Plan.prefs(this);
        if(accountInactive() || !p.getBoolean("consent", false) || !p.getBoolean("adult", false) || LocalDate.now().toString().equals(p.getString("skipDay", ""))) { rampHandler.removeCallbacksAndMessages(null); dismiss(); hideIsland(); hideTouchGate(); hideGrayWash(); GrayscaleMode.restore(this); return; }
        if(!Plan.target(p, name)) { rampHandler.removeCallbacksAndMessages(null); dismiss(); hideIsland(); hideTouchGate(); hideGrayWash(); GrayscaleMode.restore(this); return; }
        if(overlay != null && name.equals(shownPackage)) return;
        showIsland();
        if(SystemClock.elapsedRealtime() < suppressUntil) return;
        long expiry = allowed.getOrDefault(name, 0L);
        if(SystemClock.elapsedRealtime() < expiry) { startUsage(name); scheduleExpiry(name, expiry); refreshEffects(); return; }
        dismiss(); showPause(name);
    }
    int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }
    long overageMs() { return todayUsedNow() - Plan.budget(Plan.prefs(this))*60_000L; }
    void scheduleNextRampStage(String name) {
        rampHandler.removeCallbacksAndMessages(null);
        long elapsed=overageMs(),next=InterventionRamp.nextStageAt(elapsed);
        if(elapsed<0) return; // The daily-allowance timer will turn effects on at the threshold.
        if(next==Long.MAX_VALUE) return;
        rampHandler.postDelayed(()->{
            if(name.equals(foregroundPackage) && effectsAllowed()) refreshEffects();
        },Math.max(1,next-elapsed));
    }
    void countScroll(String name, AccessibilityEvent event) {
        SharedPreferences p = Plan.prefs(this);
        if(accountInactive() || overlay != null || !name.equals(foregroundPackage) || !p.getBoolean("consent", false)
                || !p.getBoolean("adult", false) || !Plan.target(p, name)
                || LocalDate.now().toString().equals(p.getString("skipDay", ""))) return;
        long now = SystemClock.elapsedRealtime();
        if(now - lastScrollAt < 650) return;
        lastScrollAt = now;
        String day = LocalDate.now().toString();
        String total = "scroll." + day;
        String app = total + "." + name;
        p.edit().putInt(total, p.getInt(total, 0) + 1).putInt(app, p.getInt(app, 0) + 1).apply();
        updateIsland();
        updateTouchLabel();
    }
    void showIsland() {
        SharedPreferences p=Plan.prefs(this);
        if(overlay != null || touchView != null || wm == null) return;
        boolean effects=effectsAllowed() && InterventionRamp.stage(overageMs())>=1
                && (p.getBoolean("touchFriction",false) || p.getBoolean("grayscale",false));
        if(!p.getBoolean("island",true) && !effects) return;
        if(islandView!=null && islandEffects==effects) return;
        hideIsland();
        LinearLayout pill=new LinearLayout(this); pill.setGravity(Gravity.CENTER_VERTICAL);
        pill.setPadding(dp(16),dp(3),dp(3),dp(3)); pill.setBackground(shape(0xff262626));
        TextView v = new TextView(this); v.setTextSize(13); v.setTypeface(Typeface.DEFAULT,Typeface.BOLD);
        v.setTextColor(Color.WHITE); v.setGravity(Gravity.CENTER); pill.addView(v); island=v;
        if(effects) {
            Button off=new Button(this); off.setText("Effects off"); off.setAllCaps(false); off.setTextSize(12);
            off.setTextColor(0xff172a21); off.setBackground(shape(0xffd8f6df));
            off.setContentDescription("Turn off touch delay and gray wash");
            LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(dp(88),dp(48)); lp.leftMargin=dp(10); pill.addView(off,lp);
            off.setOnClickListener(view->disableEffects());
        }
        WindowManager.LayoutParams params = new WindowManager.LayoutParams(-2,-2,
                WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                effects?WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE:
                        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,
                PixelFormat.TRANSLUCENT);
        params.gravity=Gravity.TOP | Gravity.CENTER_HORIZONTAL; params.y=dp(10);
        try { wm.addView(pill,params); islandView=pill; islandEffects=effects; updateIsland(); }
        catch(RuntimeException e) { island=null; islandView=null; islandEffects=false; }
    }
    void updateIsland() {
        if(island!=null) {
            SharedPreferences p=Plan.prefs(this);
            if(islandEffects && !p.getBoolean("island",true)) island.setText("Effects on");
            else {
                int count=p.getInt("scroll." + LocalDate.now(),0);
                island.setText(count + (count==1 ? " scroll" : " scrolls"));
            }
        }
    }
    void hideIsland() {
        if(islandView!=null && wm!=null) { try { wm.removeView(islandView); } catch(RuntimeException ignored) {} }
        islandView=null; island=null; islandEffects=false;
    }
    boolean selectedActive() {
        SharedPreferences p=Plan.prefs(this);
        return !accountInactive() && p.getBoolean("adult",false) && p.getBoolean("consent",false)
                && !LocalDate.now().toString().equals(p.getString("skipDay",""))
                && Plan.target(p,foregroundPackage);
    }
    boolean accountInactive() { return activeAccountId.isEmpty() || !activeAccountId.equals(CloudSync.accountId(this)); }
    boolean effectsAllowed() {
        return selectedActive() && overlay==null
                && SystemClock.elapsedRealtime()<allowed.getOrDefault(foregroundPackage,0L);
    }
    void refreshEffects() {
        if(!effectsAllowed()) {
            hideTouchGate(); hideGrayWash(); GrayscaleMode.restore(this);
            return;
        }
        SharedPreferences p=Plan.prefs(this);
        long overage=overageMs();
        int stage=InterventionRamp.stage(overage);
        if(stage>=1 && p.getBoolean("grayscale",false)) {
            showGrayWash(InterventionRamp.washAlpha(overage));
            if(stage>=3) GrayscaleMode.apply(this); else GrayscaleMode.restore(this);
        } else { hideGrayWash(); GrayscaleMode.restore(this); }
        if(stage>=1 && p.getBoolean("touchFriction",false)) {
            showTouchGate(); updateTouchLabel();
        } else { hideTouchGate(); showIsland(); }
        scheduleNextRampStage(foregroundPackage);
    }
    void showGrayWash(int alpha) {
        if(wm==null) return;
        if(grayWashView==null) {
            View wash=new View(this);
            WindowManager.LayoutParams params=new WindowManager.LayoutParams(-1,-1,
                    WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,
                    PixelFormat.TRANSLUCENT);
            try { wm.addView(wash,params); grayWashView=wash; }
            catch(RuntimeException ignored) { return; }
        }
        grayWashView.setBackgroundColor(Color.argb(alpha,48,48,48));
    }
    void hideGrayWash() {
        if(grayWashView!=null && wm!=null) try { wm.removeView(grayWashView); } catch(RuntimeException ignored) {}
        grayWashView=null;
    }
    void showTouchGate() {
        if(touchView!=null || replaying || wm==null || !effectsAllowed()
                || !Plan.prefs(this).getBoolean("touchFriction",false)
                || InterventionRamp.stage(overageMs())==0) return;
        hideIsland();
        FrameLayout frame=new FrameLayout(this);
        View capture=new View(this); frame.addView(capture,new FrameLayout.LayoutParams(-1,-1));
        capture.setOnTouchListener((v,event)->captureTouch(event));
        LinearLayout pill=new LinearLayout(this); pill.setGravity(Gravity.CENTER_VERTICAL);
        pill.setPadding(dp(12),dp(3),dp(3),dp(3)); pill.setBackground(shape(0xff172a21));
        TextView label=new TextView(this); label.setTextColor(Color.WHITE); label.setTextSize(13);
        pill.addView(label); touchLabel=label; updateTouchLabel();
        Button off=new Button(this); off.setText("Effects off"); off.setAllCaps(false); off.setTextSize(13);
        off.setTextColor(0xff172a21); off.setBackground(shape(0xffd8f6df));
        off.setMinWidth(dp(84)); off.setMinHeight(dp(48));
        LinearLayout.LayoutParams offLp=new LinearLayout.LayoutParams(dp(90),dp(48)); offLp.leftMargin=dp(10); pill.addView(off,offLp);
        off.setContentDescription("Turn off touch delay and gray wash");
        off.setOnClickListener(v->disableEffects());
        FrameLayout.LayoutParams pillLp=new FrameLayout.LayoutParams(-2,dp(54),Gravity.TOP|Gravity.CENTER_HORIZONTAL);
        pillLp.topMargin=dp(8); frame.addView(pill,pillLp);
        WindowManager.LayoutParams params=new WindowManager.LayoutParams(-1,-1,
                WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,PixelFormat.TRANSLUCENT);
        try { wm.addView(frame,params); touchView=frame; Log.i("FocusRampTouch","Touch gate active"); }
        catch(RuntimeException error) { touchView=null; touchLabel=null; showIsland(); }
    }
    void updateTouchLabel() {
        if(touchLabel!=null) {
            int count=Plan.prefs(this).getInt("scroll."+LocalDate.now(),0);
            touchLabel.setText(count+" scrolls  ·  +"+InterventionRamp.delayRange(overageMs()));
        }
    }
    boolean captureTouch(MotionEvent event) {
        int action=event.getActionMasked();
        if(action==MotionEvent.ACTION_DOWN) {
            touchPath=new Path(); touchPath.moveTo(event.getRawX(),event.getRawY());
            touchStarted=SystemClock.elapsedRealtime(); return true;
        }
        if(action==MotionEvent.ACTION_POINTER_DOWN || action==MotionEvent.ACTION_CANCEL) {
            touchPath=null; disableTouchGate(); // Multi-touch cannot be replayed safely.
            return true;
        }
        if(touchPath==null) return true;
        if(action==MotionEvent.ACTION_MOVE || action==MotionEvent.ACTION_UP) {
            touchPath.lineTo(event.getRawX(),event.getRawY());
            if(action==MotionEvent.ACTION_UP) {
                Path gesturePath=touchPath; touchPath=null;
                long duration=Math.max(65,Math.min(1200,(SystemClock.elapsedRealtime()-touchStarted)*13/10));
                replayTouch(gesturePath,duration);
            }
        }
        return true;
    }
    void replayTouch(Path path,long duration) {
        hideTouchGate(); replaying=true;
        int delay=InterventionRamp.delayMs(overageMs(),++gestureNumber);
        touchHandler.postDelayed(()->{
            if(!effectsAllowed() || !Plan.prefs(this).getBoolean("touchFriction",false)) { replaying=false; refreshEffects(); return; }
            GestureDescription gesture=new GestureDescription.Builder()
                    .addStroke(new GestureDescription.StrokeDescription(path,0,duration)).build();
            boolean sent=dispatchGesture(gesture,new GestureResultCallback() {
                @Override public void onCompleted(GestureDescription g) { Log.i("FocusRampTouch","Gesture replayed"); replaying=false; touchHandler.postDelayed(()->refreshEffects(),100); }
                @Override public void onCancelled(GestureDescription g) { replaying=false; disableTouchGate(); }
            },touchHandler);
            if(!sent) { replaying=false; disableTouchGate(); }
        },delay);
    }
    void disableTouchGate() {
        Log.w("FocusRampTouch","Gesture unsupported; touch delay disabled");
        Plan.prefs(this).edit().putBoolean("touchFriction",false).apply();
        hideTouchGate(); showIsland();
    }
    void disableEffects() {
        Plan.prefs(this).edit().putBoolean("touchFriction",false).putBoolean("grayscale",false).apply();
        hideTouchGate(); hideGrayWash(); GrayscaleMode.restore(this);
        hideIsland(); showIsland();
    }
    void hideTouchGate() {
        touchPath=null; touchLabel=null;
        if(touchView!=null && wm!=null) try { wm.removeView(touchView); } catch(RuntimeException ignored) {}
        touchView=null;
    }
    GradientDrawable shape(int color) { GradientDrawable d = new GradientDrawable(); d.setColor(color); d.setCornerRadius(dp(14)); return d; }
    long usedToday() { return Math.max(0,Plan.prefs(this).getLong("used." + LocalDate.now(), 0L)); }
    long todayUsedNow() {
        long active = usagePackage.isEmpty() ? 0 : DailyUsage.activeToday(
                System.currentTimeMillis(),Math.max(0,SystemClock.elapsedRealtime()-usageStarted),ZoneId.systemDefault());
        return usedToday()+active;
    }
    void startUsage(String name) {
        if(name.equals(usagePackage)) return;
        stopUsage(); usagePackage = name; usagePrefs=Plan.prefs(this); usageStarted = SystemClock.elapsedRealtime(); scheduleBudget(name);
    }
    void stopUsage() {
        usageHandler.removeCallbacksAndMessages(null);
        if(!usagePackage.isEmpty()) {
            long elapsed = Math.max(0, SystemClock.elapsedRealtime() - usageStarted);
            SharedPreferences p = usagePrefs;
            SharedPreferences.Editor edit=p.edit();
            for(DailyUsage.Segment segment:DailyUsage.split(System.currentTimeMillis(),elapsed,ZoneId.systemDefault())) {
                String key="used."+segment.day;
                edit.putLong(key,Math.max(0,p.getLong(key,0L))+segment.milliseconds);
            }
            edit.apply();
        }
        usagePackage = ""; usagePrefs=null; usageStarted = 0;
    }
    void scheduleBudget(String name) {
        usageHandler.removeCallbacksAndMessages(null);
        long remaining = Plan.budget(Plan.prefs(this)) * 60_000L - todayUsedNow();
        long untilMidnight=DailyUsage.untilMidnight(System.currentTimeMillis(),ZoneId.systemDefault());
        long next=remaining>0 ? Math.min(remaining,untilMidnight) : untilMidnight;
        usageHandler.postDelayed(() -> {
            if(!name.equals(foregroundPackage) || !name.equals(usagePackage) || overlay != null) return;
            refreshEffects();
            scheduleBudget(name);
        }, Math.max(1,next));
    }
    void showPause(String name) {
        if(wm == null || accountInactive()) return;
        Log.i("FocusRampTouch","Pause gate shown");
        rampHandler.removeCallbacksAndMessages(null);
        hideTouchGate();
        hideGrayWash(); GrayscaleMode.restore(this);
        hideIsland();
        stopUsage();
        String appName=name;
        for(int i=0;i<Plan.PACKAGES.length;i++)if(Plan.PACKAGES[i].equals(name))appName=Plan.LABELS[i].replace(" (including messages)","");
        int wait = usedToday() >= Plan.budget(Plan.prefs(this))*60_000L ? 20 : 10;
        LinearLayout column = new LinearLayout(this); column.setOrientation(LinearLayout.VERTICAL); column.setPadding(dp(24), dp(38), dp(24), dp(32)); column.setBackgroundColor(0xfff4f5f7);
        TextView title = new TextView(this); title.setText("Pause before " + appName); title.setTextSize(26); title.setTypeface(Typeface.DEFAULT, Typeface.BOLD); title.setTextColor(0xff262626); column.addView(title);
        TextView copy = new TextView(this); copy.setText("Do you still want to open it?"); copy.setTextSize(17); copy.setTextColor(0xff65686d); copy.setPadding(0,dp(10),0,dp(24)); column.addView(copy);
        TextView countdown = new TextView(this); countdown.setText(String.valueOf(wait)); countdown.setTextSize(58); countdown.setTypeface(Typeface.DEFAULT,Typeface.BOLD); countdown.setTextColor(Color.WHITE); countdown.setGravity(Gravity.CENTER);
        GradientDrawable timerShape=new GradientDrawable();timerShape.setShape(GradientDrawable.OVAL);timerShape.setColor(0xff262626);countdown.setBackground(timerShape);
        LinearLayout.LayoutParams circle = new LinearLayout.LayoutParams(dp(142),dp(142)); circle.gravity=Gravity.CENTER_HORIZONTAL; circle.bottomMargin=dp(8); column.addView(countdown,circle);
        TextView secondsLabel = new TextView(this); secondsLabel.setText("seconds to continue"); secondsLabel.setTextSize(14); secondsLabel.setTextColor(0xff65686d); secondsLabel.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams secLp=new LinearLayout.LayoutParams(-1,dp(28)); secLp.bottomMargin=dp(22); column.addView(secondsLabel,secLp);
        Button leave = button(column, "Leave app now");
        Button next = button(column, "Continue"); next.setEnabled(false);
        TextView more = new TextView(this); more.setText("Need more time?"); more.setTextSize(14); more.setTextColor(0xff65686d); more.setPadding(0,dp(18),0,dp(8)); column.addView(more);
        LinearLayout options=new LinearLayout(this); options.setOrientation(LinearLayout.HORIZONTAL); column.addView(options);
        Button minute = smallButton(options, "1 min");
        Button fifteen = smallButton(options, "15 min");
        Button today = smallButton(options, "Today off");
        TextView usage = new TextView(this); usage.setText((usedToday()/60_000) + " / " + Plan.budget(Plan.prefs(this)) + " min in selected apps today"); usage.setTextSize(13); usage.setTextColor(0xff65686d); usage.setPadding(0,dp(22),0,0); column.addView(usage);
        leave.setOnClickListener(v -> { Plan.count(Plan.prefs(this), "abandoned"); suppressUntil = SystemClock.elapsedRealtime() + 1500; dismiss(); performGlobalAction(GLOBAL_ACTION_HOME); });
        next.setOnClickListener(v -> permit(name, 60_000));
        minute.setOnClickListener(v -> permit(name, 60_000));
        fifteen.setOnClickListener(v -> permit(name, 900_000));
        today.setOnClickListener(v -> { Plan.count(Plan.prefs(this), "dayBypasses"); Plan.prefs(this).edit().putString("skipDay", LocalDate.now().toString()).apply(); dismiss(); });
        ScrollView scroll = new ScrollView(this); scroll.setFillViewport(true); scroll.setBackgroundColor(0xfff5f7f3); scroll.addView(column);
        WindowManager.LayoutParams params = new WindowManager.LayoutParams(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.OPAQUE);
        try { wm.addView(scroll, params); overlay = scroll; shownPackage = name; Plan.count(Plan.prefs(this), "attempted"); }
        catch(RuntimeException error) { overlay = null; shownPackage = ""; return; } // Fail open if the OS rejects the overlay.
        long deadline = SystemClock.elapsedRealtime() + wait * 1000L;
        Runnable tick = new Runnable() { public void run() {
            if(overlay != scroll) return;
            long seconds = (long)Math.ceil((deadline - SystemClock.elapsedRealtime()) / 1000.0);
            if(seconds <= 0) { countdown.setText("0"); secondsLabel.setText("Ready when you are"); next.setText("Continue for 1 minute"); next.setEnabled(true); }
            else { countdown.setText(String.valueOf(seconds)); handler.postDelayed(this, 250); }
        }}; handler.post(tick);
    }
    Button button(LinearLayout parent, String text) { Button b = new Button(this); boolean primary = text.equals("Leave app now"); b.setText(text); b.setTextSize(16); b.setAllCaps(false); b.setMinHeight(dp(52)); b.setTextColor(primary ? Color.WHITE : 0xff236b46); b.setBackground(shape(primary ? 0xff236b46 : 0xffe6f0e8)); LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1,dp(52)); lp.bottomMargin=dp(12); parent.addView(b,lp); return b; }
    Button smallButton(LinearLayout parent,String text) { Button b=new Button(this);b.setText(text);b.setAllCaps(false);b.setTextSize(14);b.setTextColor(0xff262626);b.setBackground(shape(Color.WHITE));LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,dp(48),1);lp.rightMargin=dp(6);parent.addView(b,lp);return b; }
    void permit(String name, long duration) {
        if(accountInactive()) { dismiss(); return; }
        Log.i("FocusRampTouch","Pause allowed");
        Plan.count(Plan.prefs(this), "continued");
        long expiry = SystemClock.elapsedRealtime() + duration;
        allowed.put(name, expiry);
        dismiss();
        startUsage(name);
        showIsland();
        refreshEffects();
        scheduleExpiry(name, expiry);
    }
    void scheduleExpiry(String name, long expiry) {
        handler.removeCallbacksAndMessages(null);
        handler.postDelayed(() -> {
            if(allowed.getOrDefault(name, 0L) != expiry) return;
            allowed.remove(name);
            stopUsage();
            SharedPreferences p = Plan.prefs(this);
            PowerManager power = (PowerManager)getSystemService(POWER_SERVICE);
            if(name.equals(foregroundPackage) && power != null && power.isInteractive()
                    && p.getBoolean("consent", false) && p.getBoolean("adult", false)
                    && !LocalDate.now().toString().equals(p.getString("skipDay", ""))
                    && Plan.target(p, name)) showPause(name);
        }, Math.max(1, expiry - SystemClock.elapsedRealtime()));
    }
    void dismiss() { handler.removeCallbacksAndMessages(null); if(overlay != null && wm != null) { try { wm.removeView(overlay); } catch(RuntimeException ignored) {} } overlay = null; shownPackage = ""; }
    @Override public void onInterrupt() { stopUsage(); rampHandler.removeCallbacksAndMessages(null); touchHandler.removeCallbacksAndMessages(null); replaying=false; dismiss(); hideIsland(); hideTouchGate(); hideGrayWash(); GrayscaleMode.restore(this); }
    @Override public void onDestroy() { stopUsage(); rampHandler.removeCallbacksAndMessages(null); touchHandler.removeCallbacksAndMessages(null); replaying=false; dismiss(); hideIsland(); hideTouchGate(); hideGrayWash(); GrayscaleMode.restore(this); active.clear(); try { unregisterReceiver(screen); } catch(IllegalArgumentException ignored) {} super.onDestroy(); }
}
