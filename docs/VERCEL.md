# Deploy the FocusRamp frontend on Vercel

The public frontend is a static site. The source of truth is the `main` branch of `https://github.com/saumyatiwariexe/focusramp`. Vercel serves only the generated `build/` directory; Android and Chrome packages remain downloadable files under `build/downloads/`. Supabase's public project URL and publishable key can be embedded in the build after the project and RLS policies are ready. Never embed a service-role or secret key.

## Import the GitHub repository

1. In the intended Vercel account, choose **Add New → Project → Import Git Repository** and select `saumyatiwariexe/focusramp`.
2. Keep **Root Directory** at the repository root and **Framework Preset** at **Other**. `vercel.json` supplies `node scripts/build-vercel.mjs` as the build command and `build` as the output directory. No dependency installation is required.
3. Deploy the `main` branch to production. Vercel exposes `VERCEL_PROJECT_PRODUCTION_URL` during the build; the script writes that HTTPS origin into the canonical URL, social tags, structured data, sitemap, and robots file. For a custom domain, set `PUBLIC_SITE_ORIGIN` to its full HTTPS origin and redeploy.
4. Check the public root page, `/app.html`, `/robots.txt`, `/sitemap.xml`, and the two files under `/downloads/`. Add `https://focusramp.vercel.app/auth/callback.html` to Supabase Auth's redirect allow list when account sync is enabled.

Run a local production-style build with `PUBLIC_SITE_ORIGIN=https://example.com node scripts/build-vercel.mjs` in a shell that supports that syntax, or set the environment variable first in PowerShell. The script rejects a missing or non-HTTPS origin. `build/` and `.vercel/` are ignored by Git.

Vercel Hobby is free for personal, noncommercial projects, subject to its current limits and fair use terms. Check the account plan before using FocusRamp commercially. The former ChatGPT Site is owner-only; it is no longer the public deployment target.
