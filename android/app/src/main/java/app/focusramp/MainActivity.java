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
    static final int INK=0xff20392e, MUTED=0xff52675b, GREEN=0xff236b46, BG=0xfff5f7f3, PALE=0xffe6f0e8, LINE=0xffd5e1d8;
    SharedPreferences p;
    LinearLayout root;
    EditText exam, base, floor;
    CheckBox adult, consent, ramp;
    final List<CheckBox> targets=new ArrayList<>();
    final List<String> targetPackages=new ArrayList<>();
    boolean setup=false;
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
        LinearLayout box=column(); box.setPadding(dp(20),dp(20),dp(20),dp(20)); box.setBackground(shape(Color.WHITE,18,LINE));
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2); lp.bottomMargin=dp(16); root.addView(box,lp); return box;
    }
    Button button(LinearLayout box,String s,boolean primary,View.OnClickListener click) {
        Button b=new Button(this); b.setText(s); b.setTextSize(16); b.setAllCaps(false); b.setTypeface(Typeface.DEFAULT,Typeface.BOLD);
        b.setTextColor(primary?Color.WHITE:GREEN); b.setBackground(shape(primary?GREEN:PALE,12,primary?0:LINE));
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,dp(52)); lp.topMargin=dp(10); box.addView(b,lp);
        b.setOnClickListener(click); return b;
    }
    void render() {
        getWindow().setStatusBarColor(BG); getWindow().setNavigationBarColor(Color.BLACK);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
        ScrollView scroll=new ScrollView(this); scroll.setFillViewport(true); scroll.setClipToPadding(false);
        android.widget.FrameLayout frame=new android.widget.FrameLayout(this); frame.setBackgroundColor(BG);
        root=column(); root.setPadding(dp(20),dp(20),dp(20),dp(36)); root.setBackgroundColor(BG);
        int width=Math.min(getResources().getDisplayMetrics().widthPixels,dp(600));
        android.widget.FrameLayout.LayoutParams frameParams=new android.widget.FrameLayout.LayoutParams(width,-2,Gravity.TOP|Gravity.CENTER_HORIZONTAL);
        frame.addView(root,frameParams); scroll.addView(frame); setContentView(scroll);
        scroll.setOnApplyWindowInsetsListener((v,i)->{ v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom()); return i; });
        text(root,"FocusRamp",30,INK,true); gap(root,4); text(root,"A moment to choose what matters.",15,MUTED,false); gap(root,22);
        LinearLayout tabs=new LinearLayout(this); root.addView(tabs,new LinearLayout.LayoutParams(-1,dp(48)));
        tab(tabs,"Today",!setup,()->{setup=false;render();}); tab(tabs,"Set up",setup,()->{setup=true;render();});
        gap(root,22); if(setup)renderSetup(); else renderToday();
    }
    void tab(LinearLayout box,String s,boolean active,Runnable click) {
        TextView t=new TextView(this); t.setText(s); t.setGravity(17); t.setTextSize(16); t.setTypeface(Typeface.DEFAULT,Typeface.BOLD);
        t.setTextColor(active?Color.WHITE:MUTED); t.setBackground(shape(active?GREEN:PALE,12,0));
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,-1,1); lp.rightMargin=dp(8); box.addView(t,lp); t.setOnClickListener(v->click.run());
    }
    boolean enabled() {
        String s=Settings.Secure.getString(getContentResolver(),Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        return s!=null&&s.contains(getPackageName()+"/"+PauseService.class.getName());
    }
    void renderToday() {
        boolean configured=p.getBoolean("consent",false)&&p.getBoolean("adult",false)&&!p.getStringSet("targets",new HashSet<>()).isEmpty();
        boolean off=LocalDate.now().toString().equals(p.getString("skipDay",""));
        LinearLayout hero=card(); hero.setBackground(shape(PALE,18,0));
        text(hero,off?"Pauses off for today":configured&&enabled()?"Pauses are on":"Finish setting up",24,INK,true); gap(hero,8);
        text(hero,off?"Your selected apps open normally until tomorrow.":configured&&enabled()?"Your selected apps will show a pause when you open them.":"Choose an app and enable accessibility to start seeing pauses.",16,MUTED,false);
        if(!configured||!enabled())button(hero,"Go to setup",true,v->{setup=true;render();});
        else if(off)button(hero,"Resume pauses",true,v->{p.edit().remove("skipDay").apply();render();});
        else button(hero,"Turn off for today",false,v->{p.edit().putString("skipDay",LocalDate.now().toString()).apply();PauseService.dismissActive();render();});
        LinearLayout choices=card(); text(choices,"Today's choices",20,INK,true); gap(choices,10);
        String day="metric."+LocalDate.now()+".";
        int shown=p.getInt(day+"attempted",0), continued=p.getInt(day+"continued",0), left=p.getInt(day+"abandoned",0);
        text(choices,shown+" pauses shown",18,INK,true); gap(choices,6);
        text(choices,continued+" continued  |  "+left+" left the app",16,MUTED,false);
        if(shown==0){gap(choices,10);text(choices,"Open a selected app to try your first pause.",14,MUTED,false);}
        LinearLayout guide=card(); text(guide,"Your daily guide",20,INK,true); gap(guide,10);
        text(guide,(p.getLong("used."+LocalDate.now(),0L)/60000)+" of "+Plan.budget(p)+" min",28,GREEN,true);
        text(guide,"Selected-app time recorded today. Reaching your guide shows another pause; you can still continue.",14,MUTED,false);
        text(root,"Time is estimated from app-window changes. Pause counts show choices, not scrolls or attention.",14,MUTED,false);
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
        LinearLayout apps=card(); text(apps,"Apps to pause",20,INK,true); gap(apps,4);
        text(apps,"Found on this phone. Choose where you want a short pause.",14,MUTED,false); gap(apps,10);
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
        gap(apps,8); text(apps,"Instagram messages are included. Leave it off if you need messages without a pause.",14,MUTED,false);
        LinearLayout plan=card(); text(plan,"Exam plan",20,INK,true); gap(plan,16);
        exam=field(plan,"Exam date (YYYY-MM-DD)",p.getString("exam",LocalDate.now().plusDays(14).toString()),1);
        base=field(plan,"Usual daily guide (minutes)",""+p.getInt("base",60),2);
        floor=field(plan,"Exam-day guide (minutes)",""+p.getInt("floor",20),2);
        ramp=check(plan,"Gradually reduce the guide over 14 days",p.getBoolean("ramp",true));
        LinearLayout access=card(); text(access,"Make pauses work",20,INK,true); gap(access,8);
        text(access,"FocusRamp notices when a selected app opens and shows a pause. It reads the app name only, never messages or screen content. Your plan and choice counts stay on this device.",15,MUTED,false);
        gap(access,10); adult=check(access,"I am 18 or older",p.getBoolean("adult",false));
        consent=check(access,"I agree to this accessibility use",p.getBoolean("consent",false));
        button(access,"Save and enable pauses",true,v->{if(save())startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS));});
        button(access,"Save plan",false,v->{if(save()){setup=false;render();}});
        gap(access,12); text(access,enabled()?"Accessibility access is on":"Accessibility access is off",14,MUTED,false);
        LinearLayout data=card(); text(data,"Your data",20,INK,true); gap(data,8);
        text(data,"No account, server or sync. The web dashboard and extension keep separate data.",14,MUTED,false);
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
            p.edit().putString("exam",exam.getText().toString().trim()).putInt("base",b).putInt("floor",f).putBoolean("ramp",ramp.isChecked()).putBoolean("adult",true).putBoolean("consent",true).putStringSet("targets",selected).apply();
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
