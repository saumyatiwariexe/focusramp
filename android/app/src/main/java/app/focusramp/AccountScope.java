package app.focusramp;

import java.util.Locale;

/** Stable app-private preference namespace for one authenticated account. */
final class AccountScope {
    private AccountScope() {}
    static boolean valid(String userId) {
        return userId!=null && userId.matches("[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}");
    }
    static String preferences(String userId) {
        return valid(userId)?"focusramp_user_"+userId.toLowerCase(Locale.ROOT):"focusramp_locked";
    }
}
