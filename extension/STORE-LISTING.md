# Chrome Web Store release draft

This is a listing draft and release checklist. FocusRamp has **not** been submitted or approved. The current extension works locally; account sync stays disabled until the Supabase configuration and end-to-end sign-in are verified.

## Listing copy

**Name:** FocusRamp — intentional browsing

**Short description:** Pause before selected sites, quiet distracting page effects, and see your scroll counts. Local controls, optional account sync.

**Detailed description:**

FocusRamp gives you a moment before opening YouTube, Instagram, or Reddit. Choose the sites you want to pause, then decide whether to leave or continue for a short visit. An optional exam-date plan gradually lowers your suggested daily allowance as the date approaches. You can also choose page-only grayscale, slower scrolling, a small scroll counter, and a delay on supported links and buttons.

The extension starts with pauses and effects off. It asks adults to opt in. Its history shows pause screens, explicit choices, granted visit minutes, and scroll bursts. A scroll burst is not a count of Reels or posts, and granted minutes are not measured browsing time. Some in-page navigation and custom site controls can bypass these features.

Settings and aggregate history stay in your browser by default. Export or delete them from the options page. Account sync, once connected, is optional and manual. No page text, messages, search queries, or full destination URLs are uploaded.

Privacy details: https://focusramp.vercel.app/privacy.html

**Category:** Productivity

## Permissions and data disclosure

- `youtube.com`, `instagram.com`, `reddit.com` and subdomains: show opt-in pauses, apply optional page effects, and count scroll bursts on selected sites.
- `declarativeNetRequest`: redirect qualifying full-page visits to the pause and allow a selected site temporarily in one tab.
- `alarms`: end temporary allowances.
- `storage`: save local choices and daily aggregate counts.
- Locally processed data: selected sites, exam date and budgets, pause decisions, scroll bursts, temporary tab metadata. No sale, advertising, analytics provider, or remote script.
- Future manual account sync: Supabase Auth manages email/password sign-in; pressing **Sync now** uploads the exam guide and aggregate daily counts to records restricted by per-user row level security. Tokens live in extension-origin IndexedDB. The privacy policy must be updated if this behavior changes.

The privacy page contains the Chrome Web Store Limited Use disclosure. The public listing must link directly to that page, and the final page must be checked after deployment.

## Assets

- Manifest PNG icons: `icon16.png`, `icon32.png`, `icon48.png`, `icon128.png`.
- Small promotional tile: `store-assets/small-promo-440x280.png`.
- Options screenshot: `store-assets/screenshot-options-1280x800.png`. This is captured from the actual options UI with demo data and a mocked extension runtime. It shows the default-off local experience. Take an additional real, unpacked Chrome screenshot for any claims about active interventions or account sync.

Generate the images with `python extension/scripts/make-icons.py`, `python extension/scripts/make-store-promo.py`, and `node extension/scripts/store-screenshot.cjs`. The screenshot script requires Playwright (`PLAYWRIGHT_MODULE`) and Chrome (`CHROMIUM_PATH`) in this environment. `store-assets` and `scripts` are listing/build material and must be excluded from the extension ZIP.

## Release gates

1. Create the Supabase `focusramp_records` table with authenticated-only grants and row level security on `user_id = auth.uid()`. Set Vercel's `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` to generate the downloadable ZIP with those public values. The source `cloud-config.mjs` remains blank. Never put a `service_role` or secret key in the extension.
2. Verify that Supabase Auth and the Data API allow cross-origin requests from the production extension. If needed, add only the exact project hostname to manifest host permissions after the project is created. Do not add a wildcard HTTPS permission.
3. Test real sign-up, email confirmation, sign-in, token refresh, Sync now, cross-user isolation, sign-out, and cloud deletion with an unpacked production-configured build. Test the extension on the three selected sites, one-minute expiry, worker suspension, narrow options width, and all optional page effects.
4. Build the upload ZIP with only extension runtime files. Inspect the ZIP contents for keys, local data, development assets, and unneeded permissions. Run `node --test extension/tests/*.test.mjs` and the browser smoke checks. Confirm `privacy.html` is live at the listing URL and matches the enabled behavior.
5. Register a Chrome Web Store developer account, pay its one-time registration fee if the owner chooses to publish, complete store privacy disclosures, upload the listing images and ZIP, and submit for review. No store registration or submission has been performed here.

## Chrome sources

- [Register as a Chrome Web Store developer](https://developer.chrome.com/docs/webstore/register)
- [Store listing images and dimensions](https://developer.chrome.com/docs/webstore/images)
- [User Data Policy and Limited Use](https://developer.chrome.com/docs/webstore/program-policies/policies)
- [Supabase Auth sessions](https://supabase.com/docs/guides/auth/sessions)
- [Supabase Data API security and RLS](https://supabase.com/docs/guides/api/securing-your-api)
