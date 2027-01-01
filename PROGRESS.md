# Habit OS — Progress

## Milestone 1: Core Shell & OLED Monochrome UI (DONE)
- [x] `AGENTS.md`, Vite/TS/Vitest config, PWA manifest & monochrome icon.
- [x] Pre-seeded habits, pure logic, 3-tab OLED UI, Focus Timer modal.

## Milestone 2: Auto Time-Management, Native Android UX & Detailed Stats (DONE)
- [x] Dynamic time-management engine (`src/logic/schedule.ts`), Capacitor bridge (`src/native/bridge.ts`), GitHub Actions APK workflow (`.github/workflows/build-apk.yml`).

## Milestone 3: iOS 18 Monochrome Overhaul & Dynamic Island (DONE)
- [x] OLED tonal elevation, sliding `SegmentedControl`, `IosSwitch`, `ProgressRing`, 7-day `WeekStrip`, persistent `DynamicIslandPill` Focus Timer logging `focusMinutes`.

## Milestone 4: Big-Text Smoothness, Distributed 23-Habit Schedule, Steps & Tasks (DONE)
- [x] Schema bumped `v2 → v3` (`src/save/storage.ts`, `src/types.ts`) preserving all v1/v2 saves and enriching seeded habits with exact step checklists & durations.
- [x] Balanced **23-habit full-day distribution** (`src/data/defaultHabits.ts`): Morning (6), College (4), Afternoon (4 incl. Mon/Thu workout & recovery-day walk), Evening (6), Night (3) with weekday-aware `HAIR WASH` & `SERUM` micro-steps.
- [x] Minute-by-minute auto-scheduler (`computeScheduledTimeline` / `resolveScheduledTimeline`) merging habits + dated tasks with `+15m` running-late day shift.
- [x] New **`RightNowCard`** hero module on `Today` with live countdown, interactive ordered step checklist, `+15m` shift chip, and big `Mark Done` / `Start` buttons.
- [x] New **`Tasks` tab** (`TasksTab.tsx`, `TaskEditorSheet.tsx`) + 4-tab floating dock (`Today · Tasks · Stats · Routine` + `+` FAB).
- [x] Big-text typography scale (`16px` base, `36px` headers, `16.5px` row titles, `24px` hero card) + smooth GPU-friendly CSS Grid accordion drawers (zero `backdrop-filter: blur()`).
- [x] Updated unit tests (`habits.test.ts`, `schedule.test.ts`) + timed task notifications in `src/native/bridge.ts`.

## Stack
- React 18 · TypeScript 5.7 · Vite 6 · Vitest 3 · Capacitor 7 (cloud APK)
