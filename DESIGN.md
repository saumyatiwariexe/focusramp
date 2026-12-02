# FocusRamp design system

<!-- impeccable:design-schema 1 -->

## Direction

A calm, legible study companion. The dashboard is an Operate surface: familiar navigation, clear actions, explicit distinction between a real timer and a demonstration. The signature is the descending exam-budget timetable, built from real user settings rather than fabricated usage.

## Palette and type

- Deep evergreen #153e35: primary action and focus area.
- Leaf #d3f2b7: action against evergreen; selected focus state.
- Pale sage #edf3ed: navigation, and #f5f7f5: working background.
- Ink #203a34; secondary #5a6e67; borders #dce4de.
- System Segoe UI/Arial sans stack, no remote fonts or paid assets. This is an explicit implementation constraint.
- 16px default text; task labels 14px; secondary metadata 12px; heading 28–38px. Timer uses tabular numerals.

## Structure

Desktop: 228px rail, thin date header, 48px workspace inset. Focus timer and next milestone lead. Ramp chart and labeled pause demo follow. Real timer results and synthetic demo metrics are separate labels in the activity strip.

Mobile: navigation becomes a compact top row. All content uses one column with focus timer first. Forms remain inline; dialogs are reserved for a deliberate pause and destructive deletion.

## Interaction and accessibility

Visible focus rings, semantic labels, native dialogs and their keyboard behavior, skip link, reduced motion support, no color-only data. Main controls are at least 44px tall. Empty states never pretend real measurements exist. Storage failures have a visible warning. User-entered strings are rendered with textContent.

## Truthfulness

No automatic app blocking claim on web. The timer measures elapsed timer duration, not attention. Demo choices are labeled throughout. Browser extension settings and data remain separate. No fabricated testimonials, usage reductions, cohorts, charts, or research results.
