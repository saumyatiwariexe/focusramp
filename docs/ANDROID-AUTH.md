# Android Google sign-in release gate

The unreleased Android 0.6.0 source uses a browser OAuth flow with PKCE and an HTTPS App Link callback at `https://focusramp.vercel.app/auth/android-callback.html`. The website currently serves a fallback page there and an empty `/.well-known/assetlinks.json`; the app link is intentionally **not active** until a stable release signing certificate is chosen.

Before turning on `SUPABASE_GOOGLE_OAUTH_ENABLED` in an Android release build:

1. Sign the APK with the stable production key. Record its SHA-256 signing certificate fingerprint; do not use the disposable local debug key.
2. Replace the empty asset-links file with the `app.focusramp` package association and that fingerprint. Verify Android recognizes the link on a physical phone.
3. Allow `https://focusramp.vercel.app/auth/android-callback.html` in Supabase Auth redirect URLs and enable the Google provider.
4. Test sign-in, cancellation, state mismatch, offline return, token exchange/refresh, sign-out, account switch, and app reinstalls on the physical phone. Check that a failed callback leaves no active intervention or gray overlay.

The currently downloadable Android 0.5.1 APK does not use this route or account sign-in.
