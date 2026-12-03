# FocusRamp agent rules

## Product contract
- Read PRODUCT.md, docs/PRD.md, and DESIGN.md before changing behavior.
- Serve adult students. Do not claim treatment, improved grades, or proven efficacy.
- Keep the runtime free of paid APIs, billing accounts, advertising, and tracking SDKs. Ask before adding a cost-bearing dependency.
- Require one online account sign-in before web and Chrome use, then preserve user-scoped offline operation. Never expose one account's local cache to another or silently attach legacy anonymous data. Keep platform measurements separate; cloud sync remains manual.
- Never present simulated activity as measured device/browser activity.
- Essential apps and emergency functions must remain accessible. Always offer an immediate exit from a pause and an explicit way to disable rules.
- Never collect third-party page/screen content, messages, keystrokes, full URLs, or browsing queries. Store aggregate counts/durations and explicitly entered FocusRamp settings/task names only.

## Engineering
- Keep code understandable and dependency-light. Use semantic HTML, keyboard navigation, visible focus, readable contrast, and reduced-motion support.
- Define calendar-day calculations explicitly and test exam boundaries, past dates, disabled ramp, and minimum budgets.
- Treat persisted data as untrusted; validate schemas/ranges and render user text with textContent.
- Test behavior appropriate to the change. Report device, browser, build, and deployment verification separately.
- No secrets, credentials, user exports, local SDK paths, or runtime data in Git. Browser, extension, and Android builds may embed only the validated Supabase `sb_publishable_` key, never `sb_secret_`.
- Never claim APK availability, browser enforcement, deployment, or trial results without direct verification.
- Native changes require real-device testing before release. Accessibility permission removal must fail open.

## Collaboration
- Parallel agents may own disjoint directories; announce ownership and coordinate shared contracts before editing.
- Integration owner runs combined tests, packages downloads, reviews limitations, and publishes.
- Do not overwrite another agent's work or change deployment identity.

## Skills
- Host the public static frontend on Vercel. Keep the former ChatGPT Site owner-only; do not publish it again unless the user explicitly changes this preference.
- Use Impeccable for interface work and document the visual system in DESIGN.md.
- Use Playwright or available computer-use tools for rendered browser QA.
- Use skill-creator only when reusable specialized instructions are needed; do not install unrelated skills.
- Project-specific procedures are in docs/DEVELOPMENT.md and docs/TEST-PLAN.md.
