# Development

Use Node.js 22+ for the dependency-free local web tooling and tests. Run `node scripts/serve.mjs` from this repository and open the printed loopback URL. Do not open index.html through file:// because module/security behavior differs.

The web runtime lives in dist. Extension source lives in extension. Android source lives in android. Keep edits scoped when parallel agents work. The integration owner packages downloads only after source is stable, then validates and deploys the exact source commit.

## Skills in this workspace
Existing installed skills are sufficient; no additional paid integrations or global skill installation is required. Sites owns deployment mechanics; Impeccable owns interface design guidance; Playwright or supported computer-use tooling supplies browser QA. AGENTS.md contains portable project-specific rules so future agents do not depend on a particular user's absolute skill paths.

## Release
Run available Node tests, syntax checks, browser QA, and extension packaging. Follow the installed Sites skill with the existing manifest identity. Never put source-repository credentials in shell arguments, files, logs, or commits. Record remaining Android/extension verification gaps explicitly.
