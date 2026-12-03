package app.focusramp;

import android.content.Context;
import android.content.SharedPreferences;
import java.net.HttpURLConnection;
import java.net.URL;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Map;
import java.util.Set;
import java.util.HashSet;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONObject;

/** Explicit, single-owner cloud sync. The private key stays in app-private preferences. */
final class CloudSync {
    private CloudSync() {}
    static String endpoint(String value) {
        String url=value.trim();
        if(!url.matches("https://[a-z0-9-]+\\.lambda-url\\.[a-z0-9-]+\\.on\\.aws/"))throw new IllegalArgumentException("Use the HTTPS Lambda URL from your AWS stack.");
        return url.substring(0,url.length()-1);
    }
    static String key(String value) {
        String key=value.trim();
        if(!key.matches("[A-Za-z0-9_-]{43}"))throw new IllegalArgumentException("Enter the full 43-character vault key.");
        return key;
    }
    static void saveConnection(SharedPreferences p,String url,String secret) {
        String id=p.getString("sync.id","");
        if(!id.matches("[a-f0-9]{32}"))id=UUID.randomUUID().toString().replace("-","");
        p.edit().putString("sync.url",endpoint(url)).putString("sync.key",key(secret)).putString("sync.id",id).apply();
    }
    static JSONObject request(SharedPreferences p,String method,String path,JSONObject body,Integer revision) throws Exception {
        HttpURLConnection connection=(HttpURLConnection)new URL(p.getString("sync.url","")+path).openConnection();
        connection.setRequestMethod(method);connection.setConnectTimeout(5000);connection.setReadTimeout(7000);
        connection.setRequestProperty("Authorization","Bearer "+key(p.getString("sync.key","")));
        connection.setRequestProperty("Accept","application/json");
        if(revision!=null)connection.setRequestProperty("If-Match",String.valueOf(revision));
        if(body!=null){connection.setDoOutput(true);connection.setRequestProperty("Content-Type","application/json");byte[] bytes=body.toString().getBytes(StandardCharsets.UTF_8);if(bytes.length>23000)throw new IllegalArgumentException("Cloud snapshot is too large.");try(OutputStream out=connection.getOutputStream()){out.write(bytes);}}
        int status=connection.getResponseCode();
        try(InputStream input=status<400?connection.getInputStream():connection.getErrorStream()){
            ByteArrayOutputStream buffer=new ByteArrayOutputStream();if(input!=null){byte[] chunk=new byte[4096];int size;while((size=input.read(chunk))!=-1){buffer.write(chunk,0,size);if(buffer.size()>500000)throw new IllegalStateException("Cloud response is too large.");}}String response=new String(buffer.toByteArray(),StandardCharsets.UTF_8);
            JSONObject result=new JSONObject(response);if(status>=400)throw new IllegalStateException(result.optString("error","Cloud returned HTTP "+status));return result;
        }finally{connection.disconnect();}
    }
    static JSONObject find(JSONArray items,String name) {
        for(int i=0;i<items.length();i++){JSONObject item=items.optJSONObject(i);if(item!=null&&name.equals(item.optString("key")))return item;}return null;
    }
    static JSONObject plan(SharedPreferences p) throws Exception {
        JSONObject result=new JSONObject();result.put("examDate",p.getString("exam",""));result.put("baseBudget",p.getInt("base",60));result.put("minBudget",p.getInt("floor",20));result.put("rampEnabled",p.getBoolean("ramp",true));
        JSONArray targets=new JSONArray();for(String name:p.getStringSet("targets",new HashSet<>()))for(String supported:Plan.PACKAGES)if(name.equals(supported))targets.put(name);result.put("targets",targets);return result;
    }
    static JSONObject days(Context context,SharedPreferences p) throws Exception {
        JSONObject days=new JSONObject();LocalDate oldest=LocalDate.now().minusDays(59);
        for(Map.Entry<String,?> entry:p.getAll().entrySet()){
            String name=entry.getKey(),date="",field="";
            if(name.startsWith("metric.")&&name.length()>=18){date=name.substring(7,17);field=name.substring(18);}
            else if(name.startsWith("scroll.")&&name.length()>=17){date=name.substring(7,17);field=name.length()==17?"scrolls":name.substring(18);}
            else if(name.startsWith("used.")&&name.length()==15){date=name.substring(5);field="guidedMinutes";}
            if(date.isEmpty())continue;
            try{LocalDate parsed=LocalDate.parse(date);if(parsed.isBefore(oldest)||parsed.isAfter(LocalDate.now()))continue;}catch(Exception ignored){continue;}
            JSONObject day=days.optJSONObject(date);if(day==null){day=new JSONObject();day.put("appScrolls",new JSONObject());days.put(date,day);}
            Object raw=entry.getValue();if(!(raw instanceof Number))continue;long count=Math.max(0,Math.min(1000000,((Number)raw).longValue()));
            if(field.equals("guidedMinutes"))day.put(field,Math.min(1000000,Math.max(0,((Number)raw).longValue()/60000)));
            else if(field.equals("attempted")||field.equals("continued")||field.equals("abandoned")||field.equals("scrolls"))day.put(field,count);
            else if(field.startsWith("com.")){for(String supported:Plan.PACKAGES)if(field.equals(supported))day.getJSONObject("appScrolls").put(supported,count);}
        }
        String today=LocalDate.now().toString();Map<String,Long> usage=PhoneUsage.today(context);
        if(usage!=null){JSONObject day=days.optJSONObject(today);if(day==null){day=new JSONObject();day.put("appScrolls",new JSONObject());days.put(today,day);}long total=0;Set<String> selected=p.getStringSet("targets",new HashSet<>());for(String name:selected)total+=Math.max(0,usage.getOrDefault(name,0L));day.put("androidReportedMinutes",Math.min(1000000,total/60000));}
        return days;
    }
    static String sync(Context context) throws Exception {
        SharedPreferences p=Plan.prefs(context);String id=p.getString("sync.id","");if(!id.matches("[a-f0-9]{32}"))throw new IllegalStateException("Save the cloud connection first.");
        JSONArray items=request(p,"GET","/v1/vault",null,null).getJSONArray("items");
        if(find(items,"plan")==null&&p.getBoolean("adult",false)&&p.getInt("base",60)<=240){JSONObject shared=new JSONObject();shared.put("examName","");shared.put("examDate",p.getString("exam",""));shared.put("baseBudget",p.getInt("base",60));shared.put("minBudget",p.getInt("floor",20));shared.put("rampEnabled",p.getBoolean("ramp",true));shared.put("adult",true);JSONObject value=new JSONObject();value.put("plan",shared);request(p,"PUT","/v1/plan",value,0);}
        String name="source#android#"+id;JSONObject existing=find(items,name),payload=new JSONObject();payload.put("schema",1);payload.put("deviceId",id);payload.put("updatedAt",System.currentTimeMillis());JSONObject data=new JSONObject();data.put("plan",plan(p));JSONObject history=days(context,p);data.put("days",history);payload.put("data",data);
        while(payload.toString().getBytes(StandardCharsets.UTF_8).length>22000&&history.length()>1){String oldest=null;for(java.util.Iterator<String> it=history.keys();it.hasNext();){String day=it.next();if(oldest==null||day.compareTo(oldest)<0)oldest=day;}history.remove(oldest);}
        request(p,"PUT","/v1/snapshot/android/"+id,payload,existing==null?0:existing.getInt("revision"));return "Cloud sync complete. Recent Android totals are available in the dashboard.";
    }
    static String useCloudPlan(Context context) throws Exception {
        SharedPreferences p=Plan.prefs(context);JSONObject item=find(request(p,"GET","/v1/vault",null,null).getJSONArray("items"),"plan");if(item==null)throw new IllegalStateException("No cloud exam plan yet.");JSONObject plan=item.getJSONObject("payload").getJSONObject("plan");int base=plan.getInt("baseBudget"),floor=plan.getInt("minBudget");LocalDate.parse(plan.getString("examDate"));if(base<1||base>1440||floor<1||floor>base)throw new IllegalStateException("Cloud plan is not valid on this phone.");p.edit().putString("exam",plan.getString("examDate")).putInt("base",base).putInt("floor",floor).putBoolean("ramp",plan.getBoolean("rampEnabled")).apply();return "Cloud exam guide applied. App choices and accessibility settings stayed local.";
    }
    static String deleteCloud(Context context) throws Exception {request(Plan.prefs(context),"DELETE","/v1/vault",null,null);return "Cloud data deleted. This phone's local data remains.";}
}
