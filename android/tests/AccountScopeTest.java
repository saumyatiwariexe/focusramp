package app.focusramp;

public class AccountScopeTest {
    static void check(boolean condition) { if(!condition)throw new AssertionError(); }
    public static void main(String[] args) {
        String first="11111111-2222-3333-4444-555555555555";
        String second="aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
        check(AccountScope.valid(first));
        check(AccountScope.valid(second));
        check(AccountScope.preferences(first).equals(AccountScope.preferences(first.toUpperCase())));
        check(!AccountScope.preferences(first).equals(AccountScope.preferences(second)));
        check(AccountScope.preferences("").equals("focusramp_locked"));
        check(AccountScope.preferences("../../other").equals("focusramp_locked"));
        System.out.println("6 account scope checks passed");
    }
}
