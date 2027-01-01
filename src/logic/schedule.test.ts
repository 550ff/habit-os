import { describe, expect, it } from 'vitest';
import { DEFAULT_HABITS } from '../data/defaultHabits';
import { buildReminderPlan } from '../native/bridge';
import {
  exportStateToJson,
  importStateFromJson,
  SCHEMA_VERSION,
} from '../save/storage';
import type { Habit, LogsByDate, ScheduleSettings } from '../types';
import { moveHabitWithinWindow, setBatchLowStatus, setEntryStatus } from './habits';
import {
  computeWindowSlots,
  DEFAULT_SCHEDULE,
  getActiveBlockStatus,
} from './schedule';
import {
  buildDetailedStatsReport,
  generateAlignedHeatmap12Weeks,
  getHabitBreakdown30d,
  getWindowAdherence,
} from './stats';

describe('Habit OS — Milestone 2 schedule, migration & detailed stats', () => {
  it('migrates legacy schema v1 backups to v2 preserving all habits & logs', () => {
    const legacyV1 = {
      schemaVersion: 1,
      habits: [
        {
          id: 'custom_walk',
          title: 'Evening Walk',
          window: 'evening',
          cadence: [0, 1, 2, 3, 4, 5, 6],
          normalTarget: '20 min brisk walk',
          lowEnergyTarget: '5 min walk',
        },
        ...DEFAULT_HABITS.slice(0, 2),
      ],
      logs: {
        '2027-01-01': {
          custom_walk: { status: 'done' },
          wake_water: { status: 'low' },
        },
      },
    };

    const result = importStateFromJson(JSON.stringify(legacyV1));
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.migratedFrom).toBe(1);
    expect(result.state.schemaVersion).toBe(SCHEMA_VERSION);
    expect(result.state.habits).toHaveLength(3);
    expect(result.state.habits[0].id).toBe('custom_walk');
    expect(result.state.logs['2027-01-01']?.custom_walk).toEqual({ status: 'done' });
    expect(result.state.logs['2027-01-01']?.wake_water).toEqual({ status: 'low' });
    expect(result.state.schedule).toEqual(DEFAULT_SCHEDULE);

    // Round-trip v2 export with custom schedule & habit reminderTime
    result.state.schedule.wakeTime = '06:30';
    result.state.habits[0].reminderTime = '18:15';
    const reimported = importStateFromJson(exportStateToJson(result.state));
    expect(reimported.ok).toBe(true);
    if (!reimported.ok) return;
    expect(reimported.migratedFrom).toBeUndefined();
    expect(reimported.state.schedule.wakeTime).toBe('06:30');
    expect(reimported.state.habits[0].reminderTime).toBe('18:15');
  });

  it('shifts window boundaries cleanly with zero overlaps for custom anchors', () => {
    const scenarios: ScheduleSettings[] = [
      DEFAULT_SCHEDULE,
      {
        wakeTime: '08:30',
        collegeStart: '10:00',
        collegeEnd: '17:00',
        sleepTime: '00:30', // post-midnight sleep
        notificationsEnabled: true,
      },
      {
        wakeTime: '06:00',
        collegeStart: '08:00',
        collegeEnd: '14:00',
        sleepTime: '22:00',
        notificationsEnabled: true,
      },
      {
        // Extreme tight gap between collegeEnd and sleep
        wakeTime: '09:45',
        collegeStart: '09:30',
        collegeEnd: '20:30',
        sleepTime: '22:30',
        notificationsEnabled: false,
      },
    ];

    for (const schedule of scenarios) {
      const slots = computeWindowSlots(schedule);
      expect(slots).toHaveLength(5);
      for (let i = 0; i < slots.length; i++) {
        expect(slots[i].endMinutes).toBeGreaterThan(slots[i].startMinutes);
        if (i > 0) {
          expect(slots[i].startMinutes).toBe(slots[i - 1].endMinutes);
        }
      }
    }

    // Changing wakeTime directly shifts morning start
    const early = computeWindowSlots({ ...DEFAULT_SCHEDULE, wakeTime: '06:00' });
    expect(early[0].startMinutes).toBe(360);
    expect(early[0].startLabel).toBe('6:00 AM');
  });

  it('computes active block countdowns and smart late-block catch-up flags', () => {
    // Friday 2027-01-01 at 17:30 -> inside Late Afternoon (16:00–18:00), 30m left
    const now = new Date(2027, 0, 1, 17, 30, 0);
    const subset: Habit[] = DEFAULT_HABITS.filter((h) =>
      ['wake_water', 'hydration', 'core_study', 'market_check'].includes(h.id),
    );
    const logs = setEntryStatus({}, '2027-01-01', subset[0], 'done'); // wake_water done; hydration missed

    const status = getActiveBlockStatus(now, DEFAULT_SCHEDULE, subset, logs, '2027-01-01');
    expect(status.activeWindow).toBe('afternoon');
    expect(status.remainingMinutes).toBe(30);
    expect(status.remainingLabel).toBe('30m left');
    expect(status.nextSlot.id).toBe('evening');
    expect(status.nextLabel).toBe('Next: Evening · 6:00 PM');
    expect(status.hasCatchUp).toBe(true);
    expect(status.totalMissedPendingCount).toBe(1);
    expect(status.missedWindows[0].windowId).toBe('midday');
    expect(status.missedWindows[0].pendingHabitIds).toEqual(['hydration']);

    // Batch catch-up marks missed habits as Low and clears catch-up banner
    const recoveredLogs = setBatchLowStatus(
      logs,
      '2027-01-01',
      subset,
      status.missedWindows.flatMap((w) => w.pendingHabitIds),
    );
    const afterStatus = getActiveBlockStatus(
      now,
      DEFAULT_SCHEDULE,
      subset,
      recoveredLogs,
      '2027-01-01',
    );
    expect(afterStatus.hasCatchUp).toBe(false);
    expect(recoveredLogs['2027-01-01']?.hydration?.status).toBe('low');

    // Post-midnight pre-sleep check when sleepTime is 00:30
    const lateNight = new Date(2027, 0, 2, 0, 15, 0);
    const nightStatus = getActiveBlockStatus(
      lateNight,
      { ...DEFAULT_SCHEDULE, sleepTime: '00:30' },
      subset,
      {},
      '2027-01-01',
    );
    expect(nightStatus.activeWindow).toBe('night');
    expect(nightStatus.isPastSleep).toBe(false);
    expect(nightStatus.remainingMinutes).toBe(15);
  });

  it('generates a true Monday–Sunday aligned 12-week heatmap', () => {
    const asOf = '2027-01-01'; // Friday
    const data = generateAlignedHeatmap12Weeks(DEFAULT_HABITS, {}, asOf);

    expect(data.columns).toHaveLength(12);
    for (const col of data.columns) {
      expect(col).toHaveLength(7);
      expect(col[0].weekday).toBe(1); // Monday
      expect(col[1].weekday).toBe(2); // Tuesday
      expect(col[5].weekday).toBe(6); // Saturday
      expect(col[6].weekday).toBe(0); // Sunday
    }

    // Current week (col 11): Fri=row 4 is active, Sat/Sun=rows 5..6 are future
    expect(data.columns[11][4].dateKey).toBe('2027-01-01');
    expect(data.columns[11][4].isFuture).toBe(false);
    expect(data.columns[11][5].isFuture).toBe(true);
    expect(data.columns[11][6].isFuture).toBe(true);
    expect(data.monthLabels.length).toBeGreaterThanOrEqual(2);
  });

  it('calculates exact 7d-vs-prev-7d delta, window adherence & weakest-first breakdown', () => {
    const morningHabit: Habit = {
      id: 'm1',
      title: 'Alpha Morning',
      window: 'morning',
      cadence: [0, 1, 2, 3, 4, 5, 6],
      normalTarget: 'Full',
      lowEnergyTarget: 'Min',
    };
    const eveningHabit: Habit = {
      id: 'e1',
      title: 'Zeta Evening',
      window: 'evening',
      cadence: [0, 1, 2, 3, 4, 5, 6],
      normalTarget: 'Full',
      lowEnergyTarget: 'Min',
    };
    const habits = [morningHabit, eveningHabit];

    let logs: LogsByDate = {};
    // Current 7 days (2027-01-01 .. 2027-01-07): morning done all 7 days, evening none -> 50%/day
    const curDays = [
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
      '2027-01-04',
      '2027-01-05',
      '2027-01-06',
      '2027-01-07',
    ];
    for (const d of curDays) {
      logs = setEntryStatus(logs, d, morningHabit, 'done');
    }
    // Previous 7 days (2026-12-25 .. 2026-12-31): morning low all 7 days -> 25%/day
    const prevDays = [
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
    ];
    for (const d of prevDays) {
      logs = setEntryStatus(logs, d, morningHabit, 'low');
    }

    const report = buildDetailedStatsReport(habits, logs, '2027-01-07');
    expect(report.weekPercent).toBe(50);
    expect(report.prevWeekPercent).toBe(25);
    expect(report.weekDelta).toBe(25);
    expect(report.totalCompletions).toBe(14);
    expect(report.activeDays).toBe(14);

    const adherence = getWindowAdherence(habits, logs, '2027-01-07', 30);
    const morningRow = adherence.find((w) => w.windowId === 'morning')!;
    const eveningRow = adherence.find((w) => w.windowId === 'evening')!;
    // 7 done (7) + 7 low (3.5) = 10.5 / 30 = 35%
    expect(morningRow.completedScore).toBe(10.5);
    expect(morningRow.percent).toBe(35);
    expect(eveningRow.completedScore).toBe(0);
    expect(eveningRow.percent).toBe(0);

    // Weakest first -> eveningHabit (0%) before morningHabit (35%)
    const breakdown = getHabitBreakdown30d(habits, logs, '2027-01-07', 30);
    expect(breakdown[0].habit.id).toBe('e1');
    expect(breakdown[1].habit.id).toBe('m1');
  });

  it('reorders habits within a window and plans native reminders cleanly', () => {
    const morningBefore = DEFAULT_HABITS.filter((h) => h.window === 'morning').map(
      (h) => h.id,
    );
    const moved = moveHabitWithinWindow(DEFAULT_HABITS, morningBefore[1], -1);
    const morningAfter = moved.filter((h) => h.window === 'morning').map((h) => h.id);
    expect(morningAfter[0]).toBe(morningBefore[1]);
    expect(morningAfter[1]).toBe(morningBefore[0]);

    const mutedPlan = buildReminderPlan(DEFAULT_HABITS, {
      ...DEFAULT_SCHEDULE,
      notificationsEnabled: false,
    });
    expect(mutedPlan).toEqual([]);

    const customHabits = DEFAULT_HABITS.map((h) =>
      h.id === 'core_study' ? { ...h, reminderTime: '18:30' } : h,
    );
    const activePlan = buildReminderPlan(customHabits, DEFAULT_SCHEDULE);
    // 5 window reminders + 1 custom habit reminder
    expect(activePlan).toHaveLength(6);
    expect(activePlan.some((r) => r.hhmm === '18:30' && r.title === 'Core Study Block')).toBe(
      true,
    );
  });
});
