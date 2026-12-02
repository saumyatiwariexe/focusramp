# FocusRamp Android experimental prototype

Android 8+ native Java application. No server, account, Internet permission, analytics SDK, or third-party runtime dependencies. The app uses Android Views and local SharedPreferences. This is an experimental APK, not a Play Store release.

## Implemented

- Adult self-attestation and explicit accessibility-use disclosure/consent.
- Local exam date, editable usual/exam budgets, optional 14-day linear budget suggestion.
- Explicit selection of YouTube, Instagram, and Reddit; no arbitrary package entry. All other apps are outside the target allowlist.
- Voluntary 10-second accessibility-overlay pause, immediate Home exit, 1/15-minute bypass and day bypass. Turning off the service always remains available in Android Settings.
- Daily counts of pauses shown, continued choices and leave choices; local JSON export and deletion.
- No screen-node retrieval, gesture injection, screen text, URLs or content collection. No usage-time measurement, scroll counting or budget enforcement.

Instagram includes its own messaging features; users needing those without interruption must leave Instagram unselected. Cross-app interception cannot promise to distinguish a feed from every essential in-app function. Bypasses are held in service memory and reset on service restart. Daily bypass is persisted. Bypass expiry is evaluated on the next window-state event, not a continuous usage timer. Some OS window events dismiss the overlay deliberately: the prototype fails open.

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

The SDK-only build and APK signature verification passed in the development environment; nine budget checks passed. Gradle was blocked by native-platform.dll initialization. No device runtime validation was possible: the ADB daemon could not start. Do not equate APK compilation with verified interception behavior.

Install the experimental APK only on a consenting adult's test device. Open it, review the disclosure, choose apps, save, then use its Accessibility Settings button to enable FocusRamp. Android may require the user to allow restricted settings for a sideloaded app. Do not automate or bypass that OS consent. You can disable FocusRamp in Android Accessibility Settings or uninstall it at any time.

Before any real pilot, test: selected/unselected apps; app-to-app and Home transitions; incoming calls; SMS/maps/UPI; notification shade; screen lock; rotation; large fonts/TalkBack; 1/15-minute bypass and service restart; exam/date boundary; export; deletion while pause is visible; permission revocation. Record device/OS and results. Do not claim reliable essential-app handling or effectiveness until this matrix passes.
