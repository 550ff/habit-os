# Habit OS — Progress

## Milestone 1: Core Shell & OLED Monochrome UI (DONE)
- [x] `AGENTS.md`, Vite/TS/Vitest config, PWA manifest & monochrome icon.
- [x] 15 pre-seeded habits (`src/data/defaultHabits.ts`), pure logic (`src/logic/habits.ts`), 3-tab OLED UI, Focus Timer modal.

## Milestone 2: Auto Time-Management, Native Android UX & Detailed Stats (DONE)
- [x] Schema bumped `v1 → v2` with backward-compatible migration (`src/save/storage.ts`, `src/types.ts`).
- [x] Dynamic time-management engine (`src/logic/schedule.ts`), Capacitor bridge (`src/native/bridge.ts`), GitHub Actions APK workflow (`.github/workflows/build-apk.yml`).

## Milestone 3: iOS 18 Monochrome Overhaul & Full Feature Integration (DONE)
- [x] Complete OLED tonal depth redesign (`#000000` / `#0C0C0E` / `#161618`, specular top highlights, large display titles, detached floating dock + `+` Quick-Add FAB, zero `backdrop-filter: blur()`).
- [x] Reusable iOS primitives (`src/ui/IosControls.tsx`): sliding `SegmentedControl`, `IosSwitch`, `ProgressRing`, 7-day `WeekStrip` with completion rings, persistent `DynamicIslandPill`.
- [x] Native touch swipe gestures (`src/ui/SwipeHabitRow.tsx`): swipe right = Done, swipe left = Low, tap = inline drawer, segmented Hydration droplet bar, custom SF-style vector glyph badge for every habit.
- [x] Wall-clock lock-screen accurate Focus Timer (`src/ui/FocusTimerModal.tsx`) minimizing into Dynamic Island across all tabs and logging real `focusMinutes` into `Stats`.
- [x] Integrated global sheets: `HabitEditorSheet.tsx` (zero `<select>`, icon picker, editable rotation chips, cadence presets), `SettingsSheet.tsx` (Android-safe Share/Copy/Paste/File backup + Test Alert), `QuickAddSheet.tsx`, interactive Catch-Up review sheet.
- [x] Upgraded `StatsTab.tsx` (`Overview | Trends | Habits` segmented tabs, tappable Mon–Sun bar chart, 30d Done/Low/Missed split, tappable heatmap jump-to-day, focus time KPIs, Edit-in-Routine links).
- [x] Android 8–15 `habitos_reminders` notification channel + `sendTestNotification()` + `syncStatusBarDark()` in `src/native/bridge.ts`.

## Stack
- React 18 · TypeScript 5.7 · Vite 6 · Vitest 3 · Capacitor 7 (cloud APK)
