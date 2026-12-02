package app.focusramp;

import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.provider.Settings;
import android.view.*;
import android.widget.*;
import java.time.LocalDate;
import java.util.*;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

public class MainActivity extends Activity {
    static final int INK=0xff262626, MUTED=0xff65686d, GREEN=0xff21733d, BG=0xfff4f5f7, PALE=0xffe8f3eb, LINE=0xffe5e7eb, DARK=0xff262626;
    SharedPreferences p;
    LinearLayout root;
    EditText exam, base, floor;
    CheckBox adult, consent, ramp, islandToggle;
    final List<CheckBox> targets=new ArrayList<>();
    final List<String> targetPackages=new ArrayList<>();
    int page=0;
    @Override public void onCreate(Bundle b) { super.onCreate(b); p=Plan.prefs(this); }
    @Override protected void onResume() { super.onResume(); PauseService.dismissActive(); render(); }
    int dp(int v) { return Math.round(v*getResources().getDisplayMetrics().density); }
    GradientDrawable shape(int fill,int radius,int border) {
        GradientDrawable d=new GradientDrawable(); d.setColor(fill); d.setCornerRadius(dp(radius));
        if(border!=0)d.setStroke(dp(1),border); return d;
    }
    LinearLayout column() { LinearLayout l=new LinearLayout(this); l.setOrientation(1); return l; }
    TextView text(LinearLayout box,String s,int size,int color,boolean bold) {
        TextView t=new TextView(this); t.setText(s); t.setTextSize(size); t.setTextColor(color);
        if(bold)t.setTypeface(Typeface.DEFAULT,Typeface.BOLD); box.addView(t); return t;
    }
    void gap(LinearLayout box,int n) { box.addView(new View(this),new LinearLayout.LayoutParams(1,dp(n))); }
    LinearLayout card() {
        LinearLayout box=column(); box.setPadding(dp(18),dp(18),dp(18),dp(18)); box.setBackground(shape(Color.WHITE,12,LINE));
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2); lp.bottomMargin=dp(14); root.addView(box,lp); return box;
    }
    Button button(LinearLayout box,String s,boolean primary,View.OnClickListener click) {
        Button b=new Button(this); b.setText(s); b.setTextSize(16); b.setAllCaps(false); b.setTypeface(Typeface.DEFAULT,Typeface.BOLD);
        b.setTextColor(primary?Color.WHITE:INK); b.setBackground(shape(primary?GREEN:0xfff3f4f5,8,primary?0:LINE));
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,dp(52)); lp.topMargin=dp(10); box.addView(b,lp);
        b.setOnClickListener(click); return b;
    }
    void render() {
        getWindow().setStatusBarColor(BG); getWindow().setNavigationBarColor(BG);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        LinearLayout screen=column(); screen.setBackgroundColor(BG); setContentView(screen);
        ScrollView scroll=new ScrollView(this); scroll.setFillViewport(true); scroll.setClipToPadding(false);
        android.widget.FrameLayout frame=new android.widget.FrameLayout(this); frame.setBackgroundColor(BG);
        root=column(); root.setPadding(dp(16),0,dp(16),dp(28)); root.setBackgroundColor(BG);
        int width=Math.min(getResources().getDisplayMetrics().widthPixels,dp(600));
        android.widget.FrameLayout.LayoutParams frameParams=new android.widget.FrameLayout.LayoutParams(width,-2,Gravity.TOP|Gravity.CENTER_HORIZONTAL);
        frame.addView(root,frameParams); scroll.addView(frame); screen.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        scroll.post(() -> scroll.scrollTo(0,0));
        screen.setOnApplyWindowInsetsListener((v,i)->{ v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom()); return i; });
        LinearLayout header=column(); header.setPadding(dp(2),dp(18),dp(2),dp(18));
        text(header,"FocusRamp",24,INK,true);
        text(header,page==0?"Your day":page==1?"Activity":"Your plan",14,MUTED,false);
        root.addView(header,new LinearLayout.LayoutParams(-1,-2)); gap(root,4);
        if(page==0)renderToday(); else if(page==1)renderActivity(); else renderSetup();
        LinearLayout nav=new LinearLayout(this); nav.setBackgroundColor(Color.WHITE); nav.setPadding(dp(8),dp(7),dp(8),dp(7));
        screen.addView(nav,new LinearLayout.LayoutParams(-1,dp(66)));
        tab(nav,"Today",page==0,()->{page=0;render();});
        tab(nav,"Activity",page==1,()->{page=1;render();});
        tab(nav,"Plan",page==2,()->{page=2;render();});
    }
    void tab(LinearLayout box,String s,boolean active,Runnable click) {
        TextView t=new TextView(this); t.setText(s); t.setGravity(17); t.setTextSize(16); t.setTypeface(Typeface.DEFAULT,Typeface.BOLD);
        t.setTextColor(active?GREEN:MUTED); t.setBackground(shape(active?PALE:Color.WHITE,8,0));
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,-1,1); lp.rightMargin=dp(4); box.addView(t,lp); t.setOnClickListener(v->click.run());
    }
    boolean enabled() {
        String s=Settings.Secure.getString(getContentResolver(),Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        return s!=null&&s.contains(getPackageName()+"/"+PauseService.class.getName());
    }
    void renderToday() {
        boolean configured=p.getBoolean("consent",false)&&p.getBoolean("adult",false)&&!p.getStringSet("targets",new HashSet<>()).isEmpty();
        boolean off=LocalDate.now().toString().equals(p.getString("skipDay",""));
        LinearLayout status=card(); status.setBackground(shape(off?0xfff2f2f2:PALE,10,0));
        LinearLayout statusRow=new LinearLayout(this);statusRow.setGravity(Gravity.CENTER_VERTICAL);status.addView(statusRow);
        TextView statusName=text(statusRow,off?"Pauses off":configured&&enabled()?"Pauses on":"Finish setup",17,INK,true);
        statusName.setLayoutParams(new LinearLayout.LayoutParams(0,-2,1));
        TextView manage=text(statusRow,off?"Resume":configured&&enabled()?"Turn off":"Set up",14,GREEN,true);
        manage.setPadding(dp(12),dp(10),dp(4),dp(10));
        manage.setOnClickListener(v->{
            if(!configured||!enabled())page=2;
            else if(off)p.edit().remove("skipDay").apply();
            else {p.edit().putString("skipDay",LocalDate.now().toString()).apply();PauseService.dismissActive();}
            render();
        });
        LinearLayout time=card(); text(time,"Today",19,INK,true);gap(time,12);
        long minutes=p.getLong("used."+LocalDate.now(),0L)/60000;
        text(time,minutes+" min",36,INK,true);
        text(time,"in selected apps  /  "+Plan.budget(p)+" min guide",14,MUTED,false);
        gap(time,12);time.addView(new DashboardCharts.ProgressStrip(this,p),new LinearLayout.LayoutParams(-1,dp(18)));
        gap(time,18);
        LinearLayout metrics=new LinearLayout(this); time.addView(metrics);
        String day="metric."+LocalDate.now()+".";
        int shown=p.getInt(day+"attempted",0), continued=p.getInt(day+"continued",0), left=p.getInt(day+"abandoned",0);
        metric(metrics,String.valueOf(p.getInt("scroll."+LocalDate.now(),0)),"Scrolls");
        metric(metrics,String.valueOf(shown),"Pauses");
        metric(metrics,String.valueOf(left),"Left app");
        LinearLayout trend=card(); text(trend,"This week",19,INK,true); gap(trend,6);
        trend.addView(new DashboardCharts.Week(this,p,false),new LinearLayout.LayoutParams(-1,dp(174)));
        gap(trend,4); text(trend,"Selected-app minutes each day",13,MUTED,false);
        if(shown==0){gap(root,4);text(root,"Open a selected app to start recording activity.",14,MUTED,false);}
    }
    void metric(LinearLayout row,String value,String caption) {
        LinearLayout item=column(); item.setGravity(Gravity.CENTER);
        row.addView(item,new LinearLayout.LayoutParams(0,dp(70),1));
        text(item,value,22,INK,true); text(item,caption,13,MUTED,false);
    }
    void renderActivity() {
        LinearLayout scrolls=card(); text(scrolls,"Scroll activity",19,INK,true); gap(scrolls,5);
        text(scrolls,p.getInt("scroll."+LocalDate.now(),0)+" today",28,GREEN,true);
        scrolls.addView(new DashboardCharts.Week(this,p,true),new LinearLayout.LayoutParams(-1,dp(174)));
        text(scrolls,"Detected scroll events across selected apps",13,MUTED,false);
        LinearLayout history=card(); text(history,"Last 4 weeks",19,INK,true); gap(history,4);
        history.addView(new DashboardCharts.Heatmap(this,p),new LinearLayout.LayoutParams(-1,dp(126)));
        text(history,"Darker squares mean more detected scrolls.",13,MUTED,false);
        LinearLayout apps=card(); text(apps,"By app today",19,INK,true); gap(apps,12);
        Set<String> selected=p.getStringSet("targets",new HashSet<>());
        int visible=0;
        for(int n=0;n<Plan.PACKAGES.length;n++)if(selected.contains(Plan.PACKAGES[n])){
            String key="scroll."+LocalDate.now()+"."+Plan.PACKAGES[n];
            LinearLayout row=new LinearLayout(this); row.setGravity(Gravity.CENTER_VERTICAL);
            TextView label=text(row,Plan.LABELS[n],15,INK,false);
            label.setLayoutParams(new LinearLayout.LayoutParams(0,-2,1));
            text(row,String.valueOf(p.getInt(key,0)),18,INK,true); apps.addView(row); gap(apps,12); visible++;
        }
        if(visible==0)text(apps,"Choose apps in Plan to see a breakdown.",14,MUTED,false);
        text(root,"Scrolls are estimated from Android events. They are not a count of Reels or Shorts.",13,MUTED,false);
    }
    EditText field(LinearLayout box,String name,String value,int type) {
        text(box,name,15,INK,true); gap(box,5); EditText e=new EditText(this); e.setSingleLine(); e.setText(value);
        e.setInputType(type); e.setTextSize(16); e.setContentDescription(name); e.setPadding(dp(12),0,dp(12),0);
        e.setBackground(shape(BG,10,LINE)); box.addView(e,new LinearLayout.LayoutParams(-1,dp(52))); gap(box,16); return e;
    }
    CheckBox check(LinearLayout box,String s,boolean value) {
        CheckBox c=new CheckBox(this); c.setText(s); c.setTextColor(INK); c.setTextSize(16); c.setChecked(value);
        c.setMinHeight(dp(52)); box.addView(c,new LinearLayout.LayoutParams(-1,-2)); return c;
    }
    void renderSetup() {
        targets.clear(); targetPackages.clear();
        LinearLayout apps=card(); text(apps,"Choose apps",19,INK,true); gap(apps,4);
        text(apps,"Installed and supported",13,MUTED,false); gap(apps,10);
        Set<String> selected=p.getStringSet("targets",new HashSet<>());
        boolean firstSetup=!p.contains("targets");
        for(int n=0;n<Plan.PACKAGES.length;n++) {
            String name=Plan.PACKAGES[n];
            try {
                getPackageManager().getPackageInfo(name,0);
                targetPackages.add(name); targets.add(check(apps,Plan.LABELS[n],firstSetup||selected.contains(name)));
            } catch(PackageManager.NameNotFoundException ignored) {}
        }
        if(targets.isEmpty())text(apps,"No supported apps found. Install one of the supported apps, then reopen setup.",14,MUTED,false);
        gap(apps,8); text(apps,"Instagram includes messages.",13,MUTED,false);
        LinearLayout plan=card(); text(plan,"Daily guide",19,INK,true); gap(plan,16);
        exam=field(plan,"Exam date (YYYY-MM-DD)",p.getString("exam",LocalDate.now().plusDays(14).toString()),1);
        base=field(plan,"Usual daily guide (minutes)",""+p.getInt("base",60),2);
        floor=field(plan,"Exam-day guide (minutes)",""+p.getInt("floor",20),2);
        ramp=check(plan,"Gradually reduce the guide over 14 days",p.getBoolean("ramp",true));
        LinearLayout access=card(); text(access,"Pause controls",19,INK,true); gap(access,8);
        text(access,"FocusRamp sees selected app names and scroll events. It never reads messages or screen content. Counts stay on this phone.",14,MUTED,false);
        gap(access,6); text(access,"Pause: 10 seconds at open, 20 seconds after your daily guide.",13,MUTED,false);
        gap(access,10); adult=check(access,"I am 18 or older",p.getBoolean("adult",false));
        consent=check(access,"I agree to this accessibility use",p.getBoolean("consent",false));
        islandToggle=check(access,"Show a floating scroll counter",p.getBoolean("island",true));
        button(access,"Save and enable pauses",true,v->{if(save())startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS));});
        button(access,"Save plan",false,v->{if(save()){page=0;render();}});
        gap(access,12); text(access,enabled()?"Accessibility access is on":"Accessibility access is off",14,MUTED,false);
        LinearLayout color=card(); text(color,"Grayscale",19,INK,true); gap(color,7);
        text(color,"Android controls screen colors. Set a grayscale shortcut in Accessibility settings.",14,MUTED,false);
        button(color,"Open color settings",false,v->startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)));
        LinearLayout data=card(); text(data,"Your data",19,INK,true); gap(data,8);
        text(data,"Stored on this phone. No account or sync.",14,MUTED,false);
        button(data,"Export local data",false,v->{Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);i.setType("application/json");i.putExtra(Intent.EXTRA_TITLE,"focusramp-android.json");startActivityForResult(i,1);});
        button(data,"Delete local data",false,v->new AlertDialog.Builder(this).setTitle("Delete this device's data?").setMessage("Removes your plan, consent and counts. App pauses stop. Android service access can also be disabled in Settings.").setNegativeButton("Keep data",null).setPositiveButton("Delete data",(d,w)->{p.edit().clear().apply();PauseService.dismissActive();render();}).show());
    }
    boolean save() {
        try {
            LocalDate.parse(exam.getText().toString().trim()); int b=Integer.parseInt(base.getText().toString()),f=Integer.parseInt(floor.getText().toString());
            if(b<1||b>1440||f<1||f>b)throw new IllegalArgumentException();
            if(!adult.isChecked()||!consent.isChecked()){p.edit().putBoolean("consent",false).apply();PauseService.dismissActive();Toast.makeText(this,"Confirm age and accessibility use first",Toast.LENGTH_LONG).show();return false;}
            Set<String> selected=new HashSet<>();for(int n=0;n<targets.size();n++)if(targets.get(n).isChecked())selected.add(targetPackages.get(n));
            if(selected.isEmpty()){Toast.makeText(this,"Choose at least one app to pause",Toast.LENGTH_LONG).show();return false;}
            p.edit().putString("exam",exam.getText().toString().trim()).putInt("base",b).putInt("floor",f).putBoolean("ramp",ramp.isChecked()).putBoolean("adult",true).putBoolean("consent",true).putBoolean("island",islandToggle.isChecked()).putStringSet("targets",selected).apply();
            Toast.makeText(this,"Plan saved",Toast.LENGTH_SHORT).show();return true;
        }catch(Exception e){Toast.makeText(this,"Check the exam date and minute values",Toast.LENGTH_LONG).show();return false;}
    }
    @Override protected void onActivityResult(int request,int result,Intent data) {
        super.onActivityResult(request,result,data);
        if(request==1&&result==RESULT_OK&&data!=null&&data.getData()!=null){
            try(java.io.OutputStream out=getContentResolver().openOutputStream(data.getData())){
                JSONObject json=new JSONObject();for(Map.Entry<String,?> entry:p.getAll().entrySet())json.put(entry.getKey(),JSONObject.wrap(entry.getValue()));
                out.write(json.toString(2).getBytes(StandardCharsets.UTF_8));Toast.makeText(this,"Export saved",Toast.LENGTH_SHORT).show();
            }catch(Exception e){Toast.makeText(this,"Could not export. Choose another location.",Toast.LENGTH_LONG).show();}
        }
    }
}
