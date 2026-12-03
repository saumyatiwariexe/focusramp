# Deploy the FocusRamp frontend on Vercel

The public frontend is a static site. The source of truth is the `main` branch of `https://github.com/saumyatiwariexe/focusramp`. Vercel serves only the generated `build/` directory; Android and Chrome packages remain downloadable files under `build/downloads/`. Supabase's public project URL and publishable key can be embedded in the build after the project and RLS policies are ready. Never embed a service-role or secret key.

## Import the GitHub repository

1. In the intended Vercel account, choose **Add New → Project → Import Git Repository** and select `saumyatiwariexe/focusramp`.
2. Keep **Root Directory** at the repository root and **Framework Preset** at **Other**. `vercel.json` supplies `node scripts/build-vercel.mjs` as the build command and `build` as the output directory. No dependency installation is required.
3. Deploy the `main` branch to production. Vercel exposes `VERCEL_PROJECT_PRODUCTION_URL` during the build; the script writes that HTTPS origin into the canonical URL, social tags, structured data, sitemap, and robots file. For a custom domain, set `PUBLIC_SITE_ORIGIN` to its full HTTPS origin and redeploy.
4. Check the public root page, `/app.html`, `/robots.txt`, `/sitemap.xml`, and the two files under `/downloads/`. Add `https://focusramp.vercel.app/auth/callback.html` to Supabase Auth's redirect allow list when account sync is enabled.

## Supabase environment variables

In Vercel Project Settings → Environment Variables, add `SUPABASE_URL` (for example `https://project-ref.supabase.co`) and `SUPABASE_PUBLISHABLE_KEY` (the **sb_publishable_** key) for **Production**, then redeploy. The build writes these public client values into `build/cloud-config.json` and the downloadable extension ZIP; they are intentionally visible to browsers. Never use a service-role or secret key. If either variable is absent, the account UI stays disabled. First apply the SQL migration and configure Supabase Auth's production redirect URL; then test with two separate accounts before advertising sync as live. Android builds use the same environment variable names on the local build computer.

Google is the primary sign-in route; see [`supabase/GOOGLE_AUTH.md`](../supabase/GOOGLE_AUTH.md) for provider and redirect setup. Email sign-up and recovery stay disabled until a custom SMTP sender is configured. At that point set `SUPABASE_EMAIL_DELIVERY_ENABLED=true` for Production and redeploy. This is a public feature flag, not a mail credential.

## Optional Gemini suggestions

The web dashboard offers a manual **Get suggestions** action for signed-in adults. To enable it, apply [`supabase/migrations/20261203_ai_insights_quota.sql`](../supabase/migrations/20261203_ai_insights_quota.sql) in the Supabase SQL Editor, create a free-tier Gemini API key in [Google AI Studio](https://aistudio.google.com/api-keys), and add it to Vercel Production as `GEMINI_API_KEY`. This is a **server-only** secret for `/api/insights`; never add it to `cloud-config.json`, extension packages, Git, or chat. Redeploy after setting it. The default model is `gemini-3.5-flash-lite`. The function verifies the Supabase user and enforces three requests per account per UTC day with a one-minute cooldown. If the key, region, or quota function is unavailable, AI suggestions fail closed while the planner continues working.

Only seven-day numeric timer totals and exam budget values are sent to Gemini after explicit consent. Synced Android and extension aggregate totals are included only when the user selects that option. Google's free-tier data terms permit use of submitted data to improve its products. Free-tier availability and quota vary by region. The server defaults to India (`GEMINI_ALLOWED_COUNTRIES=IN`) and rejects unknown locations and regions excluded by the provider's free-tier terms; expand the allowlist only after checking current terms. The dashboard never requests AI automatically.

Run a local production-style build with `PUBLIC_SITE_ORIGIN=https://example.com node scripts/build-vercel.mjs` in a shell that supports that syntax, or set the environment variable first in PowerShell. The script rejects a missing or non-HTTPS origin. `build/` and `.vercel/` are ignored by Git.

Vercel Hobby is free for personal, noncommercial projects, subject to its current limits and fair use terms. Check the account plan before using FocusRamp commercially. The former ChatGPT Site is owner-only; it is no longer the public deployment target.
