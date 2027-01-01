# Habit OS — Progress

## Milestone 1–4: Core Shell, Auto-Schedule, iOS Monochrome & Tasks (DONE)
- [x] Versioned `localStorage` (`v1/v2 → v3`), Capacitor 7 Android APK CI, Dynamic Island Focus Timer, `Tasks` tab, detailed `Stats`.

## Milestone 5: Single-Focus Psychology Engine & 35-Day Holiday Mode (DONE)
- [x] **Holiday Mode (Jan 1 – Feb 4, 2027 · 35 days) & College Mode Auto-Switcher** (`resolveScheduleMode`, `getHolidayCountdown` in `src/logic/schedule.ts`), configurable in `Plan` tab (`Auto | Holiday | College`).
- [x] **Zero-Clutter Single-Focus Engine (`src/logic/engine.ts`):** Processes the full distributed timetable silently in the background, surfaces ONLY **1 active focus card** + **1 quiet `NEXT` line** on `Now`, rolls flexible habits forward without guilt, and hides expired past items from the main canvas.
- [x] **Human-Friendly Controls (`src/ui/TodayTab.tsx`):** Big `Done` / `Focus` buttons, one-tap `Too Tired (Low)`, `+30m Later` snooze, `Skip`, and collapsible `Log what you did today` sheet.
- [x] **Time-Gated Night Summary & Tomorrow Brief:** Automatically appears from 9:00 PM onwards (or when daytime items finish) with today's score + tomorrow's Wake time, mode, and special rotation badges (`HOME WORKOUT`, `HAIR WASH`, `SERUM`, tasks).
- [x] **Lean 17-Habit Routine (`src/data/defaultHabits.ts`):** Mode-filtered (`holiday` vs `college`) with exact step-by-step micro-checklists.

## Stack
- React 18 · TypeScript 5.7 · Vite 6 · Vitest 3 · Capacitor 7 (cloud APK)
