# FocusRamp

FocusRamp helps adults make distracting app and site visits deliberate while preparing for an exam. Choose a daily allowance, see how it changes toward exam day, and track study sessions. The web dashboard opens without an account.

**Try FocusRamp:** [Live site](https://focusramp.vercel.app/) Â· [Web dashboard](https://focusramp.vercel.app/app.html) Â· [Android APK and Chrome extension release](https://github.com/saumyatiwariexe/focusramp/releases/tag/submission-v0.6.2)

## What it does

| Platform | Experience |
| --- | --- |
| Web | Exam plan, allowance ramp, focus timer, activity charts, local export and deletion, and a clearly labeled pause simulation |
| Chrome extension | Supported-site pause gates, deliberate continue/leave, temporary allowances, optional page effects, and local event counts |
| Android | Selected-app pauses, installed-app icons, system-reported usage with permission, scroll-event count, touch delay, grayscale on supported test devices, and an optional adaptive intensity control |

The platforms keep separate local data. Web timer minutes measure elapsed sessions, not attention. Android scroll events are not verified Reel or Short counts. Browser and Android permissions must be granted by the user. The extension is installed unpacked; the Android APK is sideloaded. See the [release notes](docs/releases/v0.6.2-demo.md) for installation, tested behavior, and limits.

## AI and adaptive intensity

On Android, the user sets an allowance for selected apps. Once that allowance is exceeded, an optional Gemini-powered control uses a bounded summary of usage and intervention events to choose an intensity level. The level adjusts the gradual intervention ramp; the user can turn the control or interventions off. The Gemini key stays on the server. If the AI request is unavailable, Android uses its local ramp. No screen content, messages, URLs, or touch paths are sent to Gemini.

The [AI architecture and decision limits](docs/GEMINI-INTENSITY.md), [privacy notes](docs/PRIVACY.md), and [verification record](docs/VERIFICATION.md) explain exactly what the app sends and what has been tested. A separate [Gemini study suggestions branch](https://github.com/saumyatiwariexe/focusramp/tree/feature/account-login-gemini-insights) is source for a different feature; it is not part of this release.

The Android AI path passed mocked validation and fallback checks. The live Gemini endpoint returned a bounded level for synthetic usage totals. A full phone intervention run is still pending.

## Show it in 90 seconds

1. Open the [dashboard](https://focusramp.vercel.app/app.html), choose an exam date, and preview the daily allowance.
2. Start a focus timer and show the activity chart. Run the labeled pause simulation and choose to leave or continue.
3. On Android, select apps, show today's usage and scroll events, and demonstrate the voluntary pause and gradual interventions with the required permissions enabled.
4. Show the Chrome extension's supported-site gate and its continue/leave choices.

Use the [demo script](docs/DEMO.md) and [verification record](docs/VERIFICATION.md) to distinguish live behavior from a simulated flow.

## Run from source

Install Node.js 22+ and run `node scripts/serve.mjs`, then open `http://127.0.0.1:4173`. The static frontend is in `dist/`. Vercel builds it with `node scripts/build-vercel.mjs`; see [deployment instructions](docs/VERCEL.md).

For Chrome, follow [unpacked installation](extension/README.md). For Android, follow [setup and permissions](android/README.md) and read the [0.6.2 release notes](docs/releases/v0.6.2-demo.md).

## Project records

- [Product contract](PRODUCT.md), [requirements](docs/PRD.md), [interface system](DESIGN.md), and [architecture](docs/ARCHITECTURE.md)
- [Verification](docs/VERIFICATION.md), [test plan](docs/TEST-PLAN.md), [roadmap](docs/ROADMAP.md), and [original brief](docs/PRD-original.md)
- [MIT license](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md)

FocusRamp is a voluntary tool for adults. Interventions can be left or disabled, and essential device functions remain available. An effect on grades or well-being has not been established. Hosted and AI services have changing free-tier limits; a permanent zero-cost deployment is not promised.
