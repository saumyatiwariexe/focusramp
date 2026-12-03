# FocusRamp

FocusRamp helps adults make distracting app and site visits deliberate while preparing for an exam. Set your own allowance, see how it changes toward exam day, and use a study timer. The current web dashboard opens without an account.

**Submit and try:** [Public landing page](https://focusramp.vercel.app/) | [Open the dashboard](https://focusramp.vercel.app/app.html) | [GitHub release: Android APK and Chrome ZIP](https://github.com/saumyatiwariexe/focusramp/releases/tag/submission-v0.6.0)

## What to show in 90 seconds

1. In the [web dashboard](https://focusramp.vercel.app/app.html), choose an exam date and preview the daily allowance ramp.
2. Start a focus timer; the completed-session chart and history show recorded study time, not verified attention.
3. Try the labeled pause simulation and choose to leave or continue. Its events are separate from study progress.
4. On Android, show selected app icons, today's activity, and the optional pause intervention. The Android build is an experimental sideload that needs Accessibility permission.

See the [demo script](docs/DEMO.md), [verification record](docs/VERIFICATION.md), and [privacy and measurement limits](docs/PRIVACY.md).

## Platforms

| Platform | Available behavior | Boundary |
| --- | --- | --- |
| Web | Exam plan, allowance ramp, focus timer, charts, export and deletion, pause simulation | Cannot intercept other apps or browser tabs; a timer does not verify attention |
| Chrome extension | Supported-domain pause gates, deliberate continue/leave, temporary allowance, optional page effects and local event counts | Unpacked installation; website behavior and alarm timing vary; granted minutes are not measured browsing time |
| Android | Selected-app pause, installed-app icons, scroll-event count, guided-time charts, optional Android Usage Access and interventions | Experimental APK; permissions require user grants; scroll events are not Reel counts |

Each platform has its own local data. The public web app does not require sign-up. Supabase account sync is optional and manually triggered; the database is configured, but public Google sign-in and two-account acceptance testing are pending. The distributed Android build has no cloud sync. No study has established an effect on grades or well-being.

## Gemini prototype

A separate, unmerged [Gemini insights prototype](https://github.com/saumyatiwariexe/focusramp/tree/feature/account-login-gemini-insights) explores optional study suggestions from a user-approved seven-day aggregate snapshot. It does not continuously watch the device or change intervention settings. Gemini is not active in the submitted web, extension, or Android builds; the prototype still needs provider setup and real-account testing.

## Run from source

Install Node.js 22+ and run `node scripts/serve.mjs`, then open `http://127.0.0.1:4173`. The static frontend is in `dist/`. Vercel builds it with `node scripts/build-vercel.mjs`; see [deployment instructions](docs/VERCEL.md).

For the Chrome extension, follow [unpacked installation](extension/README.md). For Android, follow [setup and permissions](android/README.md) and read the [demo release notes](docs/releases/v0.6.0-demo.md). The previous Android 0.5.1 GitHub prerelease remains a historical verified artifact; the current downloadable 0.6.0 demo build is separately labeled experimental.

## Project records

- [Product contract](PRODUCT.md), [requirements](docs/PRD.md), [interface system](DESIGN.md), and [architecture](docs/ARCHITECTURE.md)
- [Verification](docs/VERIFICATION.md), [test plan](docs/TEST-PLAN.md), [roadmap](docs/ROADMAP.md), and [original brief](docs/PRD-original.md)
- [MIT license](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md)

FocusRamp is a voluntary tool for adults. Its interventions can be left or disabled, and essential device functions remain available. Hosted and store services have their own changing free-tier limits; a permanent zero-cost deployment is not promised.
