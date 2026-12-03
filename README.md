# FocusRamp

An exam-aware focus planner for adult students, with a local-first web app, Chrome companion, and experimental Android app. The dashboard shows completed timer totals, streaks, a 12-week activity grid, and a browsable weekly chart. No paid API, database, analytics service, or application account is required.

## Run the web app

Install Node.js 22+ and run:

```sh
node scripts/serve.mjs
```

Open http://127.0.0.1:4173. The static app is in `dist/`; there is no dependency installation or build step. A configured Sites deployment is recorded in `.openai/hosting.json`; deployment verification is documented separately.

## What works where

| Platform | Scope | Limitations |
| --- | --- | --- |
| Web | Exam plan, budget ramp, study timer, local history, export/delete, labeled pause simulation | Cannot intercept other apps or browser tabs; timer time is not verified attention |
| Chrome extension | Supported-domain navigation pauses, deliberate continue/leave, timed allowance, optional page grayscale, slowed scrolling, supported click delay, local scroll-burst and decision counts | Unpacked installation; page effects can vary by website; granted minutes are not measured browsing time; not all SPA/offline navigation is covered |
| Android prototype | Selected-app pause gate, app icons, local exam guidance, charts, scroll-event counts and optional Android-reported app time | Experimental sideloaded APK; accessibility and optional Usage Access require separate user grants; scroll events are not Reel counts and FocusRamp's own guided time is an estimate |

These platforms keep separate local stores. Optional AWS sync source is available for a personal vault, but no AWS account or live backend is connected yet, and the published Android APK does not include sync. See [cloud/README.md](cloud/README.md). No efficacy study has been conducted.

## Install companions

- Chrome: see [extension/README.md](extension/README.md); load the extension directory unpacked, or extract `dist/downloads/focusramp-extension.zip` after packaging.
- Android: read [android/README.md](android/README.md) and the physical-device checklist before using the experimental `dist/downloads/focusramp-experimental.apk`. One-device testing does not establish reliable interception across phones or app versions.
- Optional cloud sync: [AWS setup, cost boundary, and verification](cloud/README.md). Local use needs no cloud account.

## Project guide

- [Agent rules](AGENTS.md) and [product context](PRODUCT.md)
- [Current PRD](docs/PRD.md) and [original brief](docs/PRD-original.md)
- [Architecture decisions](docs/ARCHITECTURE.md), [privacy](docs/PRIVACY.md), [design](DESIGN.md)
- [Development and skills](docs/DEVELOPMENT.md), [test plan](docs/TEST-PLAN.md), [verification](docs/VERIFICATION.md)
- [Roadmap](docs/ROADMAP.md), [demo and selection brief](docs/DEMO.md)

## Cost and release boundaries

The code uses no paid runtime services. Local operation is independent of third-party hosting. Hosted access depends on the chosen provider/account entitlement; perpetual free hosting or free app-store publication is not promised. Existing Sites audience settings remain private unless explicitly changed.

Do not claim medical benefit, improved grades, cross-device coverage, or research outcomes. See the verification record for exactly what has been tested.
