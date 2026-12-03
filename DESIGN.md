# FocusRamp interface

## Direction

A familiar progress dashboard inspired by coding-practice profiles: neutral charcoal navigation and text, white panels on a cool light-gray background, and green reserved for study activity. Dashboard is an Operate surface. Progress is visible first; setup, timer, companion tools, and settings are distinct tasks.

## Information hierarchy

1. Recorded focus minutes, completed sessions, current streak, and active days.
2. A 12-week contribution-style activity grid beside a navigable seven-day minutes chart.
3. A compact focus timer and next-exam summary.
4. Recent timer sessions.

The exam screen contains the form and projected screen-time allowance chart. Tools contains the clearly labeled pause simulation, its separate metrics, and companion downloads. Settings contains export/deletion and concise privacy/capability explanations.

## Visual rules

System Segoe UI/Arial stack. Main text #262626, supporting text #65686d, page #f4f5f7, panels #ffffff, borders #e5e7eb. Green intensity steps range from #ebedf0 for zero minutes through #bce2c5, #78c88f, #39a65a, and #21733d. Panel corners 10px, controls 6px. Main content max width1248px. Desktop uses horizontal tabs, a four-column statistics strip, and two-column work areas. Mobile keeps tabs at the top and stacks work areas; summary stats become two columns.

## Measurement semantics

Only completed timer records contribute to graphs and aggregate stats. Demo choices never appear as study progress. Counts represent retained browser history, not lifetime device usage. A timer measures elapsed time, not attention. Planned screen time is an allowance, not measured or enforced usage. Empty graphs remain visibly empty with explanatory copy; no synthetic progress is inserted into a fresh profile.

## Accessibility

Semantic buttons and labels, a skip link, visible keyboard focus, reduced-motion handling, native dialogs for pauses/deletion, readable responsive layouts, textual metric units, and chart cell labels/titles. Activity cells encode quantity through accessible labels as well as color. Form identifiers and existing application behaviors are preserved.

## Android

The native app borrows three useful patterns from adjacent focus products: one sec's single decision at the intervention, ScreenZen's direct delay and bypass controls, and Opal's quick daily activity summary. FocusRamp uses a deep green usage panel, light neutral page, white data surfaces, and a restrained green accent. A compact branded header leads to current status, the guided-time rail, event metrics, app icons and usage, then a seven-day chart. Navigation uses matching 24 dp vector icons with text labels and a selected-state pill. Installed Android launcher icons identify the selected apps in Today, Activity, and Plan; the app's own launcher icon uses the same ascending-bar mark as the header. Today distinguishes FocusRamp's estimated selected-app time from optional Android-reported foreground time. Without Usage Access, phone-time values are unknown rather than zero. Activity holds scroll trends, a four-week activity grid, and app breakdowns; Plan holds selected apps, exam guide, permissions, and data controls. No invented focus score or baseline appears. The pause screen has one question, a live countdown, immediate Leave, and compact bypass choices. The small floating count shows only detected scroll events. Phone content fills portrait displays and stays centered in landscape; touch controls remain at least 48 dp.

When touch delay is enabled, a dark floating pill replaces the count and pairs the scroll total and 350 ms delay with a 48 dp Off control. Plan names the slightly slower swipe replay, single-finger limit, and development-only grayscale requirement. The delay is visible at the point of use and the exit remains immediately available.

## Login-first web account shell

The dashboard is hidden until a server-verified account or a valid previously verified offline identity is available. Google is the primary entry; existing email accounts use the secondary form. Email signup, confirmation resend, and recovery require the explicit public email-delivery configuration flag. Recovery callbacks always lead to password update before exposing study data.

Desktop pairs a clearly labeled illustrative activity motif with the account form; mobile keeps only the actionable form. No illustration is presented as the visitor's measured progress. Form states include loading, credential errors, password mismatch, confirmation pending, missing connectivity, and unavailable email delivery. Password visibility has an explicit accessible control.

Study storage keys include the signed-in user's UUID. Signing out hides local records; another account opens a separate store. Older anonymous browser data remains untouched and can only be copied through an explicit import action after sign-in. A service worker caches the static shell after login; it does not cache authentication API responses or cloud records. Offline access is conditional on a previously verified saved identity, and reconnecting cloud actions verify the account again.
