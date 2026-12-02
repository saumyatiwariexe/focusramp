package app.focusramp;

import android.app.Activity;
import android.app.AlertDialog;
import android.os.Bundle;
import android.content.Intent;
import android.content.SharedPreferences;
import android.provider.Settings;
import android.view.View;
import android.widget.*;
import java.time.LocalDate;
import java.util.*;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

public class MainActivity extends Activity {
    SharedPreferences p;
    LinearLayout layout;
    EditText exam, base, floor;
    CheckBox adult, consent, ramp;
    final List<CheckBox> targets = new ArrayList<>();
    TextView status;
    @Override public void onCreate(Bundle state) { super.onCreate(state); p = Plan.prefs(this); render(); }
    @Override protected void onResume() { super.onResume(); PauseService.dismissActive(); }
    int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }
    TextView text(String value, int size) {
        TextView view = new TextView(this); view.setText(value); view.setTextSize(size); view.setTextColor(0xff19372d); view.setPadding(0, dp(8), 0, dp(8)); layout.addView(view); return view;
    }
    EditText field(String label, String value, int type) {
        text(label, 16); EditText e = new EditText(this); e.setSingleLine(); e.setText(value); e.setInputType(type); e.setContentDescription(label); layout.addView(e); return e;
    }
    CheckBox check(String label, boolean checked) {
        CheckBox c = new CheckBox(this); c.setText(label); c.setTextSize(16); c.setChecked(checked); c.setMinHeight(dp(48)); layout.addView(c); return c;
    }
    void button(String title, View.OnClickListener action) { Button b = new Button(this); b.setText(title); b.setAllCaps(false); b.setMinHeight(dp(48)); b.setOnClickListener(action); layout.addView(b); }
    void render() {
        targets.clear(); ScrollView scroll = new ScrollView(this); layout = new LinearLayout(this); layout.setOrientation(LinearLayout.VERTICAL); layout.setPadding(dp(24), dp(24), dp(24), dp(32)); scroll.addView(layout); setContentView(scroll);
        scroll.setOnApplyWindowInsetsListener((v, i) -> { v.setPadding(i.getSystemWindowInsetLeft(), i.getSystemWindowInsetTop(), i.getSystemWindowInsetRight(), i.getSystemWindowInsetBottom()); return i; });
        text("FocusRamp", 32); text("A small pause. A deliberate choice.", 18);
        text("Android prototype • local only", 16);
        status = text("Today's suggested budget: " + Plan.budget(p) + " min\nBudgets are guidance in this prototype, not a measured or enforced limit.", 16);
        String day = "metric." + LocalDate.now() + ".";
        text("Today's pause choices\n" + p.getInt(day + "attempted", 0) + " pauses shown · " + p.getInt(day + "continued", 0) + " continued · " + p.getInt(day + "abandoned", 0) + " left", 16);
        text("Your exam plan", 23);
        exam = field("Exam date (YYYY-MM-DD)", p.getString("exam", LocalDate.now().plusDays(14).toString()), 1);
        base = field("Usual daily budget (minutes)", "" + p.getInt("base", 60), 2);
        floor = field("Exam-day budget (minutes)", "" + p.getInt("floor", 20), 2);
        ramp = check("Gradually tighten the suggestion over 14 days", p.getBoolean("ramp", true));
        text("Apps to pause", 23); text("Only these entertainment apps can be selected. Other apps, including dialer, SMS, maps and payment apps, are never targeted. Instagram messages are part of Instagram: leave it unselected if you need those messages without a pause.", 16);
        Set<String> selected = p.getStringSet("targets", new HashSet<>());
        for (int n = 0; n < Plan.PACKAGES.length; n++) targets.add(check(Plan.LABELS[n], selected.contains(Plan.PACKAGES[n])));
        text("You stay in control", 23);
        text("Accessibility access lets FocusRamp observe the package name of foreground window changes and display a 10-second pause over your selected apps. It never requests screen-content access or reads messages. Counts of pause attempts, continue choices and leave choices stay on this device. There is no server, account or sync. You can leave immediately, bypass the pause, or disable the service in Android Settings.", 16);
        adult = check("I confirm I am 18 or older", p.getBoolean("adult", false));
        consent = check("I agree to this local accessibility use", p.getBoolean("consent", false));
        button("Save plan", v -> save());
        button("Enable in Android Accessibility Settings", v -> { if(save()) startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)); });
        button("Pause FocusRamp for today", v -> { p.edit().putString("skipDay", LocalDate.now().toString()).apply(); PauseService.dismissActive(); Toast.makeText(this, "Pauses off for today", Toast.LENGTH_SHORT).show(); });
        button("Resume pauses today", v -> { p.edit().remove("skipDay").apply(); Toast.makeText(this, "Pauses resume on the next app entry", Toast.LENGTH_SHORT).show(); });
        button("Export local data", v -> { Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT); i.setType("application/json"); i.putExtra(Intent.EXTRA_TITLE, "focusramp-android.json"); startActivityForResult(i, 1); });
        button("Delete all local data", v -> new AlertDialog.Builder(this).setTitle("Delete this device's data?").setMessage("Removes your plan, consent and counts. App pauses stop. Android service access can also be disabled in Settings.").setNegativeButton("Keep data", null).setPositiveButton("Delete data", (d,w) -> { p.edit().clear().apply(); PauseService.dismissActive(); render(); }).show());
        text("No trial results yet. These counts measure choices at a pause, not screen time, scrolling or attention. The web dashboard and extension have separate local data.", 16);
    }
    boolean save() {
        try {
            LocalDate.parse(exam.getText().toString().trim()); int b = Integer.parseInt(base.getText().toString()), f = Integer.parseInt(floor.getText().toString());
            if (b < 1 || b > 1440 || f < 1 || f > b) throw new IllegalArgumentException();
            if (!adult.isChecked() || !consent.isChecked()) { p.edit().putBoolean("consent", false).apply(); PauseService.dismissActive(); Toast.makeText(this, "Confirm age and consent before enabling pauses", Toast.LENGTH_LONG).show(); return false; }
            Set<String> selected = new HashSet<>(); for(int n=0;n<targets.size();n++) if(targets.get(n).isChecked()) selected.add(Plan.PACKAGES[n]);
            p.edit().putString("exam", exam.getText().toString().trim()).putInt("base", b).putInt("floor", f).putBoolean("ramp", ramp.isChecked()).putBoolean("adult", true).putBoolean("consent", true).putStringSet("targets", selected).apply();
            status.setText("Today's suggested budget: " + Plan.budget(p) + " min\nBudget guidance only; usage is not measured."); Toast.makeText(this, "Plan saved on this device", Toast.LENGTH_SHORT).show(); return true;
        } catch (Exception e) { Toast.makeText(this, "Use YYYY-MM-DD and budgets from 1 to 1440. Exam budget must not exceed usual budget.", Toast.LENGTH_LONG).show(); return false; }
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request,result,data);
        if(request == 1 && result == RESULT_OK && data != null && data.getData() != null) {
            try(java.io.OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                JSONObject json = new JSONObject(); for(Map.Entry<String,?> entry:p.getAll().entrySet()) json.put(entry.getKey(), JSONObject.wrap(entry.getValue()));
                out.write(json.toString(2).getBytes(StandardCharsets.UTF_8)); Toast.makeText(this,"Export saved",Toast.LENGTH_SHORT).show();
            } catch(Exception e) { Toast.makeText(this,"Could not export. Choose another location.",Toast.LENGTH_LONG).show(); }
        }
    }
}
