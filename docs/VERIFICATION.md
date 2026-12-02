# Verification record

Local verification performed 2026-12-03 (Asia/Kolkata).

## Automated logic
- Dashboard revision: `node --test scripts/stats.test.mjs scripts/web-logic.test.mjs extension/tests/core.test.mjs`: 32 tests passed, including completed-only totals, streaks, 84-day activity, Monday–Sunday weeks, invalid records, leap days and local dates across DST.
- `node --test scripts/web-logic.test.mjs`: 14 tests passed for calendar validity, exam-ramp boundaries, plan validation, corrupted records, session restoration and separated metrics.
- `node --test extension/tests/core.test.mjs`: 6 tests passed for consent, domain rules, budget boundaries, tab allowances and corrupted aggregates.
- Android `RampBudgetTest`: 9 checks passed for deterministic budget logic.
- Web and extension JavaScript syntax checks passed.

## Real Chromium browser checks
Extension v0.1.1: an actual 60-second allowance (no mocked clock or page reload) returned the already-open selected tab to a fresh pause with a time-up message. Tab-specific allow rules were removed, attempts counted once for the new pause, and an unrelated tab remained unchanged. The destination response used harmless test content to avoid external network failures. Twelve worker-level tests additionally passed for due/early/duplicate alarms, tab/domain/config checks, worker wake reconciliation and deletion cleanup. Sleep/restart timing still depends on Chrome's alarm delivery.
The dashboard redesign passed the full browser smoke test at 1440px and 390px: a fresh profile has zero stats and no seeded history; isolated test-only 15/25/45-minute records yield 85 minutes, three sessions, a three-day streak and three active days. Heatmap dates, weekly bars, day selection and week navigation match the records. Timer reload, export/delete, single completion across tabs and deletion-before-expiry regressions also passed. Fixture history exists only in the isolated test browser and is not shipped.
`extension/tests/browser-smoke.cjs` verified default-off behavior, opt-in settings, an actual selected-domain redirect, ten-second countdown, reload deduplication, continuation allowance, another tab's independent pause, immediate leave, deletion and rule cleanup. External target-site content loading was not required; the browser's actual redirect and destination were checked. Desktop/mobile rendering had no horizontal overflow or page errors.

`scripts/web-smoke.cjs` uses an isolated browser profile and temporary loopback server. It verifies plan creation, the seven-day budget, timer reload recovery, early-end accounting, demo leave and timed continuation, JSON export, deletion and first-run reset. Desktop (1440px) and mobile (390px) screenshots were visually inspected. No page errors or horizontal overflow were observed.

Browser checks use a locally available Playwright-compatible runtime. Set PLAYWRIGHT_MODULE to that module location and CHROMIUM_PATH to the installed Chromium executable when running outside a normal Playwright installation. Test profiles/screenshots are excluded from release source.

## Android artifact
Native Java compiled against API 36. The SDK-only build produced a development-signed APK; zip alignment, signature verification and package metadata checks passed. Gradle native-library initialization failed in this environment. On a connected A059 phone running Android 17, the 0.4.0 Today and Activity screens displayed the vector navigation, real installed-app icons, and graphical usage panels. Portrait and landscape captures were inspected; a clipped landscape status action was fixed and recaptured fully visible, with the original rotation settings restored. With Usage Access off, the system-time field showed an unknown dash; after the user granted the permission, it displayed Android-reported selected-app totals and per-app bars (21 minutes YouTube and 15 minutes Instagram at the capture time). The permission remained on through the final update. The redesigned pause, 20-second countdown and floating island were visually inspected in the preceding build; a one-minute YouTube bypass returned to the pause after the real minute elapsed with YouTube foreground. Instagram feed swipes increased the island count, while two YouTube feed swipes did not, demonstrating app-dependent accessibility coverage. The APK remains experimental.

## Remaining limits
- No clinical, educational-outcome, usability-pilot or randomized-trial results.
- No shared backend, cross-device sync or measured whole-device usage.
- Extension browser tests do not establish coverage of every SPA, offline navigation, browser version, alarm timing or service-worker lifecycle combination.
- Private hosting access is separate from application data storage and may require the owner's ChatGPT sign-in.
- A successful deployment must be confirmed by the Sites service; the expected URL alone is not proof of publication.
