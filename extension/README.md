# FocusRamp browser companion

Free Chrome Manifest V3 extension with a personal plan and local history. A FocusRamp account is required to start; once signed in, the saved plan and counts work offline. Manual per-user Supabase sync is prepared but disabled until the public project configuration is supplied and tested. This source tree has not been submitted to the Chrome Web Store.

## Install

1. Extract the extension ZIP, or use this `extension` directory directly.
2. Open `chrome://extensions` in desktop Chrome 120 or newer.
3. Turn on **Developer mode**, select **Load unpacked**, and choose the directory containing `manifest.json`.
4. Click FocusRamp's toolbar action, then **Open sign in**. Sign in with Google (or an existing email account). Confirm that you are 18+, choose sites and enable pauses, then save. Page effects are separate optional switches.
5. Open a fresh page on a selected site. A ten-second pause appears. Leave immediately, or choose a 1-, 5-, or 15-minute tab allowance and continue.

No pauses are enabled by default. Signing out hides the local plan and removes active pause rules. Turn pauses off in settings or remove the extension at any time. Loading unpacked is free; publishing through a store is a separate future decision.

## What works and what does not

- New main-frame GET requests on selected YouTube, Instagram and Reddit domains redirect to a pause screen through Chrome's declarativeNetRequest API.
- Continue opens the selected site's **homepage**, not the original destination. This avoids retaining or copying URLs, search queries or video identifiers.
- A higher-priority tab-specific session rule allows that domain temporarily. An alarm removes it on expiry; closing a tab removes its allowance. Session state survives background service-worker suspension and is cleared on browser restart. Changing your settings revokes all allowances.
- At expiry, the allowed tab returns to the pause screen if it is still on the same selected domain. Tabs on other sites, closed tabs, and disabled/unselected plans are left alone. If a tab is loading and Chrome hides its pending destination, the extension skips the active redirect to avoid replacing an unrelated navigation; the next qualifying site request still pauses. Chrome can delay alarms while the machine sleeps; expiry is reconciled when the worker wakes, and missing alarms are recreated. The pause states that the granted time is up; the user can leave or choose more time.
- In-page navigation, POST requests, other browsers, mobile apps, and some offline/service-worker-controlled responses are not intercepted by the pause rule. Do not market this as a complete blocker or workaround-proof tool.
- The 14-day exam ramp changes a **suggested daily allowance budget**, reaching the selected minimum on exam day and resetting afterward. It does not impose a hard daily limit. The pause suggests a one-minute allowance when less than five budget minutes remain; the choice remains yours.
- Metrics are pause attempts, explicit continues, explicit leaves, **granted session minutes**, and scroll bursts. Granted minutes are not browsing duration. A scroll burst is not a Reel or post count. Tab closure does not count as an explicit leave. No baseline-effectiveness claim is made.
- Optional page effects on selected sites include a 350 ms delay for supported ordinary links and buttons, slower wheel/swipe scrolling, page-only grayscale, and a floating scroll-burst counter. The pill's **Effects off** button disables all four immediately; the toolbar popup has the same switch. Some websites ignore synthetic clicks or implement gestures outside these handlers, so interaction effects are experimental and may not work on every control. Form inputs, typing, media controls and keyboard activation remain native.
- The hosted web dashboard and extension have separate local storage. Local settings and counts are scoped to the signed-in account. Optional account sync uploads daily aggregates only when **Sync now** is pressed. It is disabled in this build until the Supabase project is configured.

## Data and permissions

Only per-account settings, up to 90 active days of aggregate counts, and temporary tab/session metadata are stored in Chrome local/session storage. A content script observes user input and scroll events on the three selected domains to provide optional page effects and count bursts. It does not read page text, messages, form values or browsing history. At expiry, Chrome supplies the allowed tab URL; only its hostname is checked in memory, and no path or query is retained or logged. Domain permissions are limited to the three supported services (including subdomains). `storage` holds settings and counts; `declarativeNetRequest` applies redirects/allowances; `alarms` expires allowances; `identity` opens Google sign-in. No remote scripts or analytics are included. Sign-in and explicit **Sync now** use HTTPS requests to Supabase Auth and its user-scoped database API. Tokens are kept in extension-origin IndexedDB rather than the content-script-accessible Chrome local store.

The pause page is web-accessible on supported domains as required for extension redirects. It validates supported site keys and worker messages; only extension settings can change or delete the plan. Local exports contain the signed-in account's settings and daily aggregate counts. Delete clears that account's local record, redirect/allow rules, alarms and local account tokens, and turns pauses off. Other accounts' local records remain separate. Exports already downloaded remain the user's files. Disabling/uninstalling can always bypass this voluntary tool. Older pre-account settings and counts remain unassigned until a signed-in user explicitly claims them in options; no account sees them before that choice. The former personal-vault key stored under `sync` is removed on opening options after this update.

