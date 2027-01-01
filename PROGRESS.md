# Habit OS — Progress

## Milestone 1: Core Shell & OLED Monochrome UI (DONE)
- [x] `AGENTS.md`, Vite/TS/Vitest config, PWA manifest & monochrome icon.
- [x] 15 pre-seeded habits (`src/data/defaultHabits.ts`), pure logic (`src/logic/habits.ts`), 3-tab OLED UI, Focus Timer modal.

## Milestone 2: Auto Time-Management, Native Android UX & Detailed Stats (DONE)
- [x] Schema bumped `v1 → v2` with backward-compatible migration (`src/save/storage.ts`, `src/types.ts`).
- [x] Dynamic time-management engine (`src/logic/schedule.ts`): `wakeTime`, `collegeStart`, `collegeEnd`, `sleepTime` anchors, post-midnight support, live countdowns, smart late-block catch-up.
- [x] `TodayTab.tsx` upgraded with Live Schedule Bar, `Catch up · Low` recovery banner, clock ranges on window headers, and haptic feedback.
- [x] Native-feel CSS (`src/ui/theme.css`: `user-select: none`, `overscroll-behavior: none`, `touch-action: manipulation`, safe-area insets, zero `backdrop-filter: blur()`).
- [x] Capacitor bridge (`src/native/bridge.ts`), `capacitor.config.ts` (`com.rahul.habitos`), and GitHub Actions workflow (`.github/workflows/build-apk.yml`).
- [x] Detailed stats engine (`src/logic/stats.ts`) & aligned `StatsTab.tsx`: lifetime totals, 7d-vs-prev-7d delta, `Mon–Sun` aligned 12-week heatmap with month labels, window adherence bars, weakest-first expandable habit cards.
- [x] Upgraded `RoutineTab.tsx`: Auto Schedule card, reorder (`↑`/`↓`), duplicate, pause/enable toggle, reminder time, rotation chips, and Settings/Backup bottom sheet.
- [x] Vitest tests (`habits.test.ts` + `schedule.test.ts`) + production build verified via `/home/rahul/.local/bin/run-bg`.

## Stack
- React 18 · TypeScript 5.7 · Vite 6 · Vitest 3 (zero extra local npm packages)
