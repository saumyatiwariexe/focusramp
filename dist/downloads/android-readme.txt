# FocusRamp Android experimental prototype

Android 8+ native Java application. The currently published 0.5.1 APK has no cloud sync. New source includes optional per-user Supabase sync and an Internet permission, but it has only been compiled; a connected-phone acceptance test is required before an updated APK can be distributed. No account, analytics SDK, or third-party runtime dependency is required for local use. The app uses Android Views and local SharedPreferences. This is an experimental APK, not a Play Store release.

## Implemented

- Adult self-attestation and explicit accessibility-use disclosure/consent.
- Local exam date, editable usual/exam budgets, optional 14-day linear budget. Foreground selected-app time is estimated from app-window changes; reaching the daily budget shows another voluntary pause.
- Detects installed supported apps (YouTube, Instagram, Reddit, Facebook, X, TikTok) and suggests them in setup. The user reviews the selection before saving; no arbitrary package entry. All other apps are outside the target allowlist.
- Voluntary 10-second accessibility-overlay pause, increasing to 20 seconds once the daily guide is reached; immediate Home exit, 1/15-minute bypass and day bypass. Turning off the service always remains available in Android Settings.
- Android scroll-event counts for selected apps, with a small floating count while one is foreground. These are deduplicated events, not reliable Reel/Short counts; app coverage varies. On the A059 test phone, Instagram feed swipes registered while YouTube feed swipes did not.
- Optional 350 ms touch delay in selected apps after a pause is continued. A full-screen accessibility overlay catches one-finger taps and swipes, waits, then replays them through Android's gesture API; swipes replay about 30% slower. The floating pill has an immediate **Off** button. Multi-touch or a failed replay turns this feature off. Touch paths exist only while a gesture is being replayed; coordinates are not saved or logged.
- Optional automatic grayscale experiment for selected apps if a developer grants `WRITE_SECURE_SETTINGS` over ADB. FocusRamp records and restores the previous Android color-correction values on app exit, screen off, or accessibility-service stop. An ordinary installed APK cannot obtain this permission.
- Optional Android Usage Access shows system-reported foreground minutes for selected apps on Today. These values are queried on-device and kept separate from FocusRamp's pause-time estimate and scroll counts. Digital Wellbeing does not provide FocusRamp direct access to its private records. Without Usage Access, phone-time values show as unknown, not zero. Accessibility package-only activity events restore effects after Recent Apps; if Android omits those events, effects can reattach on the next selected-app click or scroll.
- Graphical Today and Activity screens with vector navigation, real installed-app icons, daily progress, seven-day charts, a four-week activity grid, app-level scroll counts, and Android-reported foreground-time bars when Usage Access is granted. Local JSON export and deletion remain available.
- No screen-node retrieval, screen text, URLs or content collection. Gesture injection is used only for the opt-in touch delay. No hard blocking.

Instagram includes its own messaging features; users needing those without interruption must leave Instagram unselected. Cross-app interception cannot promise to distinguish a feed from every essential in-app function. Bypasses are held in service memory and reset on service restart. Daily bypass and completed foreground time are persisted. Bypass expiry and budget crossing use scheduled callbacks while a selected app stays foreground; Android may stop the service or delay callbacks. Some OS window events dismiss the overlay deliberately: the prototype fails open. This is an estimated timer, not a precise system usage report.

Systemwide automatic grayscale is not available to an ordinary third-party Android app. The Plan screen opens Android Accessibility settings so the user can set up the system grayscale shortcut. For a consenting USB test device only, a developer can run `adb shell pm grant app.focusramp android.permission.WRITE_SECURE_SETTINGS`, then turn on **Automatically gray selected apps** in Plan and save. This grant is broad: Android allows the app to change secure settings beyond color correction, although FocusRamp only changes color correction. Revoke it with `adb shell pm revoke app.focusramp android.permission.WRITE_SECURE_SETTINGS` after turning the switch off and restoring colors in the app. If the service crashes while grayscale is active, reopen FocusRamp or use Android's Color correction settings to restore the display. There is no screen capture or content inspection.

## Build

Open this directory in Android Studio with Android SDK 36, build tools 36.0.0, JDK 17+ and Gradle 9.3.1. The Gradle project uses AGP 9.2.1. No wrapper binary is bundled; use an installed compatible Gradle or Android Studio. Standard command: `gradle assembleDebug`.

On Windows an SDK-only fallback avoids Gradle dependency downloads:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\build-local.ps1 -Sdk 'YOUR_ANDROID_SDK' -Jdk 'YOUR_JDK'
```

The fallback compiles Java, dexes, packages resources, aligns the APK and applies a disposable development signature. Its output is `app/build/sdk-local/focusramp-experimental.apk`. The development key stays in ignored build output. This key is unsuitable for a store release.

Budget logic checks can run with the JDK:

```powershell
javac -d app/build/test-classes app/src/main/java/app/focusramp/RampBudget.java tests/RampBudgetTest.java
java -cp app/build/test-classes RampBudgetTest
```

## Verification and install

The SDK-only build and APK signature verification passed in the development environment; nine budget checks passed. Gradle was blocked by native-platform.dll initialization. On a connected A059 phone running Android 17, the redesigned Today and Activity screens showed the vector navigation and installed YouTube/Instagram icons. With Usage Access off, phone-time values showed as unknown; after the user granted it, Android reported selected-app minutes and per-app bars. Accessibility stayed enabled after the APK update. Earlier device tests inspected portrait and landscape layouts, installed-app suggestions, the revised accessibility overlay, and a real 1-minute bypass that returned to the pause with YouTube foreground. Instagram scrolls registered while two YouTube feed swipes did not. Android 1.3 font scale was inspected and restored afterward. The new A059 test verified a continued Instagram pause, delayed swipe and tap replay, the floating Off control, and grayscale setting changing from `0/null` to `1/0` during Instagram and back to `0/null` on returning to FocusRamp. A Recent Apps switch initially made all effects disappear; the 0.5.1 package-event recovery restored the pause and, during an active allowance, the touch pill and grayscale. Keyboard, multi-touch, calls, screen lock, other devices, and service-crash restoration remain unverified. This is one-device verification, not a reliability claim across Android versions.

Install the experimental APK only on a consenting adult's test device. Open it, review the disclosure, choose apps, save, then use its Accessibility Settings button to enable FocusRamp. Android may require the user to allow restricted settings for a sideloaded app. Do not automate or bypass that OS consent. You can disable FocusRamp in Android Accessibility Settings or uninstall it at any time.

To show phone usage, tap **Enable screen time** on Today and grant FocusRamp Usage Access in Android Settings. This permission is optional; pauses and scroll counting use accessibility separately. Revoking Usage Access hides phone-time numbers. If the floating counter disappears, check that **FocusRamp pause** is still enabled in Android Accessibility Settings and its optional accessibility shortcut has not toggled the service off.

Before any real pilot, test: selected/unselected apps; app-to-app and Home transitions; incoming calls; SMS/maps/UPI; notification shade; screen lock; rotation; large fonts/TalkBack; 1/15-minute bypass and service restart; exam/date boundary; export; deletion while pause is visible; permission revocation. Record device/OS and results. Do not claim reliable essential-app handling or effectiveness until this matrix passes.
