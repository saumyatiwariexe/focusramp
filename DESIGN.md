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

The native app uses a quiet green and off-white palette with system Roboto. A short Today screen shows pause status, choice counts, and selected-app minutes against the daily guide. Set up contains detected installed apps, the exam plan, accessibility disclosure, and local data controls. The layout fills tall phones and centers content at a maximum width of 600 dp in landscape. Touch controls are at least 48 dp high. The pause overlay uses one prominent Leave action and lighter continue and bypass actions, with an always-visible way to turn pauses off for the day.