## Checks

Run from the repository root:

```powershell
node --test extension/tests/*.test.mjs
node --check extension/worker.js
node --check extension/pause.js
node --check extension/options.js
```

Unit tests exercise policy boundaries and rule scope. The optional `tests/browser-smoke.cjs` runs against an actual isolated Chromium profile when a Playwright runtime is available (set `PLAYWRIGHT_MODULE` and optionally `CHROMIUM_PATH`). Unit tests alone do not substitute for a real Chrome install test. Before release, load unpacked and check:

- Disabled by default; adult consent required; unchecked sites stay unaffected.
- Each selected domain redirects on a fresh page, including subdomains.
- Leave is immediately available; Continue stays unavailable for ten seconds.
- Continue opens the homepage with no redirect loop; other tabs still pause.
- After one minute, an already-open allowed site returns to a new pause without a reload; a tab that moved elsewhere is not redirected.
- Suspend the extension service worker; allowances still work and expire. Restart Chrome; no stale allowance remains.
- Reload a pause page: no duplicate attempt; multiple tabs do not lose count increments.
- Disabling and deleting data removes both dynamic and session rules.
- Keyboard operation, narrow windows, and readable error messages.

## API references

- [Chrome declarativeNetRequest](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest): dynamic rules persist; session rules and tab conditions; priority; web-accessible redirect requirement; service-worker response limitations.
- [Chrome web-accessible resources](https://developer.chrome.com/docs/extensions/reference/manifest/web-accessible-resources): resource exposure and navigation rules.
- [Chrome alarms](https://developer.chrome.com/docs/extensions/reference/api/alarms): scheduled cleanup can be delayed.

No device/browser acceptance test is claimed merely because unit tests pass.

Chrome Web Store listing copy, privacy disclosure, generated images, and remaining publication gates are in [STORE-LISTING.md](STORE-LISTING.md). Store publication requires separate developer registration and review; unpacked local use does not.

The Vercel build can package a downloadable extension ZIP with public Supabase project values. Set both `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in Vercel; the ZIP embeds them in `cloud-config.mjs`. With neither variable, sign-in and all interventions remain locked. `SUPABASE_EMAIL_DELIVERY_ENABLED=true` reveals email signup and recovery only after custom SMTP is ready; it defaults to false. A partial configuration or secret key fails the build. The source tree's config stays blank. Never provide a Supabase service-role or secret key to a browser build.

### Verification recorded 2026-12-03

The automated smoke test passed in a real isolated headless Chromium installation: default-off state, adult opt-in, real domain navigation redirect, ten-second countdown, reload without duplicate attempt, Continue opening the canonical homepage with a tab-specific allowance, a separate tab still pausing, immediate Leave, settings desktop/mobile layouts without horizontal overflow, data deletion and dynamic/session-rule cleanup. External destination response content was not required (the environment intermittently returned a network error). Screenshots were visually inspected.

Version 0.1.1 additionally passed an actual one-minute alarm test: the already-open allowed tab returned to a fresh pause without a reload, with a time-up message and cleared allowance rules. Twelve worker tests cover expiry guards, stale/duplicate alarms, worker wake-up reconciliation and deletion cleanup. Browser restart, sleep/wake, offline/service-worker edge cases, and manual everyday Chrome acceptance remain to be checked. This is a verified prototype flow, not a claim of complete blocking coverage or production readiness.

### Version 0.2.0 validation boundary

The options page, popup, and content pill passed isolated Chromium UI tests with a mocked extension runtime at desktop and mobile widths. Unit tests passed. The full unpacked-extension browser smoke could not start a service worker in the available Chrome automation environment, so the new page effects need a manual desktop Chrome acceptance run. Some sites may ignore synthetic click replay; use the immediate Effects off control if a site behaves unexpectedly.

### Version 0.4.0 validation boundary

The account UI is prepared for Google sign-in through Supabase, with existing email/password accounts as a secondary route. Public email signup and recovery stay hidden until custom SMTP is configured. Account controls display a disabled state while `cloud-config.mjs` has no Supabase project URL and publishable key. Local records are scoped by authenticated user ID and remain usable offline after prior sign-in. Real Google sign-in, account isolation against a live Supabase project, token refresh, cloud deletion, and Chrome Web Store review remain release gates.
