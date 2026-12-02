# Architecture and decisions

## ADR 001: local-first static release
Accepted 2026-12-02. A static web app eliminates paid API/database dependencies and allows portable hosting. localStorage holds only this browser profile's plan and timer/demo records. Hosting access controls are independent from application storage. This tradeoff intentionally gives up automatic cross-device sync and account recovery.

## ADR 002: honest platform separation
The website cannot intercept Android apps or arbitrary browser navigation. It provides planning, a timer, and a labeled interaction simulation. The Chrome extension owns its permission-scoped interception and chrome.storage.local state. Android owns its own settings and permission lifecycle. There is no implied shared dashboard until a real import/sync contract exists.

## ADR 003: transparent deterministic rules
Exam rules must be inspectable and editable, without AI inference. Each platform documents the calculation it actually uses. Before sync is introduced, align rule formulas and schema versions with cross-platform fixtures.

## ADR 004: minimal observability
Collect only user-entered settings and local counts/durations. Browser continuation returns to a supported site's homepage rather than retaining a visited path/query. Granted time is not measured browsing time. No page content, keystrokes, screenshots, advertising IDs, or analytics SDKs.

## ADR 005: no app-store dependency for prototype
The Chrome companion is distributed as an unpacked extension ZIP. Native Android source is experimental until compilation and real-device QA pass. Sideloading is not evidence of Play policy compliance. Store submission is a separate future milestone.

## Deployment
The Sites manifest .openai/hosting.json holds the deployment identity; dist is the static output. Preserve audience and ID on updates. The repository remains runnable without Sites through the included Node static server. Platform subscription/hosting terms can change; do not promise perpetual third-party hosting for free.
