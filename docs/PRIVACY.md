# Data and privacy

Local use has no analytics backend or required application account. The website stores plans and timer/demo history in this browser's local storage. The extension uses separate Chrome local storage. Android uses separate app-private preferences. The Supabase project is configured for optional account sync, but public sign-in acceptance remains pending. Sync uploads only after the user presses Sync now: shared exam settings and daily aggregate counts, separated by platform and device. The Android demo APK has no sync capability.

Store only settings and aggregate activity needed for visible features. Never collect screen/page content, messages, keyboard input, or full destination URLs. Site choices are a fixed set of supported domains. User-entered exam names are private local settings.

On Android, optional Usage Access reads system-reported foreground time for selected app package names when the Today screen opens. This is a separate Android permission, granted in Settings. The queried usage stays on the phone and is not copied to FocusRamp preferences or exported. Without access, the UI shows unknown phone time rather than a fabricated zero. FocusRamp does not read Digital Wellbeing's private database.

Android's optional Gemini intensity control makes a server request after the selected-app allowance is exceeded. The request contains a bounded one-day summary: selected-app minutes, allowance and overage minutes, scroll-event count, and pause/continue/leave counts. It does not contain app names or package names, screen content, messages, destination URLs, or touch paths. FocusRamp's Vercel function sends the summary to Google Gemini and returns a capped intensity level; the API key stays on the server. The control is off until the user enables it, can be switched off, and falls back to the local ramp when the request fails or the service quota is exhausted. Server and Google processing are subject to their own terms and retention rules. Data sent through Google's free Gemini tier may be used to improve Google's products; users should read the provider terms before enabling this option.

The hosting provider necessarily handles web requests and may require sign-in for private hosting. That is distinct from FocusRamp uploading usage data. Avoid claiming that deployment itself creates no network traffic.

Export creates a local file containing the user's settings/history; users choose where it goes. Android exports exclude cloud connection credentials. Local deletion affects the current platform's FocusRamp storage, not downloaded exports, other devices, other platforms, account records, or hosting-provider logs. Cloud deletion is a separate explicit operation that removes uploaded records without erasing local history. Clearing browser/app data removes local records and locally stored sign-in sessions.

18+ self-attestation is a prototype eligibility gate, not verified age assurance. Obtain separate consent before any research collection. Accessibility permission explanations must describe what the Android prototype actually does. Do not label it a disability accessibility tool unless that is genuinely its primary purpose and eligibility is established.

No treatment, diagnostic, or grades claims. Legal compliance and store approval are not established by this document.
