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
6. Sideloaded native Android app with graphical navigation, installed-app icons, optional system Usage Access for per-app foreground time, selected-app interventions, and explicit build/device verification status.
7. Optional Gemini-selected intervention intensity after the Android daily allowance, with bounded aggregate input, server-side key, capped output, and local fallback.

## Deferred
Production-ready cross-device sync, group comparisons, attention tests, research-grade background monitoring, and randomized efficacy claims. The Supabase project and owner-only row policies are present, but public Google sign-in and a live two-account acceptance test remain pending. Android 0.6.1 has an opt-in single-finger touch delay and development-only automatic grayscale, with exact-device evidence recorded in verification. It counts deduplicated scroll events from selected apps but cannot reliably identify Reels or Shorts. It does not access Digital Wellbeing's private records; separate user-granted Usage Access supplies Android foreground-time statistics. Gemini intensity is opt-in and limited to choosing a capped level; it does not infer attention or academic outcomes.

## Acceptance
- A new visitor can create a plan, inspect its ramp, run a timer, and try a pause without signing up to an application backend.
- Past exams cannot silently keep intensifying rules.
- The UI explains exactly which activity it can observe.
- Export and deletion work locally without server dependency.
- Extension installation and permissions are documented, with no store-publication claim.
- Native accessibility interventions are never described as production-ready without build and physical-device evidence.

## Measurement
Web: completed/interrupted self-run focus sessions and separately marked simulation decisions. Extension: observed gate decisions and granted allowance; neither means measured screen time. Attempted opens must not be confused with continuations. Report missing observation as unknown, not zero. No fake baseline trends or efficacy results.

## Evaluation
First perform usability interviews and a feasibility pilot. A later controlled study needs prespecified endpoints, exposure/observation definitions, missing-data rules, consent, and an adequately justified sample. Do not infer clinical or academic outcomes from a short pilot.
