# FocusRamp browser companion

Free, local-only Chrome Manifest V3 extension. No account, telemetry, cloud dependency, store fee or API key is needed to load it unpacked. It is an early prototype, not a Chrome Web Store release.

## Install

1. Extract the extension ZIP, or use this `extension` directory directly.
2. Open `chrome://extensions` in desktop Chrome 120 or newer.
3. Turn on **Developer mode**, select **Load unpacked**, and choose the directory containing `manifest.json`.
4. Click FocusRamp's toolbar action. Confirm that you are 18+, choose sites and enable pauses, then save.
5. Open a fresh page on a selected site. A ten-second pause appears. Leave immediately, or choose a 1-, 5-, or 15-minute tab allowance and continue.

No pauses are enabled by default. Turn them off in settings or remove the extension at any time. Loading unpacked is free; publishing through a store is a separate future decision.

## What works and what does not

- New main-frame GET requests on selected YouTube, Instagram and Reddit domains redirect to a pause screen through Chrome's declarativeNetRequest API.
- Continue opens the selected site's **homepage**, not the original destination. This avoids retaining or copying URLs, search queries or video identifiers.
- A higher-priority tab-specific session rule allows that domain temporarily. An alarm removes it on expiry; closing a tab removes its allowance. Session state survives background service-worker suspension and is cleared on browser restart. Changing your settings revokes all allowances.
- Expiry does **not** close or interrupt an already-open feed. The next qualifying navigation pauses again. Chrome can delay alarms while the machine sleeps; cleanup also runs on the next extension message/startup.
- In-page navigation, scrolling, POST requests, other browsers, mobile apps, and some offline/service-worker-controlled responses are not intercepted. Do not market this as a complete blocker or workaround-proof tool.
- The 14-day exam ramp changes a **suggested daily allowance budget**, reaching the selected minimum on exam day and resetting afterward. It does not impose a hard daily limit. The pause suggests a one-minute allowance when less than five budget minutes remain; the choice remains yours.
- Metrics are pause attempts, explicit continues, explicit leaves, and **granted session minutes**. Granted minutes are not browsing duration. Tab closure does not count as an explicit leave. No scroll counter or baseline-effectiveness claim is implemented.
- The hosted web dashboard and extension have separate local storage. There is no automatic sync.

## Data and permissions

Only settings, up to 90 active days of aggregate counts, and temporary tab/session metadata are stored in Chrome local/session storage. No page content, history, messages, original URL paths or queries are read or stored. Domain permissions are limited to the three supported services (including subdomains). `storage` holds settings and counts; `declarativeNetRequest` applies redirects/allowances; `alarms` expires allowances. No content scripts, remote scripts, analytics or network API calls are included.

The pause page is web-accessible on supported domains as required for extension redirects. It validates supported site keys and worker messages; only extension settings can change or delete the plan. Local exports contain settings and daily aggregate counts. Delete clears storage, redirect/allow rules and alarms, and turns pauses off. Exports already downloaded remain the user's files. Disabling/uninstalling can always bypass this voluntary tool.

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
- After one minute, a fresh full navigation pauses again; an existing feed stays open as disclosed.
- Suspend the extension service worker; allowances still work and expire. Restart Chrome; no stale allowance remains.
- Reload a pause page: no duplicate attempt; multiple tabs do not lose count increments.
- Disabling and deleting data removes both dynamic and session rules.
- Keyboard operation, narrow windows, and readable error messages.

## API references

- [Chrome declarativeNetRequest](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest): dynamic rules persist; session rules and tab conditions; priority; web-accessible redirect requirement; service-worker response limitations.
- [Chrome web-accessible resources](https://developer.chrome.com/docs/extensions/reference/manifest/web-accessible-resources): resource exposure and navigation rules.
- [Chrome alarms](https://developer.chrome.com/docs/extensions/reference/api/alarms): scheduled cleanup can be delayed.

No device/browser acceptance test is claimed merely because unit tests pass.

### Verification recorded 2026-12-03

The automated smoke test passed in a real isolated headless Chromium installation: default-off state, adult opt-in, real domain navigation redirect, ten-second countdown, reload without duplicate attempt, Continue opening the canonical homepage with a tab-specific allowance, a separate tab still pausing, immediate Leave, settings desktop/mobile layouts without horizontal overflow, data deletion and dynamic/session-rule cleanup. External destination response content was not required (the environment intermittently returned a network error). Screenshots were visually inspected.

Timed alarm expiry after a full allowance, browser restart, offline/service-worker edge cases, and manual everyday Chrome acceptance remain to be checked. This is a verified prototype flow, not a claim of complete blocking coverage or production readiness.
