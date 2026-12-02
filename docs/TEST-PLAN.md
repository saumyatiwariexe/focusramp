# Verification plan

## Web
- Onboarding and eligibility; invalid settings rejected with actionable messages.
- Budget boundaries, date arithmetic across month/year/DST boundaries, past exams, disabled ramp.
- Timer start/pause/end/reload; no duplicate completion; canceled time not misrepresented as completed focus.
- Pause simulation early continuation disabled, exit always available, keyboard escape handling, separated metrics.
- Export parseable; deletion removes only FocusRamp state and resets the UI.
- Desktop and narrow mobile layout, keyboard focus, label associations, contrast, reduced motion, no console errors.
- Storage denial/corruption handled without an application crash.

## Extension
See extension/README.md and extension/tests. Verify actual browser interception, continuation without loops, service worker restart, rule disable/delete, alarm expiry, and multiple tabs. Document unsupported SPA/offline navigation instead of assuming coverage.

## Android
Compile and then test on a physical phone: target app switching, accessibility and Usage Access grants/revocation, unknown versus reported phone time, process restart, back/home, keyboard, essential apps, consent, disabling rules, app icons, and navigation at portrait, landscape and large text sizes. Native source inspection does not replace these checks.
For touch delay, test a single tap and swipe, the floating Off control, an unsupported multi-touch gesture, keyboard entry, Home/system navigation, service removal, and expiry while a gesture is pending. For the development grayscale mode, record the original secure values, verify selected-app activation and restoration on app exit, screen off, and service removal; verify an ordinary install without the ADB grant leaves colors alone.

## Reporting
Record exact commands and results in docs/VERIFICATION.md. Mark unavailable tests unverified. Never equate a successful static deployment with native or extension functionality.
