package app.focusramp;

import java.security.SecureRandom;

public class OAuthFlowTest {
    static void check(boolean condition) { if(!condition)throw new AssertionError(); }
    public static void main(String[] args) throws Exception {
        OAuthFlow flow=OAuthFlow.create("https://example.supabase.co",new SecureRandom());
        check(flow.verifier.length()==43);
        check(flow.state.length()==32);
        check(flow.authorizeUrl.contains("flow_type=pkce"));
        check(flow.authorizeUrl.contains("code_challenge_method=s256"));
        String callback=OAuthFlow.CALLBACK+"?fr_state="+flow.state+"&code=12345678-1234-1234-1234-123456789abc";
        check(OAuthFlow.code(callback,flow.state)!=null);
        check(OAuthFlow.code(callback,"wrong")==null);
        check(OAuthFlow.code(callback+"&code=duplicate",flow.state)==null);
        check(OAuthFlow.code(callback+"#access_token=secret",flow.state)==null);
        check(OAuthFlow.code("focusramp://auth?fr_state="+flow.state+"&code=12345678-1234-1234-1234-123456789abc",flow.state)==null);
        System.out.println("9 PKCE and callback checks passed");
    }
}
