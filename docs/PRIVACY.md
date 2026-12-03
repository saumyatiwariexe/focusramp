# Data and privacy

Web and Chrome require an initial Supabase account sign-in. Each keeps that user's plan and activity in separate local storage for offline use after login. The currently published Android 0.5.1 APK has separate app-private local preferences and no cloud capability. Supabase stores account email and authentication events. Pressing Sync now uploads shared exam settings and daily aggregate counts, separated by platform and device; detailed activity is not automatically uploaded. Existing anonymous local data is not attached to an account without an explicit import action.

Store only settings and aggregate activity needed for visible features. Never collect screen/page content, messages, keyboard input, or full destination URLs. Site choices are a fixed set of supported domains. User-entered exam names are private local settings.

AI suggestions are optional and run only after a signed-in adult presses **Get suggestions**. The server verifies the account, applies a per-account request limit, and sends a bounded snapshot of the last seven days of completed web timer totals and exam budget settings to Google Gemini. Users can separately include available synced Android and extension aggregate totals. Task names, exam names, emails, user IDs, page content, and browsing URLs are excluded. The response is saved in that account's local browser cache until cleared; the AI does not continuously monitor the device or change settings. Google's free-tier terms may allow submitted data to improve its products, so the UI asks for explicit consent for each request. Availability depends on the provider's free-tier region and quota rules.

On Android, optional Usage Access reads system-reported foreground time for selected app package names when the Today screen opens. This is a separate Android permission, granted in Settings. The queried usage stays on the phone and is not copied to FocusRamp preferences or exported. Without access, the UI shows unknown phone time rather than a fabricated zero. FocusRamp does not read Digital Wellbeing's private database.

The hosting provider necessarily handles web requests and may require sign-in for private hosting. That is distinct from FocusRamp uploading usage data. Avoid claiming that deployment itself creates no network traffic.

Export creates a local file containing the user's settings/history; users choose where it goes. Android exports exclude cloud connection credentials. Local deletion affects the current platform's FocusRamp storage, not downloaded exports, other devices, other platforms, account records, or hosting-provider logs. Cloud deletion is a separate explicit operation that removes uploaded records without erasing local history. Clearing browser/app data removes local records and locally stored sign-in sessions.

18+ self-attestation is a prototype eligibility gate, not verified age assurance. Obtain separate consent before any research collection. Accessibility permission explanations must describe what the Android prototype actually does. Do not label it a disability accessibility tool unless that is genuinely its primary purpose and eligibility is established.

No treatment, diagnostic, or grades claims. Legal compliance and store approval are not established by this document.
