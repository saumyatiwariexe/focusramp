package app.focusramp;

import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.provider.Settings;
import android.net.Uri;
import android.view.*;
import android.widget.*;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

public class MainActivity extends Activity {
    static final int INK=0xff202723, MUTED=0xff65716a, GREEN=0xff21733d, BG=0xfff5f7f5, PALE=0xffe8f3eb, LINE=0xffe3e9e4, DARK=0xff172a21;
    SharedPreferences p;
    LinearLayout root;
    EditText exam, base, floor;
    CheckBox adult, consent, ramp, islandToggle, touchToggle, grayscaleToggle;
    final List<CheckBox> targets=new ArrayList<>();
    final List<String> targetPackages=new ArrayList<>();
    int page=0;
    @Override public void onCreate(Bundle b) { super.onCreate(b); p=Plan.prefs(this); handleAuthIntent(getIntent()); }
    @Override protected void onNewIntent(Intent intent) { super.onNewIntent(intent); setIntent(intent); handleAuthIntent(intent); }
    void handleAuthIntent(Intent intent) {
        Uri link=intent==null?null:intent.getData();
        if(link==null || !OAuthFlow.isCallback(link.toString()))return;
        setIntent(new Intent(this,MainActivity.class)); // Never process a one-time code twice on resume.
        cloudTask(()->CloudSync.completeGoogle(getApplicationContext(),link.toString()),true);
    }
    @Override protected void onResume() { super.onResume(); GrayscaleMode.restore(this); PauseService.dismissActive(); CloudSync.removeLegacyVault(this); p=Plan.prefs(this); render(); }
    @Override protected void onPause() { PauseService.ownerHidden(); super.onPause(); }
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
    ImageView icon(int res,int size) { ImageView image=new ImageView(this); image.setImageResource(res); image.setScaleType(ImageView.ScaleType.CENTER_INSIDE); image.setLayoutParams(new LinearLayout.LayoutParams(dp(size),dp(size))); return image; }
    ImageView appIcon(String packageName,int size) {
        ImageView image=new ImageView(this); image.setScaleType(ImageView.ScaleType.FIT_CENTER);
        try { image.setImageDrawable(getPackageManager().getApplicationIcon(packageName)); }
        catch(PackageManager.NameNotFoundException ignored) { image.setImageResource(R.drawable.ic_activity); }
        image.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        image.setLayoutParams(new LinearLayout.LayoutParams(dp(size),dp(size))); return image;
    }
    String appLabel(int index) { return Plan.LABELS[index].replace(" (including messages)",""); }
    LinearLayout card() {
        LinearLayout box=column(); box.setPadding(dp(20),dp(20),dp(20),dp(20)); box.setBackground(shape(Color.WHITE,18,LINE));
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2); lp.bottomMargin=dp(16); root.addView(box,lp); return box;
    }
    Button button(LinearLayout box,String s,boolean primary,View.OnClickListener click) {
        Button b=new Button(this); b.setText(s); b.setTextSize(16); b.setAllCaps(false); b.setTypeface(Typeface.DEFAULT,Typeface.BOLD);
        b.setTextColor(primary?Color.WHITE:INK); b.setBackground(shape(primary?GREEN:0xfff3f4f5,8,primary?0:LINE));
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,dp(52)); lp.topMargin=dp(10); box.addView(b,lp);
        b.setOnClickListener(click); return b;
    }
    void render() {
        p=Plan.prefs(this);
        getWindow().setStatusBarColor(BG); getWindow().setNavigationBarColor(BG);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        LinearLayout screen=column(); screen.setBackgroundColor(BG); setContentView(screen);
        ScrollView scroll=new ScrollView(this); scroll.setFillViewport(true); scroll.setClipToPadding(false);
        android.widget.FrameLayout frame=new android.widget.FrameLayout(this); frame.setBackgroundColor(BG);
        root=column(); root.setPadding(dp(18),0,dp(18),dp(28)); root.setBackgroundColor(BG);
        int width=Math.min(getResources().getDisplayMetrics().widthPixels,dp(600));
        android.widget.FrameLayout.LayoutParams frameParams=new android.widget.FrameLayout.LayoutParams(width,-2,Gravity.TOP|Gravity.CENTER_HORIZONTAL);
        frame.addView(root,frameParams); scroll.addView(frame); screen.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        scroll.post(() -> scroll.scrollTo(0,0));
        screen.setOnApplyWindowInsetsListener((v,i)->{ v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom()); return i; });
        LinearLayout header=column(); header.setPadding(0,dp(16),0,dp(20));
        LinearLayout brand=new LinearLayout(this); brand.setGravity(Gravity.CENTER_VERTICAL); header.addView(brand);
        ImageView mark=icon(R.drawable.ic_brand,22); mark.setPadding(dp(4),dp(4),dp(4),dp(4)); mark.setBackground(shape(GREEN,10,0));
        brand.addView(mark,new LinearLayout.LayoutParams(dp(36),dp(36)));
        TextView brandName=text(brand,"FocusRamp",17,INK,true); LinearLayout.LayoutParams brandLp=new LinearLayout.LayoutParams(0,-2,1);brandLp.leftMargin=dp(10);brandName.setLayoutParams(brandLp);
        text(brand,LocalDate.now().format(DateTimeFormatter.ofPattern("d MMM")),13,MUTED,false);
        gap(header,12);
        text(header,!CloudSync.signedIn(this)?"Your account":page==0?"Today":page==1?"Activity":"Your plan",30,INK,true);
        root.addView(header,new LinearLayout.LayoutParams(-1,-2));
        if(!CloudSync.signedIn(this)) { renderAccount(); return; }
        if(page==0)renderToday(); else if(page==1)renderActivity(); else renderSetup();
        LinearLayout nav=new LinearLayout(this); nav.setBackgroundColor(Color.WHITE); nav.setPadding(dp(10),dp(5),dp(10),dp(4));
        screen.addView(nav,new LinearLayout.LayoutParams(-1,dp(70)));
        tab(nav,"Today",R.drawable.ic_home,page==0,()->{page=0;render();});
        tab(nav,"Activity",R.drawable.ic_activity,page==1,()->{page=1;render();});
        tab(nav,"Plan",R.drawable.ic_plan,page==2,()->{page=2;render();});
    }
    void renderAccount() {
        LinearLayout box=card();text(box,"Sign in to begin",22,INK,true);gap(box,7);
        text(box,"Your plan and counts stay on this phone. After your first sign-in, FocusRamp continues working offline and syncs only when you ask.",14,MUTED,false);
        if(!CloudSync.configured()) {
            gap(box,12);text(box,"Account sign-in is not configured in this build yet. Update the app when account access is available.",14,MUTED,false);
            return;
        }
        if(CloudSync.googleEnabled())button(box,"Continue with Google",true,v->{try{
            String url=CloudSync.beginGoogle(this);
            Intent browser=new Intent(Intent.ACTION_VIEW,Uri.parse(url));browser.addCategory(Intent.CATEGORY_BROWSABLE);
            startActivity(browser);
        }catch(Exception error){Toast.makeText(this,"Google sign-in could not start: "+error.getMessage(),Toast.LENGTH_LONG).show();}});
        else text(box,"Google sign-in is being configured for this Android build.",13,MUTED,false);
        gap(box,12);
        text(box,"Already have an email account?",14,INK,true);
        EditText address=field(box,"Email","",android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        EditText password=field(box,"Password","",android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD);
        button(box,"Sign in with email",false,v->{String e=address.getText().toString(),secret=password.getText().toString();password.setText("");cloudTask(()->CloudSync.signIn(getApplicationContext(),e,secret),true);});
        if(CloudSync.emailDeliveryEnabled()) {
            button(box,"Create email account",false,v->{String e=address.getText().toString(),secret=password.getText().toString();password.setText("");cloudTask(()->CloudSync.signUp(getApplicationContext(),e,secret),true);});
            button(box,"Forgot password?",false,v->{String e=address.getText().toString();cloudTask(()->CloudSync.recover(e),false);});
            gap(box,8);text(box,"Check your email for confirmation or password reset links.",13,MUTED,false);
        }
    }
    void tab(LinearLayout box,String s,int iconRes,boolean active,Runnable click) {
        LinearLayout tab=column();tab.setGravity(Gravity.CENTER);tab.setContentDescription(s+" tab"+(active?", selected":""));
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,-1,1);box.addView(tab,lp);
        ImageView image=icon(iconRes,22); image.setColorFilter(active?GREEN:MUTED);
        LinearLayout pill=column();pill.setGravity(Gravity.CENTER);pill.setBackground(shape(active?PALE:Color.WHITE,14,0));pill.addView(image);
        tab.addView(pill,new LinearLayout.LayoutParams(dp(56),dp(34)));
        TextView label=text(tab,s,12,active?GREEN:MUTED,active);label.setGravity(Gravity.CENTER);label.setPadding(0,dp(3),0,0);
        tab.setOnClickListener(v->click.run());
    }
    boolean enabled() {
        String s=Settings.Secure.getString(getContentResolver(),Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        return s!=null&&s.contains(getPackageName()+"/"+PauseService.class.getName());
    }
    void openUsageAccess() {
        try { startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)); }
        catch(ActivityNotFoundException error) { Toast.makeText(this,"Open Android Settings → Special app access → Usage access",Toast.LENGTH_LONG).show(); }
    }
    void renderToday() {
        boolean configured=p.getBoolean("consent",false)&&p.getBoolean("adult",false)&&!p.getStringSet("targets",new HashSet<>()).isEmpty();
        boolean off=LocalDate.now().toString().equals(p.getString("skipDay",""));
        boolean active=configured&&enabled()&&!off;
        LinearLayout status=new LinearLayout(this);status.setGravity(Gravity.CENTER_VERTICAL);
        status.setPadding(dp(14),dp(7),dp(12),dp(7));status.setBackground(shape(active?PALE:Color.WHITE,14,LINE));
        LinearLayout.LayoutParams statusLp=new LinearLayout.LayoutParams(-1,dp(50));statusLp.bottomMargin=dp(16);root.addView(status,statusLp);
        View dot=new View(this);dot.setBackground(shape(active?GREEN:0xffa8b4ac,8,0));status.addView(dot,new LinearLayout.LayoutParams(dp(9),dp(9)));
        TextView statusName=text(status,off?"Pauses off today":active?"Pauses active":"Finish setup",14,INK,true);
        LinearLayout.LayoutParams nameLp=new LinearLayout.LayoutParams(0,-2,1);nameLp.leftMargin=dp(10);statusName.setLayoutParams(nameLp);
        TextView manage=text(status,off?"Resume":active?"Turn off":"Set up",13,GREEN,true);
        manage.setPadding(dp(10),0,dp(3),0);manage.setMinHeight(dp(48));manage.setGravity(Gravity.CENTER_VERTICAL);
        manage.setOnClickListener(v->{
            if(off)p.edit().remove("skipDay").apply();
            else if(!configured||!enabled())page=2;
            else {p.edit().putString("skipDay",LocalDate.now().toString()).apply();PauseService.dismissActive();}
            render();
        });
        LinearLayout time=column();time.setPadding(dp(22),dp(21),dp(22),dp(21));time.setBackground(shape(DARK,22,0));
        LinearLayout.LayoutParams timeLp=new LinearLayout.LayoutParams(-1,-2);timeLp.bottomMargin=dp(16);root.addView(time,timeLp);
        long minutes=p.getLong("used."+LocalDate.now(),0L)/60000;
        int guide=Plan.budget(p);
        text(time,"FocusRamp tracked time",15,0xffd5e5d8,false);gap(time,8);
        LinearLayout heroValue=new LinearLayout(this);heroValue.setGravity(Gravity.BOTTOM);time.addView(heroValue);
        text(heroValue,minutes+"",42,Color.WHITE,true);
        TextView unit=text(heroValue," min  /  "+guide+" min guide",15,0xffd5e5d8,false);unit.setPadding(dp(5),0,0,dp(7));
        gap(time,13);time.addView(new DashboardCharts.BudgetRail(this,p),new LinearLayout.LayoutParams(-1,dp(28)));
        gap(time,9);
        text(time,minutes>=guide?"Past guide · pauses are now 20 seconds":Math.max(0,guide-minutes)+" min until longer pauses",13,0xffd5e5d8,false);
        LinearLayout metrics=new LinearLayout(this);metrics.setPadding(0,dp(4),0,dp(4));
        LinearLayout.LayoutParams metricsLp=new LinearLayout.LayoutParams(-1,-2);metricsLp.bottomMargin=dp(16);root.addView(metrics,metricsLp);
        String day="metric."+LocalDate.now()+".";
        int shown=p.getInt(day+"attempted",0), continued=p.getInt(day+"continued",0), left=p.getInt(day+"abandoned",0);
        metric(metrics,R.drawable.ic_scroll,String.valueOf(p.getInt("scroll."+LocalDate.now(),0)),"Scrolls");
        metric(metrics,R.drawable.ic_pause,String.valueOf(shown),"Pauses");
        metric(metrics,R.drawable.ic_exit,String.valueOf(left),"Left app");
        Map<String,Long> phoneTime=PhoneUsage.today(this);
        LinearLayout apps=card();
        LinearLayout appsHead=new LinearLayout(this);appsHead.setGravity(Gravity.CENTER_VERTICAL);apps.addView(appsHead);
        TextView appsTitle=text(appsHead,"Android screen time",19,INK,true);appsTitle.setLayoutParams(new LinearLayout.LayoutParams(0,-2,1));
        TextView edit=text(appsHead,"Edit",13,GREEN,true);edit.setPadding(dp(10),dp(12),0,dp(12));edit.setMinHeight(dp(48));edit.setOnClickListener(v->{page=2;render();});
        Set<String> selected=p.getStringSet("targets",new HashSet<>());int visible=0;
        long totalPhone=0,maxPhone=1;
        if(phoneTime!=null)for(String name:selected){long value=phoneTime.getOrDefault(name,0L);totalPhone+=value;maxPhone=Math.max(maxPhone,value);}
        text(apps,phoneTime==null?"See your app time from Android":(totalPhone/60000)+" min in selected apps today",14,MUTED,false);
        if(phoneTime==null)button(apps,"Enable screen time",false,v->openUsageAccess());
        gap(apps,14);
        for(int n=0;n<Plan.PACKAGES.length;n++)if(selected.contains(Plan.PACKAGES[n])){
            if(visible++>0) {gap(apps,10);View line=new View(this);line.setBackgroundColor(LINE);apps.addView(line,new LinearLayout.LayoutParams(-1,dp(1)));gap(apps,10);}
            appRow(apps,n,phoneTime,maxPhone);
        }
        if(visible==0){gap(apps,10);text(apps,"Choose apps in Plan",14,MUTED,false);}
        LinearLayout trend=card(); text(trend,"Last 7 days",19,INK,true); gap(trend,6);
        trend.addView(new DashboardCharts.Week(this,p,false),new LinearLayout.LayoutParams(-1,dp(174)));
        gap(trend,4); text(trend,"Selected-app minutes",13,MUTED,false);
    }
    void metric(LinearLayout row,int iconRes,String value,String caption) {
        LinearLayout item=column();item.setPadding(dp(13),dp(12),dp(8),dp(11));item.setBackground(shape(Color.WHITE,14,LINE));
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,dp(112),1);lp.rightMargin=dp(7);row.addView(item,lp);
        item.addView(icon(iconRes,21));gap(item,4);
        text(item,value,22,INK,true);text(item,caption,12,MUTED,false);
    }
    void appRow(LinearLayout parent,int index,Map<String,Long> phoneTime,long maxPhone) {
        LinearLayout row=new LinearLayout(this);row.setGravity(Gravity.CENTER_VERTICAL);parent.addView(row,new LinearLayout.LayoutParams(-1,dp(44)));
        row.addView(appIcon(Plan.PACKAGES[index],34));
        TextView label=text(row,appLabel(index),15,INK,true);LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,-2,1);lp.leftMargin=dp(12);label.setLayoutParams(lp);
        String packageName=Plan.PACKAGES[index];
        text(row,phoneTime==null?"—":(phoneTime.getOrDefault(packageName,0L)/60000)+" min",14,INK,true);
        if(phoneTime!=null){
            float portion=(float)phoneTime.getOrDefault(packageName,0L)/Math.max(1,maxPhone);
            parent.addView(new DashboardCharts.AppBar(this,portion),new LinearLayout.LayoutParams(-1,dp(11)));
        }
        int count=p.getInt("scroll."+LocalDate.now()+"."+packageName,0);
        text(parent,count+" detected scrolls",12,MUTED,false);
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
            row.addView(appIcon(Plan.PACKAGES[n],34));
            TextView label=text(row,appLabel(n),15,INK,false);
            LinearLayout.LayoutParams labelLp=new LinearLayout.LayoutParams(0,-2,1);labelLp.leftMargin=dp(12);label.setLayoutParams(labelLp);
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
                LinearLayout row=new LinearLayout(this);row.setGravity(Gravity.CENTER_VERTICAL);apps.addView(row,new LinearLayout.LayoutParams(-1,dp(58)));
                row.addView(appIcon(name,34));
                targetPackages.add(name);CheckBox selectedBox=check(row,appLabel(n),firstSetup||selected.contains(name));
                LinearLayout.LayoutParams boxLp=new LinearLayout.LayoutParams(0,-2,1);boxLp.leftMargin=dp(8);selectedBox.setLayoutParams(boxLp);targets.add(selectedBox);
            } catch(PackageManager.NameNotFoundException ignored) {}
        }
        if(targets.isEmpty())text(apps,"No supported apps found. Install one of the supported apps, then reopen setup.",14,MUTED,false);
        gap(apps,8); text(apps,"Instagram includes messages.",13,MUTED,false);
        LinearLayout plan=card(); text(plan,"Daily allowance",19,INK,true); gap(plan,16);
        exam=field(plan,"Exam date (YYYY-MM-DD)",p.getString("exam",LocalDate.now().plusDays(14).toString()),1);
        base=field(plan,"Usual selected-app allowance (minutes)",""+p.getInt("base",60),2);
        floor=field(plan,"Exam-day allowance (minutes)",""+p.getInt("floor",20),2);
        ramp=check(plan,"Gradually reduce the allowance over 14 days",p.getBoolean("ramp",true));
        LinearLayout access=card(); text(access,"Pause controls",19,INK,true); gap(access,8);
        text(access,"FocusRamp checks the active app name and scroll events. It never reads messages or screen text. Counts stay on this phone.",14,MUTED,false);
        gap(access,6); text(access,"Opening a selected app starts a voluntary pause. Continue for 1 or 15 minutes. When that time ends, the pause returns. Reaching your daily allowance starts optional effects without another popup.",13,MUTED,false);
        gap(access,10); adult=check(access,"I am 18 or older",p.getBoolean("adult",false));
        consent=check(access,"I agree to this accessibility use",p.getBoolean("consent",false));
        islandToggle=check(access,"Show a floating scroll counter",p.getBoolean("island",true));
        touchToggle=check(access,"Delay taps and swipes in selected apps",p.getBoolean("touchFriction",false));
        text(access,"After today's allowance, each tap or swipe gets a slightly different 250-400 ms delay. It rises to 450-600 ms after 2 more minutes and 650-800 ms after 5. The floating Effects off button disables touch and gray effects. Single-finger gestures only.",13,MUTED,false);
        if(enabled()) button(access,"Save changes",true,v->{if(save()){page=0;render();}});
        else button(access,"Save and enable pauses",true,v->{if(save())startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS));});
        if(LocalDate.now().toString().equals(p.getString("skipDay","")))
            button(access,"Resume pauses today",false,v->{p.edit().remove("skipDay").apply();render();});
        gap(access,12); text(access,enabled()?"Accessibility access is on":"Accessibility access is off",14,MUTED,false);
        LinearLayout usage=card();text(usage,"Phone usage",19,INK,true);gap(usage,7);
        text(usage,"Optional Android Usage Access shows app foreground time on this phone. FocusRamp does not read Digital Wellbeing's private records or upload usage.",14,MUTED,false);
        button(usage,PhoneUsage.hasAccess(this)?"Manage usage access":"Allow usage access",false,v->openUsageAccess());
        text(usage,PhoneUsage.hasAccess(this)?"Usage access is on":"Usage access is off",13,MUTED,false);
        LinearLayout color=card(); text(color,"Grayscale",19,INK,true); gap(color,7);
        grayscaleToggle=check(color,"Gradually gray selected apps",p.getBoolean("grayscale",false));
        text(color,GrayscaleMode.available(this)
                ? "After today's allowance, a neutral gray wash grows immediately, then after 2 and 5 more minutes. At 5 minutes, experimental ADB access can also turn on full system grayscale if no other color correction is active. Your original color setting returns when you leave selected apps."
                : "After today's allowance, a neutral gray wash grows immediately, then after 2 and 5 more minutes. This is not true grayscale. Full system grayscale needs a one-time ADB development grant; ordinary installs cannot get that permission.",14,MUTED,false);
        button(color,"Restore original colors",false,v->{GrayscaleMode.restore(this);render();});
        button(color,"Open color settings",false,v->startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)));
        if(enabled()) button(color,"Save effect settings",true,v->{if(save()){page=0;render();}});
        LinearLayout data=card(); text(data,"Your data",19,INK,true); gap(data,8);
        text(data,"Stored on this phone. Optional cloud sync is below.",14,MUTED,false);
        button(data,"Export local data",false,v->{Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);i.setType("application/json");i.putExtra(Intent.EXTRA_TITLE,"focusramp-android.json");startActivityForResult(i,1);});
        button(data,"Delete local data",false,v->new AlertDialog.Builder(this).setTitle("Delete this device's data?").setMessage("Removes your plan, consent and counts. App pauses stop. Android service access can also be disabled in Settings.").setNegativeButton("Keep data",null).setPositiveButton("Delete data",(d,w)->{p.edit().clear().apply();PauseService.dismissActive();render();}).show());
        renderCloud();
    }
    void renderCloud() {
        LinearLayout cloud=card();text(cloud,"Cloud sync",19,INK,true);gap(cloud,8);
        text(cloud,"Optional. Each person has a private account. Sync uploads your plan and recent daily totals only when you press Sync now. Local features work offline.",14,MUTED,false);
        gap(cloud,8);text(cloud,"Signed in as "+CloudSync.email(CloudSync.authPrefs(this)),14,INK,true);
        button(cloud,"Sync now",true,v->cloudTask(()->CloudSync.sync(getApplicationContext()),false));
        button(cloud,"Use cloud exam guide",false,v->cloudTask(()->CloudSync.useCloudPlan(getApplicationContext()),true));
        button(cloud,"Sign out on this phone",false,v->{PauseService.dismissActive();GrayscaleMode.restore(this);cloudTask(()->CloudSync.signOut(getApplicationContext()),true);});
        button(cloud,"Delete my uploaded records",false,v->new AlertDialog.Builder(this)
                .setTitle("Delete your uploaded records?")
                .setMessage("This removes your FocusRamp cloud records across devices. Your account and this phone's local history remain.")
                .setNegativeButton("Keep records",null)
                .setPositiveButton("Delete records",(dialog,which)->cloudTask(()->CloudSync.deleteCloud(getApplicationContext()),false)).show());
        if(Plan.legacyAvailable(this)) {
            LinearLayout previous=card();text(previous,"Previous phone data",19,INK,true);gap(previous,8);
            text(previous,"An older FocusRamp version left local plan and count data on this phone. Choose whether to copy it into this account. This can be done once, and the original data stays on the phone.",14,MUTED,false);
            button(previous,"Import previous phone data",false,v->new AlertDialog.Builder(this)
                    .setTitle("Import previous phone data?")
                    .setMessage("Copies the older local plan and counts into this account. Existing values with the same names will be replaced.")
                    .setNegativeButton("Not now",null)
                    .setPositiveButton("Import",(dialog,which)->{try{Plan.importLegacy(this);p=Plan.prefs(this);render();Toast.makeText(this,"Previous phone data imported",Toast.LENGTH_LONG).show();}catch(Exception error){Toast.makeText(this,error.getMessage(),Toast.LENGTH_LONG).show();}}).show());
        }
    }
    interface CloudAction { String run() throws Exception; }
    void cloudTask(CloudAction action,boolean rerender) {Toast.makeText(this,"Connecting to your account…",Toast.LENGTH_SHORT).show();new Thread(()->{try{String message=action.run();runOnUiThread(()->{Toast.makeText(this,message,Toast.LENGTH_LONG).show();if(rerender)render();});}catch(Exception error){runOnUiThread(()->{if(!CloudSync.signedIn(this)){PauseService.dismissActive();GrayscaleMode.restore(this);render();}Toast.makeText(this,"Cloud action did not complete: "+error.getMessage(),Toast.LENGTH_LONG).show();});}},"FocusRamp cloud sync").start();}
    boolean save() {
        try {
            LocalDate.parse(exam.getText().toString().trim()); int b=Integer.parseInt(base.getText().toString()),f=Integer.parseInt(floor.getText().toString());
            if(b<1||b>1440||f<1||f>b)throw new IllegalArgumentException();
            if(!adult.isChecked()||!consent.isChecked()){p.edit().putBoolean("consent",false).apply();PauseService.dismissActive();Toast.makeText(this,"Confirm age and accessibility use first",Toast.LENGTH_LONG).show();return false;}
            Set<String> selected=new HashSet<>();for(int n=0;n<targets.size();n++)if(targets.get(n).isChecked())selected.add(targetPackages.get(n));
            if(selected.isEmpty()){Toast.makeText(this,"Choose at least one app to pause",Toast.LENGTH_LONG).show();return false;}
            p.edit().putString("exam",exam.getText().toString().trim()).putInt("base",b).putInt("floor",f).putBoolean("ramp",ramp.isChecked()).putBoolean("adult",true).putBoolean("consent",true).putBoolean("island",islandToggle.isChecked()).putBoolean("touchFriction",touchToggle.isChecked()).putBoolean("grayscale",grayscaleToggle.isChecked()).putStringSet("targets",selected).apply();
            Toast.makeText(this,"Plan saved",Toast.LENGTH_SHORT).show();return true;
        }catch(Exception e){Toast.makeText(this,"Check the exam date and minute values",Toast.LENGTH_LONG).show();return false;}
    }
    @Override protected void onActivityResult(int request,int result,Intent data) {
        super.onActivityResult(request,result,data);
        if(request==1&&result==RESULT_OK&&data!=null&&data.getData()!=null){
            try(java.io.OutputStream out=getContentResolver().openOutputStream(data.getData())){
                JSONObject json=new JSONObject();for(Map.Entry<String,?> entry:p.getAll().entrySet())if(!entry.getKey().startsWith("sync."))json.put(entry.getKey(),JSONObject.wrap(entry.getValue()));
                out.write(json.toString(2).getBytes(StandardCharsets.UTF_8));Toast.makeText(this,"Export saved",Toast.LENGTH_SHORT).show();
            }catch(Exception e){Toast.makeText(this,"Could not export. Choose another location.",Toast.LENGTH_LONG).show();}
        }
    }
}
