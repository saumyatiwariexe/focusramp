# Architecture and decisions

## ADR 001: local-first static release
Accepted 2026-12-02. A static web app eliminates paid API/database dependencies and allows portable hosting. localStorage holds only this browser profile's plan and timer/demo records. Hosting access controls are independent from application storage. This tradeoff intentionally gives up automatic cross-device sync and account recovery.

## ADR 002: honest platform separation
The website cannot intercept Android apps or arbitrary browser navigation. It provides planning, a timer, and a labeled interaction simulation. The Chrome extension owns its permission-scoped interception and chrome.storage.local state. Android owns its own settings and permission lifecycle. There is no implied shared dashboard until a real import/sync contract exists.

## ADR 003: transparent deterministic rules
Exam rules must be inspectable and editable. Android may optionally use Gemini to choose a capped intervention intensity after the user-set allowance; Gemini cannot change the allowance, selected apps, or Off controls. Without a server decision, the local ramp applies. Each platform documents the calculation it actually uses. Before sync is introduced, align rule formulas and schema versions with cross-platform fixtures.

## ADR 004: minimal observability
Collect only user-entered settings and local counts/durations. Browser continuation returns to a supported site's homepage rather than retaining a visited path/query. Granted time is not measured browsing time. No page content, keystrokes, screenshots, advertising IDs, or analytics SDKs.

## ADR 005: no app-store dependency for prototype
The Chrome companion is distributed as an unpacked extension ZIP. Android is distributed as a sideloaded APK with build and device checks recorded by version. Sideloading is not evidence of Play policy compliance. Store submission is a separate future milestone.

## Deployment
Vercel serves a static build generated from `dist/`; `scripts/build-vercel.mjs` inserts the selected production origin into canonical, social, sitemap, and robots metadata. The repository remains runnable locally through the included Node static server. The former ChatGPT Site is owner-only. Platform subscription and hosting terms can change; do not promise perpetual third-party hosting for free.

## ADR 006: opt-in per-user Supabase sync
Accepted 2026-12-03 after the AWS deployment plan was dropped. Supabase Auth provides separate accounts. `public.focusramp_records` stores each account's exam plan and per-installation daily aggregate snapshots. Row Level Security restricts all four operations to `auth.uid() = user_id`; the browser and extension use only a public key plus each user's access token. Upload is manual and revision-checked. Detailed activity stays local. The cloud totals remain source-specific and do not enter the web timer's local graphs. The live project and table are configured, but public Google sign-in and a two-account acceptance test are still pending. Local features do not require an account.

## ADR 007: bounded, optional AI intensity
Accepted 2026-12-03. Android requests a Gemini level only after the user's selected-app allowance is exceeded and the user has enabled adaptation. It sends one day's aggregate selected-app time, budget/overage, scroll events, and pause decisions to a Vercel function. The function keeps the API key server-side, validates input, and limits the output to level 1-3. Android clamps it again. The request contains no app identity or content. Failed requests preserve the local ramp; user controls remain authoritative. Free-tier quota and provider availability are deployment limits, so this path has its own verification record and privacy disclosure.
