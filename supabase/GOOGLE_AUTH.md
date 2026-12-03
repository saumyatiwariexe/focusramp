# Google sign-in setup

Google is the primary public sign-in method. FocusRamp's website and extension use Supabase Auth to finish Google OAuth and receive a user session. Google and Supabase credentials belong in their respective dashboards; the Vercel build needs only the Supabase project URL and `sb_publishable_` key.

## Configure Google and Supabase

1. In [Google Auth Platform](https://console.cloud.google.com/auth), create or select a project. Configure an **External** audience and request only `openid`, email, and profile scopes. Add the [FocusRamp privacy page](https://focusramp.vercel.app/privacy.html) to the consent information. A project left in Testing mode admits only listed test users.
2. Create an OAuth client of type **Web application**. Add `https://focusramp.vercel.app` as an Authorized JavaScript origin and `https://mslxcqzeovcwpgadlmyp.supabase.co/auth/v1/callback` as an Authorized redirect URI.
3. In Supabase Authentication → Providers → Google, enable Google and paste that client's ID and secret. Do **not** paste the Google secret in Vercel, Git, or chat.
4. In Supabase Authentication → URL Configuration, set the Site URL to `https://focusramp.vercel.app` and allow `https://focusramp.vercel.app/auth/callback.html`.
5. For the unpacked Chrome extension, also allow `https://cgflefjpcljgempmhdfnkmhndlaocpmc.chromiumapp.org/focusramp/*` in Supabase redirect URLs. A Chrome Web Store build must use its actual Store extension ID and corresponding allow-list entry.
6. Test a new Google account, sign-out/sign-in, offline reload, manual Sync now, and a second account that cannot see the first account's data. Publish the Google OAuth audience for external users when ready.

The unreleased Android 0.6.0 build has a separately gated HTTPS App Link flow; see [`docs/ANDROID-AUTH.md`](../docs/ANDROID-AUTH.md). Do not enable its Google build flag until a stable APK signing certificate and Android App Link are verified on a phone.

## Email sign-up

Email/password sign-in can serve existing accounts. Public email sign-up, confirmation resend, and password recovery remain disabled in client builds until custom SMTP is configured and `SUPABASE_EMAIL_DELIVERY_ENABLED=true` is set at build time. Supabase's built-in sender is restricted to project team addresses and two emails per hour, so it is not a public sign-up service.
