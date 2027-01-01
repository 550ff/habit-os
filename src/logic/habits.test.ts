import { describe, expect, it } from 'vitest';
import { DEFAULT_HABITS } from '../data/defaultHabits';
import {
  clampHabitCount,
  cycleHabitCount,
  formatDisplayDate,
  generateHeatmap84,
  getConsistencyPercent,
  getContextualBadges,
  getCurrentWindow,
  getDayCompletionStats,
  getHabitsForDate,
  getHabitStreak,
  getOrderedWindows,
  getOverallStreaks,
  getStepsForDate,
  incrementHabitCount,
  setEntryStatus,
  toggleHabitStep,
  toLocalDateKey,
} from './habits';
import {
  createDefaultState,
  exportStateToJson,
  importStateFromJson,
  SCHEMA_VERSION,
} from '../save/storage';
import type { LogsByDate } from '../types';

describe('Habit OS v4 — core logic, steps & persistence', () => {
  it('pre-seeds 23 balanced habits across all 5 time blocks', () => {
    expect(DEFAULT_HABITS).toHaveLength(23);
    const windows = new Set(DEFAULT_HABITS.map((h) => h.window));
    expect([...windows].sort()).toEqual([
      'afternoon',
      'evening',
      'midday',
      'morning',
      'night',
    ]);
    for (const h of DEFAULT_HABITS) {
      expect(h.steps && h.steps.length > 0).toBe(true);
      expect((h.durationMinutes ?? 0) >= 5).toBe(true);
    }
  });

  it('uses local YYYY-MM-DD keys without UTC shifting and maps windows', () => {
    const localEarly = new Date(2027, 0, 1, 0, 30, 0);
    expect(toLocalDateKey(localEarly)).toBe('2027-01-01');
    expect(formatDisplayDate('2027-01-01')).toBe('FRI, JAN 1');

    expect(getCurrentWindow(6)).toBe('morning');
    expect(getCurrentWindow(12)).toBe('midday');
    expect(getCurrentWindow(16)).toBe('afternoon');
    expect(getCurrentWindow(19)).toBe('evening');
    expect(getCurrentWindow(23)).toBe('night');
    expect(getCurrentWindow(2)).toBe('night');
    expect(getOrderedWindows('evening')[0].id).toBe('evening');
  });

  it('filters habits accurately by scheduled weekday (workout vs recovery walk)', () => {
    // 2027-01-04 Mon, 2027-01-05 Tue, 2027-01-07 Thu, 2027-01-10 Sun
    const monIds = getHabitsForDate(DEFAULT_HABITS, '2027-01-04').map((h) => h.id);
    const tueIds = getHabitsForDate(DEFAULT_HABITS, '2027-01-05').map((h) => h.id);
    const thuIds = getHabitsForDate(DEFAULT_HABITS, '2027-01-07').map((h) => h.id);
    const sunIds = getHabitsForDate(DEFAULT_HABITS, '2027-01-10').map((h) => h.id);

    expect(monIds).toContain('home_workout');
    expect(monIds).not.toContain('afternoon_walk');
    expect(monIds).toContain('college_notes');
    expect(monIds).toContain('market_check');

    expect(tueIds).not.toContain('home_workout');
    expect(tueIds).toContain('afternoon_walk');

    expect(thuIds).toContain('home_workout');
    expect(thuIds).not.toContain('afternoon_walk');

    expect(sunIds).not.toContain('college_notes');
    expect(sunIds).not.toContain('home_workout');
    expect(sunIds).not.toContain('market_check');
    expect(sunIds).toContain('afternoon_walk');
    expect(sunIds).toHaveLength(20);
  });

  it('shows contextual badges & weekday-filtered micro-steps', () => {
    const groom = DEFAULT_HABITS.find((h) => h.id === 'am_groom')!;
    const skincare = DEFAULT_HABITS.find((h) => h.id === 'pm_skincare')!;

    // Fri 2027-01-01 -> HAIR WASH + SERUM active
    expect(getContextualBadges(groom, '2027-01-01')).toEqual(['HAIR WASH']);
    expect(getContextualBadges(skincare, '2027-01-01')).toEqual(['SERUM']);
    expect(getStepsForDate(groom, '2027-01-01').some((s) => s.id === 'ag_3')).toBe(true);
    expect(getStepsForDate(skincare, '2027-01-01').some((s) => s.id === 'ps_3')).toBe(true);

    // Thu 2027-01-07 -> neither rotation step active
    expect(getStepsForDate(groom, '2027-01-07').some((s) => s.id === 'ag_3')).toBe(false);
    expect(getStepsForDate(skincare, '2027-01-07').some((s) => s.id === 'ps_3')).toBe(false);
  });

  it('toggles individual micro-steps and auto-completes habit when all steps are done', () => {
    const wake = DEFAULT_HABITS.find((h) => h.id === 'wake_water')!;
    let logs: LogsByDate = {};

    logs = toggleHabitStep(logs, '2027-01-01', wake, 'ww_1');
    expect(logs['2027-01-01']?.wake_water?.status).toBe('low');
    expect(logs['2027-01-01']?.wake_water?.completedStepIds).toEqual(['ww_1']);

    logs = toggleHabitStep(logs, '2027-01-01', wake, 'ww_2');
    expect(logs['2027-01-01']?.wake_water?.status).toBe('low');

    logs = toggleHabitStep(logs, '2027-01-01', wake, 'ww_3');
    expect(logs['2027-01-01']?.wake_water?.status).toBe('done');
  });

  it('protects streaks with Low-Energy ("low") across rest days and counts 0.5', () => {
    const workout = DEFAULT_HABITS.find((h) => h.id === 'home_workout')!;
    let logs: LogsByDate = {};

    logs = setEntryStatus(logs, '2027-01-04', workout, 'low');
    logs = setEntryStatus(logs, '2027-01-07', workout, 'done');

    expect(getHabitStreak(workout, logs, '2027-01-07')).toBe(2);
    expect(getHabitStreak(workout, logs, '2027-01-08')).toBe(2);

    const monStats = getDayCompletionStats([workout], logs, '2027-01-04');
    expect(monStats.score).toBe(0.5);
    expect(monStats.percent).toBe(50);

    const overall = getOverallStreaks([workout], setEntryStatus({}, '2027-01-04', workout, 'low'), '2027-01-04');
    expect(overall.current).toBe(1);
    expect(overall.best).toBe(1);
    expect(getConsistencyPercent([workout], setEntryStatus({}, '2027-01-04', workout, 'low'), '2027-01-04', 1)).toBe(50);
  });

  it('clamps hydration targetCount and cycles statuses cleanly', () => {
    const hydration = DEFAULT_HABITS.find((h) => h.id === 'hydration')!;
    expect(clampHabitCount(-2, 3)).toBe(0);
    expect(clampHabitCount(2, 3)).toBe(2);
    expect(clampHabitCount(99, 3)).toBe(3);

    let logs: LogsByDate = {};
    logs = incrementHabitCount(logs, '2027-01-01', hydration, -1);
    expect(logs['2027-01-01']).toBeUndefined();

    logs = incrementHabitCount(logs, '2027-01-01', hydration, 1);
    expect(logs['2027-01-01']?.hydration?.status).toBe('low');
    expect(logs['2027-01-01']?.hydration?.count).toBe(1);

    logs = incrementHabitCount(logs, '2027-01-01', hydration, 5);
    expect(logs['2027-01-01']?.hydration?.status).toBe('done');
    expect(logs['2027-01-01']?.hydration?.count).toBe(3);

    logs = cycleHabitCount(logs, '2027-01-01', hydration);
    expect(logs['2027-01-01']).toBeUndefined();
  });

  it('generates an 84-day heatmap and round-trips v3 JSON with tasks', () => {
    const workout = DEFAULT_HABITS.find((h) => h.id === 'home_workout')!;
    const cells = generateHeatmap84([workout], setEntryStatus({}, '2027-01-04', workout, 'done'), '2027-01-04');
    expect(cells).toHaveLength(84);
    expect(cells[83].dateKey).toBe('2027-01-04');
    expect(cells[83].level).toBe(3);

    const state = createDefaultState();
    state.tasks = [
      {
        id: 't1',
        title: 'Finish PHP lab file',
        dateKey: '2027-01-01',
        startTime: '18:30',
        durationMinutes: 45,
        priority: 'high',
        done: false,
        subtasks: [{ id: 's1', label: 'Write index.php', done: false }],
        createdAt: '2027-01-01T10:00:00.000Z',
      },
    ];
    state.scheduleShiftsByDate['2027-01-01'] = 15;

    const parsed = importStateFromJson(exportStateToJson(state));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.state.schemaVersion).toBe(SCHEMA_VERSION);
      expect(parsed.state.habits).toHaveLength(23);
      expect(parsed.state.tasks).toHaveLength(1);
      expect(parsed.state.tasks[0].title).toBe('Finish PHP lab file');
      expect(parsed.state.scheduleShiftsByDate['2027-01-01']).toBe(15);
    }

    expect(importStateFromJson('{bad').ok).toBe(false);
    expect(importStateFromJson(JSON.stringify({ schemaVersion: 99, habits: state.habits, logs: {} })).ok).toBe(false);
  });
});
