# FocusRamp

An exam-aware focus planner for adults, with a [public web app](https://focusramp.vercel.app/), Chrome companion, and experimental Android app. Set an exam goal, start a focus timer, and see completed sessions in a graphical dashboard. The current local tools work without signing in.

<p align="center">
  <img src="docs/assets/focusramp-dashboard-example.png" width="390" alt="FocusRamp mobile dashboard showing a study activity grid, weekly bar chart, focus timer, and exam plan with synthetic example data">
</p>

<p align="center"><em>Actual web app capture with synthetic example activity. No personal phone data is shown.</em></p>

## Run the web app

Install Node.js 22+ and run:

```sh
node scripts/serve.mjs
```

Open http://127.0.0.1:4173. The static app is in `dist/`. The live frontend is at [focusramp.vercel.app](https://focusramp.vercel.app/). Vercel builds a deployable copy in `build/` with the correct public domain in SEO metadata; see [Vercel deployment](docs/VERCEL.md).

## What works where

| Platform | Scope | Limitations |
| --- | --- | --- |
| Web | Exam plan, budget ramp, study timer, local history, export/delete, labeled pause simulation | Cannot intercept other apps or browser tabs; timer time is not verified attention |
| Chrome extension | Supported-domain navigation pauses, deliberate continue/leave, timed allowance, optional page grayscale, slowed scrolling, supported click delay, local scroll-burst and decision counts | Unpacked installation; page effects can vary by website; granted minutes are not measured browsing time; not all SPA/offline navigation is covered |
| Android prototype | Selected-app pause gate, app icons, local exam guidance, charts, scroll-event counts and optional Android-reported app time | Experimental sideloaded APK; accessibility and optional Usage Access require separate user grants; scroll events are not Reel counts and FocusRamp's own guided time is an estimate |

These platforms currently keep separate local stores. Optional per-user Supabase account sync is being implemented and is **not live yet**; the published Android APK does not include sync. No efficacy study has been conducted.

## Install companions

- Chrome: see [extension/README.md](extension/README.md) to load the extension directory unpacked. The store candidate is still being verified.
- Android: read [android/README.md](android/README.md) and the physical-device checklist before using the experimental `dist/downloads/focusramp-experimental.apk`. One-device testing does not establish reliable interception across phones or app versions.
- Planned cloud sync: per-user Supabase accounts. Local use needs no cloud account; see [cloud setup](supabase/README.md) for implementation status.

## Project guide

- [Agent rules](AGENTS.md) and [product context](PRODUCT.md)
- [Current PRD](docs/PRD.md) and [original brief](docs/PRD-original.md)
- [Architecture decisions](docs/ARCHITECTURE.md), [privacy](docs/PRIVACY.md), [design](DESIGN.md)
- [Development and skills](docs/DEVELOPMENT.md), [test plan](docs/TEST-PLAN.md), [verification](docs/VERIFICATION.md)
- [Roadmap](docs/ROADMAP.md), [demo and selection brief](docs/DEMO.md)
- [MIT license](LICENSE), [third-party notices](THIRD_PARTY_NOTICES.md), and [preview release draft](docs/releases/v0.5.1-preview.md)

## Cost and release boundaries

Local operation is independent of third-party hosting. Hosted access and planned account sync depend on the providers' free-tier terms; perpetual free hosting or free app-store publication is not promised.

Do not claim medical benefit, improved grades, cross-device coverage, or research outcomes. See the verification record for exactly what has been tested.
