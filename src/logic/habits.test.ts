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
  incrementHabitCount,
  setEntryStatus,
  toLocalDateKey,
} from './habits';
import {
  createDefaultState,
  exportStateToJson,
  importStateFromJson,
  SCHEMA_VERSION,
} from '../save/storage';
import type { LogsByDate } from '../types';

describe('Habit OS — core logic & persistence', () => {
  it('pre-seeds the exact 15 habits with permanent IDs', () => {
    expect(DEFAULT_HABITS).toHaveLength(15);
    const ids = DEFAULT_HABITS.map((h) => h.id);
    expect(ids).toEqual([
      'wake_water',
      'make_bed',
      'am_brush',
      'am_oats',
      'am_groom',
      'hydration',
      'college_reset',
      'home_workout',
      'post_workout_fuel',
      'core_study',
      'market_check',
      'bounded_gaming',
      'pm_skincare',
      'pillow_phone',
      'sleep_target',
    ]);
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

  it('filters habits accurately by scheduled weekday', () => {
    // 2027-01-04 is Monday, 2027-01-05 is Tuesday, 2027-01-07 is Thursday, 2027-01-10 is Sunday
    const monIds = getHabitsForDate(DEFAULT_HABITS, '2027-01-04').map((h) => h.id);
    const tueIds = getHabitsForDate(DEFAULT_HABITS, '2027-01-05').map((h) => h.id);
    const thuIds = getHabitsForDate(DEFAULT_HABITS, '2027-01-07').map((h) => h.id);
    const sunIds = getHabitsForDate(DEFAULT_HABITS, '2027-01-10').map((h) => h.id);

    expect(monIds).toContain('home_workout');
    expect(monIds).toContain('post_workout_fuel');
    expect(monIds).toContain('college_reset');
    expect(monIds).toContain('market_check');

    expect(tueIds).not.toContain('home_workout');
    expect(tueIds).not.toContain('post_workout_fuel');
    expect(tueIds).toContain('college_reset');
    expect(tueIds).toContain('market_check');

    expect(thuIds).toContain('home_workout');
    expect(thuIds).toContain('post_workout_fuel');

    expect(sunIds).not.toContain('college_reset');
    expect(sunIds).not.toContain('home_workout');
    expect(sunIds).not.toContain('market_check');
    expect(sunIds).toHaveLength(11);
  });

  it('shows contextual badges on the exact rotation weekdays', () => {
    const groom = DEFAULT_HABITS.find((h) => h.id === 'am_groom')!;
    const skincare = DEFAULT_HABITS.find((h) => h.id === 'pm_skincare')!;

    // Fri 2027-01-01 -> both HAIR WASH and SERUM
    expect(getContextualBadges(groom, '2027-01-01')).toEqual(['HAIR WASH']);
    expect(getContextualBadges(skincare, '2027-01-01')).toEqual(['SERUM']);

    // Mon 2027-01-04 -> SERUM only
    expect(getContextualBadges(groom, '2027-01-04')).toEqual([]);
    expect(getContextualBadges(skincare, '2027-01-04')).toEqual(['SERUM']);

    // Tue 2027-01-05 -> HAIR WASH only
    expect(getContextualBadges(groom, '2027-01-05')).toEqual(['HAIR WASH']);
    expect(getContextualBadges(skincare, '2027-01-05')).toEqual([]);
  });

  it('protects streaks with Low-Energy ("low") across rest days and counts 0.5', () => {
    const workout = DEFAULT_HABITS.find((h) => h.id === 'home_workout')!;
    let logs: LogsByDate = {};

    // Mon 2027-01-04: low-energy workout; Tue/Wed are rest days; Thu 2027-01-07: done
    logs = setEntryStatus(logs, '2027-01-04', workout, 'low');
    logs = setEntryStatus(logs, '2027-01-07', workout, 'done');

    expect(getHabitStreak(workout, logs, '2027-01-07')).toBe(2);
    // Friday 2027-01-08 is a rest day — streak stays preserved at 2
    expect(getHabitStreak(workout, logs, '2027-01-08')).toBe(2);

    // Daily ring counts low as 0.5 credit
    const monStats = getDayCompletionStats([workout], logs, '2027-01-04');
    expect(monStats.score).toBe(0.5);
    expect(monStats.percent).toBe(50);

    // Overall streak stays alive when all required habits are 'low' or 'done'
    const allDoneMon = setEntryStatus({}, '2027-01-04', workout, 'low');
    const overall = getOverallStreaks([workout], allDoneMon, '2027-01-04');
    expect(overall.current).toBe(1);
    expect(overall.best).toBe(1);

    // Consistency across a single scheduled day with low = 50%
    expect(getConsistencyPercent([workout], allDoneMon, '2027-01-04', 1)).toBe(50);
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
    expect(logs['2027-01-01']?.hydration).toEqual({ status: 'low', count: 1 });

    logs = incrementHabitCount(logs, '2027-01-01', hydration, 5);
    expect(logs['2027-01-01']?.hydration).toEqual({ status: 'done', count: 3 });

    // Cycling past target wraps cleanly back to 0 / none
    logs = cycleHabitCount(logs, '2027-01-01', hydration);
    expect(logs['2027-01-01']).toBeUndefined();
  });

  it('generates an 84-day (12-week) heatmap ordered oldest to newest', () => {
    const workout = DEFAULT_HABITS.find((h) => h.id === 'home_workout')!;
    const logs = setEntryStatus({}, '2027-01-04', workout, 'done');
    const cells = generateHeatmap84([workout], logs, '2027-01-04');

    expect(cells).toHaveLength(84);
    expect(cells[83].dateKey).toBe('2027-01-04');
    expect(cells[83].percent).toBe(100);
    expect(cells[83].level).toBe(3);
    expect(cells[0].dateKey).toBe('2026-10-13');
    for (let i = 1; i < cells.length; i++) {
      expect(cells[i].dateKey > cells[i - 1].dateKey).toBe(true);
    }
  });

  it('round-trips JSON export/import and rejects invalid payloads', () => {
    const state = createDefaultState();
    const hydration = state.habits.find((h) => h.id === 'hydration')!;
    const workout = state.habits.find((h) => h.id === 'home_workout')!;

    state.logs = incrementHabitCount(state.logs, '2027-01-01', hydration, 2);
    state.logs = setEntryStatus(state.logs, '2027-01-04', workout, 'low');

    const json = exportStateToJson(state);
    const parsed = importStateFromJson(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.state.schemaVersion).toBe(SCHEMA_VERSION);
      expect(parsed.state.habits).toHaveLength(15);
      expect(parsed.state.logs['2027-01-01']?.hydration).toEqual({
        status: 'low',
        count: 2,
      });
      expect(parsed.state.logs['2027-01-04']?.home_workout).toEqual({
        status: 'low',
      });
    }

    const badJson = importStateFromJson('{not json');
    expect(badJson.ok).toBe(false);

    const badSchema = importStateFromJson(
      JSON.stringify({ schemaVersion: 99, habits: state.habits, logs: {} }),
    );
    expect(badSchema.ok).toBe(false);

    // Paused (enabled: false) habits are excluded from daily schedule & stats
    const paused = { ...workout, enabled: false };
    expect(getHabitsForDate([paused], '2027-01-04')).toEqual([]);
  });
});
