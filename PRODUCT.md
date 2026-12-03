# FocusRamp

FocusRamp helps adult college students interrupt automatic scrolling and prepare for exams with adjustable focus boundaries.

## Audience and job
Students aged 18+ who voluntarily want more deliberate study time. The user sets an exam date and their own budgets, previews the gradual ramp, and can leave or disable an intervention at any time.

## Platform and scope
The product is a static web planner, focus timer, and clearly labeled intervention simulation with a separate Chrome extension for browser pause gates. Web and Chrome require an initial Supabase account sign-in, then keep user-scoped local data for offline use. Manual sync uploads only the shared plan and daily aggregates. An experimental Android project investigates app-open gates; its build/device status must remain explicit. The currently downloadable Android 0.5.1 APK is local-only; login-first 0.6.0 source requires device testing before release.

## Success
A trustworthy end-to-end experience with a reproducible demo, transparent measurements, and no paid runtime services. Product effectiveness remains unproven until a properly designed trial is completed.

## Non-goals
Treatment, grade prediction, AI coaching, groups, rankings, screen-content collection, hidden enforcement, hard lockouts, or claims to prevent all workarounds.

## Constraints
Two collaborators: the user and coding agents. No known competition rubric or deadline. Use static HTML/CSS/JavaScript for the web, Manifest V3 for Chrome, and dependency-free native Java Views for the experimental Android build. No paid backend/API. Local storage is device/profile-specific and can be cleared by the browser; exports are the user's backup. Hosting entitlement is separate from the application's zero-service-cost architecture.
