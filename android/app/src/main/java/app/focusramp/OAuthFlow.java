package app.focusramp;

import java.net.URI;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;

/** Google browser OAuth with a private PKCE verifier and HTTPS App Link callback. */
final class OAuthFlow {
    static final String CALLBACK="https://focusramp.vercel.app/auth/android-callback.html";
    static final long MAX_AGE_MS=300_000L;
    final String state;
    final String verifier;
    final String authorizeUrl;

    private OAuthFlow(String state,String verifier,String authorizeUrl) {
        this.state=state;this.verifier=verifier;this.authorizeUrl=authorizeUrl;
    }
    static OAuthFlow create(String projectUrl,SecureRandom random) throws Exception {
        byte[] verifierBytes=new byte[32],stateBytes=new byte[24];
        random.nextBytes(verifierBytes);random.nextBytes(stateBytes);
        String verifier=Base64.getUrlEncoder().withoutPadding().encodeToString(verifierBytes);
        String state=Base64.getUrlEncoder().withoutPadding().encodeToString(stateBytes);
        byte[] digest=MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII));
        String challenge=Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
        String redirect=CALLBACK+"?fr_state="+state;
        String url=projectUrl+"/auth/v1/authorize?provider=google&flow_type=pkce&code_challenge="+challenge
                +"&code_challenge_method=s256&redirect_to="+URLEncoder.encode(redirect,"UTF-8");
        return new OAuthFlow(state,verifier,url);
    }
    static boolean isCallback(String url) {
        try {
            URI uri=URI.create(url);
            return "https".equals(uri.getScheme()) && "focusramp.vercel.app".equals(uri.getHost())
                    && "/auth/android-callback.html".equals(uri.getPath()) && uri.getFragment()==null
                    && uri.getPort()==-1 && uri.getUserInfo()==null;
        } catch(Exception ignored){return false;}
    }
    static String code(String url,String expectedState) {
        if(!isCallback(url)||expectedState==null||expectedState.isEmpty())return null;
        try {
            Map<String,String> query=new HashMap<>();
            String raw=URI.create(url).getRawQuery();
            if(raw==null)return null;
            for(String part:raw.split("&")){
                String[] pair=part.split("=",2);
                String key=URLDecoder.decode(pair[0],"UTF-8");
                if(query.containsKey(key))return null;
                query.put(key,pair.length==2?URLDecoder.decode(pair[1],"UTF-8"):"");
            }
            String code=query.get("code");
            return expectedState.equals(query.get("fr_state")) && code!=null
                    && code.matches("[A-Za-z0-9._-]{16,512}") && !query.containsKey("access_token")
                    && !query.containsKey("refresh_token")?code:null;
        } catch(Exception ignored){return null;}
    }
}
