import { describe, expect, it } from 'vitest';
import { DEFAULT_HABITS } from '../data/defaultHabits';
import { buildReminderPlan } from '../native/bridge';
import {
  exportStateToJson,
  importStateFromJson,
  SCHEMA_VERSION,
} from '../save/storage';
import type { Habit, LogsByDate, ScheduleSettings, TaskItem } from '../types';
import { moveHabitWithinWindow, setBatchLowStatus, setEntryStatus } from './habits';
import {
  computeWindowSlots,
  DEFAULT_SCHEDULE,
  getActiveBlockStatus,
  resolveScheduledTimeline,
} from './schedule';
import {
  buildDetailedStatsReport,
  generateAlignedHeatmap12Weeks,
  getHabitBreakdown30d,
  getWindowAdherence,
} from './stats';

describe('Habit OS v4 — scheduler, tasks, migrations & stats', () => {
  it('migrates legacy v1 and v2 backups to v3 preserving logs and enriching default steps', () => {
    const legacyV2 = {
      schemaVersion: 2,
      habits: [
        {
          id: 'wake_water',
          title: 'Wake & Water',
          window: 'morning',
          cadence: [0, 1, 2, 3, 4, 5, 6],
          normalTarget: '1 full glass',
          lowEnergyTarget: 'Half glass',
        },
        {
          id: 'custom_walk',
          title: 'Evening Walk',
          window: 'evening',
          cadence: [0, 1, 2, 3, 4, 5, 6],
          normalTarget: '20 min brisk walk',
          lowEnergyTarget: '5 min walk',
        },
      ],
      logs: {
        '2027-01-01': {
          custom_walk: { status: 'done' },
          wake_water: { status: 'low' },
        },
      },
      schedule: { ...DEFAULT_SCHEDULE, wakeTime: '06:30' },
    };

    const result = importStateFromJson(JSON.stringify(legacyV2));
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.migratedFrom).toBe(2);
    expect(result.state.schemaVersion).toBe(SCHEMA_VERSION);
    expect(result.state.schedule.wakeTime).toBe('06:30');
    expect(result.state.logs['2027-01-01']?.custom_walk).toEqual({ status: 'done' });
    // Seeded wake_water automatically gets accurate step-by-step instructions
    expect(result.state.habits[0].steps?.length).toBeGreaterThan(0);
    expect(result.state.tasks).toEqual([]);

    const reimported = importStateFromJson(exportStateToJson(result.state));
    expect(reimported.ok).toBe(true);
    if (reimported.ok) {
      expect(reimported.migratedFrom).toBeUndefined();
    }
  });

  it('distributes habits and dated tasks cleanly into exact clock slots and applies +15m shift', () => {
    const now = new Date(2027, 0, 1, 16, 45, 0); // Friday 4:45 PM
    const tasks: TaskItem[] = [
      {
        id: 'task_1',
        title: 'Submit assignment PDF',
        dateKey: '2027-01-01',
        startTime: '17:00',
        durationMinutes: 30,
        priority: 'high',
        done: false,
        subtasks: [],
        createdAt: '2027-01-01T10:00:00.000Z',
      },
    ];

    const timeline = resolveScheduledTimeline(
      DEFAULT_HABITS,
      tasks,
      {},
      DEFAULT_SCHEDULE,
      '2027-01-01',
      now,
      0,
    );

    expect(timeline.items.some((i) => i.kind === 'task' && i.task?.id === 'task_1')).toBe(true);
    expect(timeline.items.every((i) => i.endMinutes > i.startMinutes)).toBe(true);
    expect(timeline.nowItem).not.toBeNull();

    const shifted = resolveScheduledTimeline(
      DEFAULT_HABITS,
      tasks,
      {},
      DEFAULT_SCHEDULE,
      '2027-01-01',
      now,
      15,
    );
    const origWake = timeline.items.find((i) => i.habit?.id === 'wake_water')!;
    const shiftedWake = shifted.items.find((i) => i.habit?.id === 'wake_water')!;
    expect(shiftedWake.startMinutes).toBe(origWake.startMinutes + 15);
  });

  it('shifts window boundaries cleanly with zero overlaps for custom anchors', () => {
    const scenarios: ScheduleSettings[] = [
      DEFAULT_SCHEDULE,
      {
        wakeTime: '08:30',
        collegeStart: '10:00',
        collegeEnd: '17:00',
        sleepTime: '00:30',
        notificationsEnabled: true,
      },
      {
        wakeTime: '06:00',
        collegeStart: '08:00',
        collegeEnd: '14:00',
        sleepTime: '22:00',
        notificationsEnabled: true,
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
  });

  it('computes active block countdowns and smart late-block catch-up flags', () => {
    const now = new Date(2027, 0, 1, 17, 30, 0);
    const subset: Habit[] = DEFAULT_HABITS.filter((h) =>
      ['wake_water', 'hydration', 'core_study', 'market_check'].includes(h.id),
    );
    const logs = setEntryStatus({}, '2027-01-01', subset[0], 'done');

    const status = getActiveBlockStatus(now, DEFAULT_SCHEDULE, subset, logs, '2027-01-01');
    expect(status.activeWindow).toBe('afternoon');
    expect(status.remainingMinutes).toBe(30);
    expect(status.hasCatchUp).toBe(true);
    expect(status.totalMissedPendingCount).toBe(1);

    const recovered = setBatchLowStatus(
      logs,
      '2027-01-01',
      subset,
      status.missedWindows.flatMap((w) => w.pendingHabitIds),
    );
    expect(
      getActiveBlockStatus(now, DEFAULT_SCHEDULE, subset, recovered, '2027-01-01').hasCatchUp,
    ).toBe(false);
  });

  it('generates a Mon–Sun aligned 12-week heatmap & exact delta math', () => {
    const data = generateAlignedHeatmap12Weeks(DEFAULT_HABITS, {}, '2027-01-01');
    expect(data.columns).toHaveLength(12);
    for (const col of data.columns) {
      expect(col[0].weekday).toBe(1);
      expect(col[6].weekday).toBe(0);
    }

    const m: Habit = {
      id: 'm1',
      title: 'Morning',
      window: 'morning',
      cadence: [0, 1, 2, 3, 4, 5, 6],
      normalTarget: 'Full',
      lowEnergyTarget: 'Min',
    };
    const e: Habit = {
      id: 'e1',
      title: 'Evening',
      window: 'evening',
      cadence: [0, 1, 2, 3, 4, 5, 6],
      normalTarget: 'Full',
      lowEnergyTarget: 'Min',
    };
    let logs: LogsByDate = {};
    for (const d of ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07']) {
      logs = setEntryStatus(logs, d, m, 'done');
    }
    for (const d of ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31']) {
      logs = setEntryStatus(logs, d, m, 'low');
    }

    const report = buildDetailedStatsReport([m, e], logs, '2027-01-07');
    expect(report.weekPercent).toBe(50);
    expect(report.prevWeekPercent).toBe(25);
    expect(report.weekDelta).toBe(25);
    expect(getWindowAdherence([m, e], logs, '2027-01-07', 30).find((w) => w.windowId === 'morning')?.percent).toBe(35);
    expect(getHabitBreakdown30d([m, e], logs, '2027-01-07', 30)[0].habit.id).toBe('e1');
  });

  it('reorders habits and plans reminders for blocks, habits & timed tasks', () => {
    const morningBefore = DEFAULT_HABITS.filter((h) => h.window === 'morning').map((h) => h.id);
    const moved = moveHabitWithinWindow(DEFAULT_HABITS, morningBefore[1], -1);
    expect(moved.filter((h) => h.window === 'morning')[0].id).toBe(morningBefore[1]);

    const tasks: TaskItem[] = [
      {
        id: 'task_r',
        title: 'Revise Physics',
        dateKey: '2027-01-01',
        startTime: '19:30',
        durationMinutes: 30,
        priority: 'high',
        done: false,
        subtasks: [],
        createdAt: '2027-01-01T10:00:00.000Z',
      },
    ];
    const plan = buildReminderPlan(DEFAULT_HABITS, DEFAULT_SCHEDULE, tasks);
    // 5 window reminders + 1 timed task reminder
    expect(plan).toHaveLength(6);
    expect(plan.some((r) => r.hhmm === '19:30' && r.title.includes('Revise Physics'))).toBe(true);
  });
});
