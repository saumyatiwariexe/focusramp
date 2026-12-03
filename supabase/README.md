# Supabase account sync

FocusRamp remains usable offline without an account. This directory contains the database schema for optional per-user, manual sync. The live project is **not connected** until the public project values are added and the checks below pass.

## Set up a Free project

1. Create a Supabase project. Copy its **Project URL** and **publishable key** (or legacy anon key) from Project Settings → API. Never copy the service-role or secret key into this repository or a client app.
2. In the SQL Editor, run [`migrations/202612030001_focusramp_records.sql`](migrations/202612030001_focusramp_records.sql). It creates a single table and separate `SELECT`, `INSERT`, `UPDATE`, and `DELETE` Row Level Security policies for the signed-in owner.
3. In Authentication → URL Configuration, set the Site URL to `https://focusramp.vercel.app` and allow `https://focusramp.vercel.app/auth/callback.html` as a redirect URL. Keep email confirmation enabled. Check the current email-sending limit before inviting users.
4. Put the **public** URL and key in `dist/cloud-config.json` and `extension/cloud-config.mjs`. Add them to the Android build configuration when that client is ready. Commit and deploy only after a two-account isolation test.

The browser/extension sends the publishable key in `apikey` and a user's access token in `Authorization`. There is no shared vault key or server-held admin credential. The database checks the user ID on every operation. Records hold one plan and per-device daily aggregates. Detailed tasks, visited URLs, screen content, messages, and raw touch events stay local.

## Release checks

- Sign up and confirm two different accounts; sign in and out on separate browser profiles.
- Sync different plans and totals; verify each account sees only its own records.
- Attempt a direct Data API read/write with the public key alone and a valid key for the other user; verify both are denied by RLS.
- Check concurrent revision conflict, token refresh, delete cloud data, and that local data remains after sign-out or cloud deletion.
- Test email confirmation on the production Vercel origin and Android/extension manual sync before claiming cross-device functionality.

Supabase's built-in email provider currently has a low per-project hourly limit. A public sign-up launch needs a configured sender with sufficient capacity or a separately configured identity provider. Free plan limits and terms can change.
