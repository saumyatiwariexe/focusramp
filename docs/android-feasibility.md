# Android feasibility and release gate

Status: experimental native source and development APK, compiled and signature-verified; not device-tested or Play-reviewed.

The SDK installed on the development machine includes API 36/build tools 36.0.0. Native Java Views avoid a Compose/Kotlin dependency bootstrap. Gradle 9.3.1 with AGP 9.2.1 is configured, but Gradle failed to initialize native-platform.dll in this execution environment. The documented SDK-only fallback compiled and packaged the APK successfully. ADB failed to start its daemon, preventing runtime verification.

## Chosen implementation

An AccessibilityService receives window-state events, uses the package name to decide whether to show a voluntary accessibility overlay, and never reads node trees or event text. The manifest does not request Internet, usage stats, query-all-packages, system-alert-window, or gesture capabilities. It declares `canRetrieveWindowContent=false` and `isAccessibilityTool=false`. Only YouTube, Instagram and Reddit can be selected. System/essential apps are outside this fixed set. Instagram's own messages cannot be reliably separated from its feed, so the app discloses that limitation and recommends leaving it unselected when necessary.

The exam ramp is guidance: rounded linear interpolation from the usual budget at 14 days to the minimum on exam day; past exams restore the usual budget. There is no claim of automatic daily usage enforcement. The service pauses on observed target window entries and offers immediate escape/bypass. It fails open when an overlay cannot be added or another app/system window appears. It is not tamper-resistant and cannot cover every Android variant or app transition without device validation.

## Deliberately deferred

Tap shifting, slower scrolling, grayscale, reliable foreground-duration totals, scroll totals, cross-device sync, arbitrary target packages, and Play distribution. Gesture APIs do not by themselves prove that altering third-party app interaction is reliable or suitable. Grayscale is not assumed to be available to an ordinary third-party app.

## Required before a pilot

Pass the device matrix in `android/README.md`, including calls/payment transitions while the overlay is visible. Validate service lifecycle, battery/background behavior, large text and assistive technology. Confirm that consent withdrawal/deletion immediately stop pauses. Distinguish attempts from explicit continued/abandoned choices; a dismissed overlay is not counted as a deliberate abandoned opening. The sums need not match because an interruption may produce no choice.

## Distribution and cost

The current APK is a development-signed sideload artifact. The code and local operation use no paid service. Do not claim free Play Store publication or guaranteed approval. A public store release needs the applicable account/distribution requirements and an AccessibilityService declaration review; those are outside this prototype.

## Official references checked

- [AccessibilityService API](https://developer.android.com/reference/android/accessibilityservice/AccessibilityService): window-state events and accessibility overlays.
- [Create an accessibility service](https://developer.android.com/guide/topics/ui/accessibility/views/service): configuration and content-access capabilities.
- [Google Play AccessibilityService policy](https://support.google.com/googleplay/android-developer/answer/10964491): disclosure, consent and declaration requirements; FocusRamp must not identify itself as a disability-support accessibility tool.

Policy review is a release task, not a claim of approval.
