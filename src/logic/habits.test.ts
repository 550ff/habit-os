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
  setEntrySkipped,
  setEntrySnoozed,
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

describe('Habit OS v6 — lifestyle routine, Dinacharya morning & persistence', () => {
  it('pre-seeds grounded Indian lifestyle & 19yo habits across all 5 windows', () => {
    expect(DEFAULT_HABITS).toHaveLength(19);
    const ids = DEFAULT_HABITS.map((h) => h.id);
    expect(ids).toContain('am_sunlight_walk');
    expect(ids).toContain('family_dinner');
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

  it('filters habits cleanly by Holiday Mode vs College Mode and weekday cadence', () => {
    const holidayMon = getHabitsForDate(DEFAULT_HABITS, '2027-01-04', 'holiday').map((h) => h.id);
    const collegeMon = getHabitsForDate(DEFAULT_HABITS, '2027-02-08', 'college').map((h) => h.id);

    expect(holidayMon).toContain('am_sunlight_walk');
    expect(holidayMon).toContain('holiday_deep_study');
    expect(holidayMon).toContain('holiday_build');
    expect(holidayMon).toContain('family_dinner');
    expect(holidayMon).not.toContain('college_notes');
    expect(holidayMon).not.toContain('college_reset');
    expect(holidayMon).toContain('home_workout');
    expect(holidayMon).not.toContain('afternoon_walk');

    expect(collegeMon).toContain('college_notes');
    expect(collegeMon).toContain('college_reset');
    expect(collegeMon).not.toContain('holiday_deep_study');
    expect(collegeMon).not.toContain('holiday_build');
  });

  it('shows contextual badges & weekday-filtered micro-steps', () => {
    const groom = DEFAULT_HABITS.find((h) => h.id === 'am_groom')!;
    const skincare = DEFAULT_HABITS.find((h) => h.id === 'pm_skincare')!;

    expect(getContextualBadges(groom, '2027-01-01')).toEqual(['HAIR WASH']);
    expect(getContextualBadges(skincare, '2027-01-01')).toEqual(['SERUM']);
    expect(getStepsForDate(groom, '2027-01-01').some((s) => s.id === 'ag_3')).toBe(true);
    expect(getStepsForDate(skincare, '2027-01-01').some((s) => s.id === 'ps_2')).toBe(true);

    expect(getStepsForDate(groom, '2027-01-07').some((s) => s.id === 'ag_3')).toBe(false);
    expect(getStepsForDate(skincare, '2027-01-07').some((s) => s.id === 'ps_2')).toBe(false);
  });

  it('toggles individual micro-steps and supports skip & snooze cleanly', () => {
    const wake = DEFAULT_HABITS.find((h) => h.id === 'wake_water')!;
    let logs: LogsByDate = {};

    logs = toggleHabitStep(logs, '2027-01-01', wake, 'ww_1');
    expect(logs['2027-01-01']?.wake_water?.status).toBe('low');

    logs = toggleHabitStep(logs, '2027-01-01', wake, 'ww_2');
    logs = toggleHabitStep(logs, '2027-01-01', wake, 'ww_3');
    expect(logs['2027-01-01']?.wake_water?.status).toBe('done');

    logs = setEntrySnoozed(logs, '2027-01-02', 'core_study', 1200);
    expect(logs['2027-01-02']?.core_study?.snoozedUntilMinutes).toBe(1200);

    logs = setEntrySkipped(logs, '2027-01-02', 'market_check', true);
    expect(logs['2027-01-02']?.market_check?.skipped).toBe(true);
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

  it('generates an 84-day heatmap and round-trips v3 JSON with tasks & holiday settings', () => {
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
      expect(parsed.state.habits).toHaveLength(19);
      expect(parsed.state.schedule.holidayStart).toBe('2027-01-01');
      expect(parsed.state.schedule.holidayEnd).toBe('2027-02-04');
      expect(parsed.state.tasks).toHaveLength(1);
    }

    expect(importStateFromJson('{bad').ok).toBe(false);
    expect(importStateFromJson(JSON.stringify({ schemaVersion: 99, habits: state.habits, logs: {} })).ok).toBe(false);
  });
});
