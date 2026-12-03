# FocusRamp PRD v2

Status: implementation baseline, 2026-12-02. No competition or judging rubric identified.

## Problem and promise
Students can open distracting apps/sites automatically during study time. FocusRamp makes that decision deliberate and lets the student tighten their own boundaries as an exam approaches. This is a voluntary focus aid, not a treatment.

## First release
1. Adult self-attestation and concise local-data explanation.
2. Exam date, base/minimum daily distraction budget, and transparent exam ramp with disable/edit controls.
3. Web focus timer with reload recovery and actual timer history.
4. A clearly labeled web simulation of the pause-open interaction. Simulation metrics stay separate from actual focus sessions.
5. Chrome companion for selected supported domains, explicit continuation and leave choices, local event counts, export and deletion.
6. Native Android prototype with graphical navigation, installed-app icons, optional system Usage Access for per-app foreground time, and explicit feasibility/build/device verification status.
7. Optional, account-gated Gemini suggestions based on a user-approved snapshot of seven-day numeric activity totals and plan budgets. It does not continuously monitor activity or change intervention settings.

## Deferred
Automatic cross-device sync, group comparisons, attention tests, research-grade background monitoring, and randomized efficacy claims. Per-user Supabase sync is connected to a live project but remains a manual action; Google sign-in needs provider configuration and real-account acceptance testing. The updated Android APK requires a physical-device test. The Android prototype has an opt-in single-finger touch delay and a development-only automatic grayscale experiment. These remain outside a production readiness claim. It counts deduplicated scroll events from selected apps, but cannot reliably identify Reels or Shorts. It does not access Digital Wellbeing's private records; with separate user-granted Usage Access it can show Android foreground-time statistics.

## Acceptance
- A new visitor can sign in with Google, then create a plan, inspect its ramp, run a timer, and try a pause. Their account-scoped cached records remain available offline after this first login. Public email sign-up stays disabled until a custom email sender is configured.
- Past exams cannot silently keep intensifying rules.
- The UI explains exactly which activity it can observe.
- Export and deletion work locally without server dependency.
- Extension installation and permissions are documented, with no store-publication claim.
- Native accessibility interventions are never described as production-ready without build and physical-device evidence.

## Measurement
Web: completed/interrupted self-run focus sessions and separately marked simulation decisions. Extension: observed gate decisions and granted allowance; neither means measured screen time. Attempted opens must not be confused with continuations. Report missing observation as unknown, not zero. No fake baseline trends or efficacy results.

## Evaluation
First perform usability interviews and a feasibility pilot. A later controlled study needs prespecified endpoints, exposure/observation definitions, missing-data rules, consent, and an adequately justified sample. Do not infer clinical or academic outcomes from a short pilot.
