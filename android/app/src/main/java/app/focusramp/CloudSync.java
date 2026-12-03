package app.focusramp;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URLEncoder;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONObject;

/** Manual per-user Supabase sync. RLS is the authorization boundary. */
final class CloudSync {
    private static final String SUPABASE_URL = BuildConfig.SUPABASE_URL;
    private static final String PUBLISHABLE_KEY = BuildConfig.SUPABASE_PUBLISHABLE_KEY;
    private static final int MAX_RESPONSE = 500_000;
    private static final class CloudHttpException extends Exception {
        final int status;
        CloudHttpException(int status,String message){super(message);this.status=status;}
    }
    private CloudSync() {}
    static SharedPreferences authPrefs(Context context) { return context.getSharedPreferences("focusramp_auth",Context.MODE_PRIVATE); }
    static String accountId(Context context) {
        SharedPreferences p=authPrefs(context);
        return signedIn(p)?p.getString("sync.user",""):"";
    }
    static boolean signedIn(Context context) { return signedIn(authPrefs(context)); }

    static boolean configured() {
        return SUPABASE_URL.matches("https://[a-z0-9-]+\\.supabase\\.co")
                && PUBLISHABLE_KEY.matches("sb_publishable_[A-Za-z0-9_-]{10,}");
    }
    static boolean emailDeliveryEnabled() { return configured() && BuildConfig.SUPABASE_EMAIL_DELIVERY_ENABLED; }
    static boolean googleEnabled() { return configured() && BuildConfig.SUPABASE_GOOGLE_OAUTH_ENABLED; }
    static void removeLegacyVault(Context context) {
        SharedPreferences p=context.getSharedPreferences("focusramp",Context.MODE_PRIVATE);
        if(p.contains("sync.url")||p.contains("sync.key"))p.edit().remove("sync.url").remove("sync.key").apply();
    }
    static String email(SharedPreferences p) { return p.getString("sync.email", ""); }
    static boolean signedIn(SharedPreferences p) { return !p.getString("sync.refresh", "").isEmpty()
            && AccountScope.valid(p.getString("sync.user", "")); }
    private static void requireConfig() {
        if (!configured()) throw new IllegalStateException("Cloud sync is not configured in this build yet.");
    }
    private static String read(InputStream input) throws Exception {
        if(input==null) return "";
        ByteArrayOutputStream buffer=new ByteArrayOutputStream();
        byte[] chunk=new byte[4096]; int n;
        while((n=input.read(chunk))!=-1) {
            buffer.write(chunk,0,n);
            if(buffer.size()>MAX_RESPONSE) throw new IllegalStateException("Cloud response is too large.");
        }
        return new String(buffer.toByteArray(),StandardCharsets.UTF_8);
    }
    private static String request(String method,String path,JSONObject body,String token,String prefer) throws Exception {
        requireConfig();
        HttpURLConnection c=(HttpURLConnection)new URL(SUPABASE_URL+path).openConnection();
        c.setRequestMethod(method);c.setConnectTimeout(7000);c.setReadTimeout(10000);
        c.setRequestProperty("apikey",PUBLISHABLE_KEY);
        c.setRequestProperty("Accept","application/json");
        if(token!=null && !token.isEmpty())c.setRequestProperty("Authorization","Bearer "+token);
        if(prefer!=null)c.setRequestProperty("Prefer",prefer);
        try {
            if(body!=null) {
                byte[] bytes=body.toString().getBytes(StandardCharsets.UTF_8);
                if(bytes.length>32_000)throw new IllegalArgumentException("Cloud snapshot is too large.");
                c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");
                try(OutputStream out=c.getOutputStream()){out.write(bytes);}
            }
            int status=c.getResponseCode();
            String response;
            try(InputStream input=status<400?c.getInputStream():c.getErrorStream()){response=read(input);}
            if(status>=400) {
                String message="Cloud request failed (HTTP "+status+").";
                try { JSONObject error=new JSONObject(response);message=error.optString("msg",error.optString("message",error.optString("error_description",message))); }
                catch(Exception ignored){}
                if(status==409)message="Cloud record changed on another device. Sync again.";
                throw new CloudHttpException(status,message);
            }
            return response;
        } finally {c.disconnect();}
    }
    private static JSONObject auth(String path,JSONObject body) throws Exception {
        return new JSONObject(request("POST","/auth/v1/"+path,body,null,null));
    }
    private static JSONObject credentials(String email,String password) throws Exception {
        String normalized=email.trim();
        if(normalized.length()>254 || !normalized.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+"))
            throw new IllegalArgumentException("Enter a valid email address.");
        if(password.length()<6)throw new IllegalArgumentException("Password must have at least 6 characters.");
        JSONObject result=new JSONObject();result.put("email",normalized);result.put("password",password);return result;
    }
    static String recover(String email) throws Exception {
        if(!emailDeliveryEnabled())throw new IllegalStateException("Password recovery is not available until email delivery is configured.");
        String normalized=email.trim();
        if(normalized.length()>254 || !normalized.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+"))
            throw new IllegalArgumentException("Enter your email address first.");
        JSONObject body=new JSONObject();body.put("email",normalized);
        auth("recover?redirect_to="+URLEncoder.encode("https://focusramp.vercel.app/auth/callback.html","UTF-8"),body);
        return "If that account exists, a reset link is on its way. Check your email.";
    }
    private static void storeSession(SharedPreferences p,JSONObject response,String fallbackEmail) throws Exception {
        String access=response.optString("access_token"),refresh=response.optString("refresh_token");
        JSONObject user=response.optJSONObject("user");
        String id=user==null?p.getString("sync.user",""):user.optString("id");
        if(access.isEmpty()||refresh.isEmpty()||!AccountScope.valid(id))
            throw new IllegalStateException("Sign-in did not return a complete session.");
        String address=user==null?fallbackEmail:user.optString("email",fallbackEmail);
        long expires=Math.max(60,response.optLong("expires_in",3600));
        p.edit().putString("sync.access",access).putString("sync.refresh",refresh)
                .putString("sync.user",id).putString("sync.email",address)
                .putLong("sync.expires",System.currentTimeMillis()+expires*1000L).apply();
    }
    static synchronized String signUp(Context context,String email,String password) throws Exception {
        if(!emailDeliveryEnabled())throw new IllegalStateException("Email account creation is not available yet. Use Google sign-in.");
        JSONObject result=auth("signup",credentials(email,password));
        if(result.optString("access_token").isEmpty())return "Account created. Check your email to confirm it, then sign in.";
        storeSession(authPrefs(context),result,email.trim());
        return "Signed in as "+email.trim()+".";
    }
    static synchronized String signIn(Context context,String email,String password) throws Exception {
        JSONObject result=auth("token?grant_type=password",credentials(email,password));
        storeSession(authPrefs(context),result,email.trim());
        return "Signed in as "+email.trim()+".";
    }
    static synchronized String beginGoogle(Context context) throws Exception {
        if(!googleEnabled())throw new IllegalStateException("Google sign-in is not configured in this build yet.");
        OAuthFlow flow=OAuthFlow.create(SUPABASE_URL,new SecureRandom());
        boolean saved=authPrefs(context).edit().putString("oauth.state",flow.state)
                .putString("oauth.verifier",flow.verifier)
                .putLong("oauth.started",System.currentTimeMillis()).commit();
        if(!saved)throw new IllegalStateException("Could not start secure sign-in on this phone.");
        return flow.authorizeUrl;
    }
    private static void clearPending(SharedPreferences p) {
        p.edit().remove("oauth.state").remove("oauth.verifier").remove("oauth.started").apply();
    }
    static synchronized String completeGoogle(Context context,String callback) throws Exception {
        if(!googleEnabled())throw new IllegalStateException("Google sign-in is not configured in this build yet.");
        SharedPreferences p=authPrefs(context);
        String state=p.getString("oauth.state",""),verifier=p.getString("oauth.verifier","");
        long age=System.currentTimeMillis()-p.getLong("oauth.started",0);
        String code=OAuthFlow.code(callback,state);
        if(age<0||age>OAuthFlow.MAX_AGE_MS||verifier.length()!=43||code==null){
            clearPending(p);throw new IllegalStateException("Google sign-in could not finish. Try again.");
        }
        JSONObject body=new JSONObject();body.put("auth_code",code);body.put("code_verifier",verifier);
        try {
            JSONObject result=auth("token?grant_type=pkce",body);
            storeSession(p,result,"");
            return "Signed in with Google.";
        } finally { clearPending(p); }
    }
    private static synchronized String accessToken(SharedPreferences p) throws Exception {
        if(!signedIn(p))throw new IllegalStateException("Sign in to sync this phone.");
        if(System.currentTimeMillis()<p.getLong("sync.expires",0)-60_000L && !p.getString("sync.access","").isEmpty())
            return p.getString("sync.access","");
        JSONObject body=new JSONObject();body.put("refresh_token",p.getString("sync.refresh",""));
        try {
            JSONObject refreshed=auth("token?grant_type=refresh_token",body);
            JSONObject user=refreshed.optJSONObject("user");
            if(user!=null && !p.getString("sync.user","").equalsIgnoreCase(user.optString("id"))) {
                clearSession(p);throw new IllegalStateException("Account changed. Sign in again.");
            }
            storeSession(p,refreshed,p.getString("sync.email",""));
        }
        catch(CloudHttpException error){
            if(error.status==400||error.status==401||error.status==403){clearSession(p);throw new IllegalStateException("Session expired. Sign in again.");}
            throw error;
        }
        return p.getString("sync.access","");
    }
    private static void clearSession(SharedPreferences p) {
        clearPending(p);
        p.edit().remove("sync.access").remove("sync.refresh").remove("sync.user")
                .remove("sync.email").remove("sync.expires")
                .remove("sync.url").remove("sync.key").apply();
    }
    static synchronized String signOut(Context context) {
        SharedPreferences p=authPrefs(context);
        // Remove the local session first. The remote refresh token expires even if offline logout fails.
        String token=p.getString("sync.access","");
        clearSession(p);
        if(!token.isEmpty() && configured())try{request("POST","/auth/v1/logout?scope=local",null,token,null);}catch(Exception ignored){}
        return "Signed out on this phone. Local history remains.";
    }
    private static JSONArray records(SharedPreferences p) throws Exception {
        String data=request("GET","/rest/v1/focusramp_records?user_id=eq."+p.getString("sync.user","")
                +"&select=record_key,payload,revision&order=record_key.asc",null,accessToken(p),null);
        return new JSONArray(data);
    }
    private static JSONObject find(JSONArray rows,String key) {
        for(int i=0;i<rows.length();i++){
            JSONObject row=rows.optJSONObject(i);
            if(row!=null && key.equals(row.optString("record_key")))return row;
        }
        return null;
    }
    private static String deviceId(SharedPreferences p) {
        String id=p.getString("sync.id","");
        if(!id.matches("[a-f0-9]{32}")){
            id=UUID.randomUUID().toString().replace("-","");p.edit().putString("sync.id",id).apply();
        }
        return id;
    }
    private static void putRecord(SharedPreferences p,String key,JSONObject payload,long revision) throws Exception {
        JSONObject row=new JSONObject();row.put("user_id",p.getString("sync.user",""));
        row.put("record_key",key);row.put("payload",payload);row.put("revision",revision+1);
        String path="/rest/v1/focusramp_records";
        if(revision>0)path+="?user_id=eq."+p.getString("sync.user","")+"&record_key=eq."
                +URLEncoder.encode(key,"UTF-8")+"&revision=eq."+revision;
        String result=request(revision>0?"PATCH":"POST",path,row,accessToken(p),"return=representation");
        if(new JSONArray(result).length()!=1)throw new IllegalStateException("Cloud record changed on another device. Sync again.");
    }
    private static JSONObject plan(SharedPreferences p) throws Exception {
        JSONObject result=new JSONObject();result.put("examDate",p.getString("exam",""));
        result.put("baseBudget",p.getInt("base",60));result.put("minBudget",p.getInt("floor",20));
        result.put("rampEnabled",p.getBoolean("ramp",true));
        JSONArray targets=new JSONArray();
        for(String name:p.getStringSet("targets",new HashSet<>()))for(String supported:Plan.PACKAGES)
            if(name.equals(supported))targets.put(name);
        result.put("targets",targets);return result;
    }
    private static JSONObject days(Context context,SharedPreferences p) throws Exception {
        JSONObject days=new JSONObject();LocalDate oldest=LocalDate.now().minusDays(59);
        for(Map.Entry<String,?> entry:p.getAll().entrySet()){
            String name=entry.getKey(),date="",field="";
            if(name.startsWith("metric.")&&name.length()>=18){date=name.substring(7,17);field=name.substring(18);}
            else if(name.startsWith("scroll.")&&name.length()>=17){date=name.substring(7,17);field=name.length()==17?"scrolls":name.substring(18);}
            else if(name.startsWith("used.")&&name.length()==15){date=name.substring(5);field="guidedMinutes";}
            if(date.isEmpty())continue;
            try{LocalDate parsed=LocalDate.parse(date);if(parsed.isBefore(oldest)||parsed.isAfter(LocalDate.now()))continue;}
            catch(Exception ignored){continue;}
            JSONObject day=days.optJSONObject(date);
            if(day==null){day=new JSONObject();day.put("appScrolls",new JSONObject());days.put(date,day);}
            Object raw=entry.getValue();if(!(raw instanceof Number))continue;
            long count=Math.max(0,Math.min(1000000,((Number)raw).longValue()));
            if(field.equals("guidedMinutes"))day.put(field,Math.min(1000000,Math.max(0,((Number)raw).longValue()/60000)));
            else if(field.equals("attempted")||field.equals("continued")||field.equals("abandoned")||field.equals("scrolls"))day.put(field,count);
            else if(field.startsWith("com."))for(String supported:Plan.PACKAGES)
                if(field.equals(supported))day.getJSONObject("appScrolls").put(supported,count);
        }
        String today=LocalDate.now().toString();Map<String,Long> usage=PhoneUsage.today(context);
        if(usage!=null){
            JSONObject day=days.optJSONObject(today);
            if(day==null){day=new JSONObject();day.put("appScrolls",new JSONObject());days.put(today,day);}
            long total=0;Set<String> selected=p.getStringSet("targets",new HashSet<>());
            for(String name:selected)total+=Math.max(0,usage.getOrDefault(name,0L));
            day.put("androidReportedMinutes",Math.min(1000000,total/60000));
        }
        return days;
    }
    static synchronized String sync(Context context) throws Exception {
        SharedPreferences p=Plan.prefs(context),auth=authPrefs(context);JSONArray rows=records(auth);
        if(find(rows,"plan")==null && p.getBoolean("adult",false) && p.getInt("base",60)<=240){
            JSONObject shared=new JSONObject();shared.put("examName","");shared.put("examDate",p.getString("exam",""));
            shared.put("baseBudget",p.getInt("base",60));shared.put("minBudget",p.getInt("floor",20));
            shared.put("rampEnabled",p.getBoolean("ramp",true));shared.put("adult",true);
            JSONObject value=new JSONObject();value.put("plan",shared);putRecord(auth,"plan",value,0);
        }
        String id=deviceId(p),key="source#android#"+id;
        JSONObject existing=find(rows,key),payload=new JSONObject();
        payload.put("schema",1);payload.put("deviceId",id);payload.put("updatedAt",System.currentTimeMillis());
        JSONObject data=new JSONObject(),history=days(context,p);data.put("plan",plan(p));data.put("days",history);payload.put("data",data);
        while(payload.toString().getBytes(StandardCharsets.UTF_8).length>30_000 && history.length()>1){
            String oldest=null;for(java.util.Iterator<String> it=history.keys();it.hasNext();){String day=it.next();if(oldest==null||day.compareTo(oldest)<0)oldest=day;}
            history.remove(oldest);
        }
        putRecord(auth,key,payload,existing==null?0:existing.optLong("revision",0));
        return "Sync complete. Recent Android totals are in your dashboard.";
    }
    static synchronized String useCloudPlan(Context context) throws Exception {
        SharedPreferences p=Plan.prefs(context);JSONObject row=find(records(authPrefs(context)),"plan");
        if(row==null)throw new IllegalStateException("No cloud exam plan yet.");
        JSONObject shared=row.getJSONObject("payload").getJSONObject("plan");
        int base=shared.getInt("baseBudget"),floor=shared.getInt("minBudget");
        LocalDate.parse(shared.getString("examDate"));
        if(base<1||base>1440||floor<1||floor>base)throw new IllegalStateException("Cloud plan is not valid on this phone.");
        p.edit().putString("exam",shared.getString("examDate")).putInt("base",base)
                .putInt("floor",floor).putBoolean("ramp",shared.getBoolean("rampEnabled")).apply();
        return "Cloud allowance applied. App choices and accessibility settings stay local.";
    }
    static synchronized String deleteCloud(Context context) throws Exception {
        SharedPreferences p=authPrefs(context);
        request("DELETE","/rest/v1/focusramp_records?user_id=eq."+p.getString("sync.user",""),null,accessToken(p),null);
        return "Your uploaded FocusRamp records were deleted. Local data remains.";
    }
}
