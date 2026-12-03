# Supabase account sync

FocusRamp web and Chrome tools require an initial online account sign-in, then keep a user-scoped cache for offline use. This directory contains the database schema for per-user, manual sync. The live project is connected through Vercel's public build values; authenticated two-account isolation and recovery still require acceptance testing.

## Set up a Free project

1. Create a Supabase project. Copy its **Project URL** and **sb_publishable_** key from Project Settings → API. Never copy the service-role or secret key into this repository or a client app.
2. In the SQL Editor, run [`migrations/202612030001_focusramp_records.sql`](migrations/202612030001_focusramp_records.sql). It creates a single table and separate `SELECT`, `INSERT`, `UPDATE`, and `DELETE` Row Level Security policies for the signed-in owner.
3. In Authentication → URL Configuration, set the Site URL to `https://focusramp.vercel.app` and allow `https://focusramp.vercel.app/auth/callback.html` as a redirect URL. Keep email confirmation enabled. Check the current email-sending limit before inviting users.
4. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` as Vercel **Production** environment variables and redeploy. The static build will generate `cloud-config.json` from them. The extension and Android builds require separate public configuration. Test with two accounts before advertising sync as live.

The browser/extension sends the publishable key in `apikey` and a user's access token in `Authorization`. There is no shared vault key or server-held admin credential. The database checks the user ID on every operation. Records hold one plan and per-device daily aggregates. Detailed tasks, visited URLs, screen content, messages, and raw touch events stay local.

## Release checks

- Sign up and confirm two different accounts; sign in and out on separate browser profiles.
- Sync different plans and totals; verify each account sees only its own records.
- Attempt a direct Data API read/write with the public key alone and a valid key for the other user; verify both are denied by RLS.
- Check concurrent revision conflict, token refresh, delete cloud data, and that local data remains after sign-out or cloud deletion.
- Test email confirmation on the production Vercel origin and Android/extension manual sync before claiming cross-device functionality.

Supabase's built-in email provider currently has a low per-project hourly limit. A public sign-up launch needs a configured sender with sufficient capacity or a separately configured identity provider. Free plan limits and terms can change.

Google is the chosen primary identity provider; follow [`GOOGLE_AUTH.md`](GOOGLE_AUTH.md). Email sign-up and recovery remain off in public builds until custom SMTP is configured. Never put an SMTP password or Google OAuth client secret in Vercel's public build variables.

Optional Gemini suggestions use a separate atomic quota function in [`migrations/20261203_ai_insights_quota.sql`](migrations/20261203_ai_insights_quota.sql). Apply that migration before setting a server-only `GEMINI_API_KEY` in Vercel. The route accepts a signed-in user's numeric aggregate snapshot only after an explicit request and refuses calls if the quota function is unavailable. See [deployment](../docs/VERCEL.md) and [privacy](../docs/PRIVACY.md).
