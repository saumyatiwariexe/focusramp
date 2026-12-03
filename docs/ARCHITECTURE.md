# Architecture and decisions

## ADR 001: local-first static release
Accepted 2026-12-02 for the first release; account access was revised by ADR 007. A static web app allows portable hosting. localStorage holds the signed-in user's plan and timer/demo records. Hosting access controls are independent from application storage. Detailed local records are not automatically synced.

## ADR 002: honest platform separation
The website cannot intercept Android apps or arbitrary browser navigation. It provides planning, a timer, and a labeled interaction simulation. The Chrome extension owns its permission-scoped interception and chrome.storage.local state. Android owns its own settings and permission lifecycle. There is no implied shared dashboard until a real import/sync contract exists.

## ADR 003: transparent deterministic rules
Exam rules must be inspectable and editable, without AI inference. Each platform documents the calculation it actually uses. Before sync is introduced, align rule formulas and schema versions with cross-platform fixtures.

## ADR 004: minimal observability
Collect only user-entered settings and local counts/durations. Browser continuation returns to a supported site's homepage rather than retaining a visited path/query. Granted time is not measured browsing time. No page content, keystrokes, screenshots, advertising IDs, or analytics SDKs.

## ADR 005: no app-store dependency for prototype
The Chrome companion is distributed as an unpacked extension ZIP. Native Android source is experimental until compilation and real-device QA pass. Sideloading is not evidence of Play policy compliance. Store submission is a separate future milestone.

## Deployment
Vercel serves a static build generated from `dist/`; `scripts/build-vercel.mjs` inserts the selected production origin into canonical, social, sitemap, and robots metadata. The repository remains runnable locally through the included Node static server. The former ChatGPT Site is owner-only. Platform subscription and hosting terms can change; do not promise perpetual third-party hosting for free.

## ADR 006: opt-in per-user Supabase sync
Accepted 2026-12-03 after the AWS deployment plan was dropped. Supabase Auth provides separate accounts. `public.focusramp_records` stores each account's exam plan and per-installation daily aggregate snapshots. Row Level Security restricts all four operations to `auth.uid() = user_id`; the browser and extension use only a publishable key plus each user's access token. Upload is manual and revision-checked. Detailed activity stays local. The cloud totals remain source-specific and do not enter the web timer's local graphs. The live project is connected; authenticated two-account isolation still requires acceptance testing.

## ADR 007: account-first, user-scoped offline cache
Accepted 2026-12-03. Web and Chrome require an initial online sign-in. After a user has authenticated, their local plan, settings, and counts remain available offline under their user ID until they explicitly sign out or remove local data. Signing in to another account must not reveal the first account's cache. Legacy anonymous records remain separate until the user explicitly imports them. Cloud requests require a current user token; a failed online refresh returns the user to sign-in. Local browser storage is not encrypted against a person who has access to the same browser profile. The 0.5.1 Android APK already distributed remains local-only; the new account-first Android source is not distributed until device QA passes.
