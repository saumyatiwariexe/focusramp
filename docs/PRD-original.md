# PRD: FocusRamp (working title)

**Status:** Draft v1 | **Platform:** Android app + Chrome extension + web dashboard

## 1. Problem
Young people lose study time and focus to habitual scrolling on short-form and feed apps. India's Economic Survey 2025-26 flagged digital addiction as a rising challenge. Existing tools (dashboards, fixed time limits) are easy to override, ignore the student's exam calendar, and miss browser use, which is the common workaround when an app is limited.

## 2. Product summary
A mobile app and browser extension that add gradual friction to user-chosen apps and sites, tighten automatically as the user's exam dates approach, and show progress on one shared dashboard with optional small-group comparison.

## 3. Goals and non-goals
**Goals**
- Reduce app opens and scroll counts on user-chosen apps/sites.
- Keep the tool acceptable: users can always exit, and essential functions are never degraded.
- Produce measurable results from a randomized trial.

**Non-goals**
- No claims of treating addiction or improving grades.
- No iOS support in v1 (OS restrictions on intercepting other apps).
- No global leaderboard, no content collection.

## 4. Target users
College students (18+ for v1) who want to reduce scrolling. Secondary: hostel floors, classes, and clubs.

## 5. Scope
**MVP (must build, in order)**
1. Android friction engine (FR1-FR5)
2. Chrome extension: logging and pause-on-open (FR6)
3. Shared dashboard (FR7)
4. Group comparison (FR8)

**Later:** adaptive timing, exam-aware rule tuning, attention test library.

## 6. Functional requirements
| ID | Requirement |
|----|-------------|
| FR1 | User selects target apps, sets a daily budget, and enters exam dates. |
| FR2 | **Pause at open:** opening a target app shows a 10-second delay, an "what for / how long?" prompt, and a one-tap exit. |
| FR3 | **Progressive friction after budget:** tap delay, then tap shift, then slower scrolling, increasing with each touch up to a user-set maximum. Color fades toward grayscale as the budget is approached. |
| FR4 | **Always-visible exit:** "1 more minute", "15 more minutes", or "cancel today's limit". |
| FR5 | **Exam ramp:** friction strength and budget tighten automatically as exam dates approach; user can edit or disable. |
| FR5a | **Exemptions:** calls, messages, maps, UPI/payments, emergency, and user-defined essentials are never delayed. |
| FR6 | Extension applies the pause-on-open to chosen sites (e.g., YouTube Shorts, Instagram web) and logs scroll count and time. |
| FR7 | Dashboard (web + app) shows scroll count, time spent, app opens, and change vs. the user's own baseline ("improving" / "slipping"). |
| FR8 | Optional groups (hostel, class, club): user-chosen, pseudonymous, showing anonymous percentile and consistency tiers (Bronze/Silver/Gold = weeks meeting own goal). No ranked name list. |
| FR9 | 2-minute sustained-attention test before and after the trial period. |
| FR10 | Account export and one-tap data deletion. |

## 7. Data and privacy
- Store counts and durations only, never screen content, messages, or URLs beyond domain.
- Pseudonymous IDs in groups; explicit consent before any group data sharing.
- Verify user is 18+ at signup; if minors are in scope later, parental consent per India's data protection law (confirm with legal advice).
- Android accessibility/overlay permissions must be explained in plain language at onboarding.

## 8. Success metrics (trial)
- **Primary:** change in app opens per day on target apps, friction group vs. control.
- **Secondary:** daily time on target apps; scroll count; attention-test score change; week-2 retention (users still active).
- **Guardrails:** uninstall rate, "cancel today's limit" rate, user-reported frustration (1-5).

**Trial design:** randomize participants into friction vs. no-friction (monitoring only). Pre-register metrics before starting. Claim only short-term behavior change.

## 9. Evidence anchors
- Pause + dismiss option before opening apps reduced app openings in a six-week field study (one sec, PNAS 2023).
- Gradual input friction beat hard lockouts on usage and acceptance (InteractOut, CHI 2024).
- Grayscale reduced screen time in a one-week study (SAGE 2023).
- Social-comparison feedback modestly reduced problematic phone use in a 305-adolescent RCT.

## 10. Risks and mitigations
| Risk | Mitigation |
|------|------------|
| Users read lag as a bug and uninstall | Always disclose, visible exit, user-set strength |
| Habituation, effects fade | Rotate prompts, escalate gradually |
| Play Store limits on accessibility use | Sideload APK for workshop; review policy before release |
| Leaderboard demotivates heavy users | Improvement-based tiers, small chosen groups |
| Scope too large | Strict build order, cut from the bottom |
| Gaming/cheating metrics | Cross-device totals; don't rank absolute minutes |

## 11. Build plan (workshop)
1. Android pause + budget + exemptions
2. Gradual friction + grayscale
3. Extension logging + pause, sync to backend
4. Dashboard
5. Group comparison and exam ramp (stretch)
6. Trial run and results slide

## 12. Open questions
- Which target apps/sites are in the first trial?
- What daily budget defaults suit exam vs. non-exam weeks?
- Which free-tier backend for sync?
- Is the participant pool all 18+?