# FocusRamp

FocusRamp helps adult college students interrupt automatic scrolling and prepare for exams with adjustable focus boundaries.

## Audience and job
Students aged 18+ who voluntarily want more deliberate study time. The user sets an exam date and their own budgets, previews the gradual ramp, and can leave or disable an intervention at any time.

## Platform and scope
The release includes a static web planner, focus timer, and clearly labeled intervention simulation; an unpacked Chrome extension with browser pause gates; and a sideloaded Android app with selected-app pauses, activity views, and gradual interventions. Android's optional Gemini control can choose a bounded intervention intensity from aggregate activity once the daily allowance is exceeded. Its server request and device behavior must be described with their verified scope. Local use requires no cloud account. A Supabase project and per-user database table are connected for optional, manually triggered sync of shared plans and daily aggregates; Google provider setup and real-account acceptance testing are still pending.

## Success
A trustworthy end-to-end experience with a reproducible demo, transparent measurements, and no paid runtime services. Product effectiveness remains unproven until a properly designed trial is completed.

## Non-goals
Treatment, grade prediction, personalized AI study coaching, groups, rankings, screen-content collection, hidden enforcement, hard lockouts, or claims to prevent all workarounds.

## Constraints
Two collaborators: the user and coding agents. No known competition rubric or deadline. Use static HTML/CSS/JavaScript for the web, Manifest V3 for Chrome, and dependency-free native Java Views for Android. Prefer free service tiers; hosted AI quotas and availability are external constraints. Local storage is device/profile-specific and can be cleared by the browser; exports are the user's backup. Hosting entitlement is separate from the application's architecture.
