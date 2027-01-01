import { describe, expect, it } from 'vitest';
import { DEFAULT_HABITS } from '../data/defaultHabits';
import { buildReminderPlan } from '../native/bridge';
import {
  exportStateToJson,
  importStateFromJson,
  SCHEMA_VERSION,
} from '../save/storage';
import type { Habit, LogsByDate, ScheduleSettings, TaskItem } from '../types';
import {
  computeLiveFocusState,
  getAtmosphereForHour,
  getDailyGroundingLine,
} from './engine';
import { moveHabitWithinWindow, setBatchLowStatus, setEntryStatus } from './habits';
import {
  computeWindowSlots,
  DEFAULT_SCHEDULE,
  getActiveBlockStatus,
  getHolidayCountdown,
  resolveScheduledTimeline,
  resolveScheduleMode,
} from './schedule';
import {
  buildDetailedStatsReport,
  generateAlignedHeatmap12Weeks,
  getHabitBreakdown30d,
  getWindowAdherence,
} from './stats';

describe('Habit OS v6 — circadian engine, holiday auto-mode, reminders & stats', () => {
  it('auto-detects 35-day Holiday Mode (Jan 1 – Feb 4) and maps circadian atmospheres', () => {
    expect(resolveScheduleMode(DEFAULT_SCHEDULE, '2027-01-01')).toBe('holiday');
    expect(resolveScheduleMode(DEFAULT_SCHEDULE, '2027-02-04')).toBe('holiday');
    expect(resolveScheduleMode(DEFAULT_SCHEDULE, '2027-02-05')).toBe('college');

    expect(getAtmosphereForHour(7)).toBe('dawn');
    expect(getAtmosphereForHour(13)).toBe('day');
    expect(getAtmosphereForHour(18)).toBe('dusk');
    expect(getAtmosphereForHour(23)).toBe('night');
    expect(getDailyGroundingLine('2027-01-01').length).toBeGreaterThan(10);

    const day1 = getHolidayCountdown(DEFAULT_SCHEDULE, '2027-01-01');
    expect(day1.dayNumber).toBe(1);
    expect(day1.totalDays).toBe(35);
    expect(day1.label).toBe('Holiday · Day 1 of 35');
  });

  it('surfaces ONLY one focus item at a time and activates Night Brief after 9 PM with Tomorrow tags', () => {
    const nightNow = new Date(2027, 0, 1, 21, 45, 0);
    const focus = computeLiveFocusState(
      DEFAULT_HABITS,
      [],
      {},
      DEFAULT_SCHEDULE,
      nightNow,
      0,
    );

    expect(focus.mode).toBe('holiday');
    expect(focus.showNightSummary).toBe(true);
    expect(focus.primaryItem).not.toBeNull();
    expect(focus.tomorrowBrief.dateKey).toBe('2027-01-02');

    const sunNight = new Date(2027, 0, 3, 22, 0, 0);
    const sunFocus = computeLiveFocusState(
      DEFAULT_HABITS,
      [],
      {},
      DEFAULT_SCHEDULE,
      sunNight,
      0,
    );
    expect(sunFocus.tomorrowBrief.specialTags).toContain('HOME WORKOUT');
    expect(sunFocus.tomorrowBrief.specialTags).toContain('SERUM');
  });

  it('schedules exact individual habit reminders + timed tasks', () => {
    const refDate = new Date(2027, 0, 1, 8, 0, 0); // Friday Jan 1 (Holiday)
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
    const plan = buildReminderPlan(DEFAULT_HABITS, DEFAULT_SCHEDULE, tasks, refDate);
    expect(plan.some((r) => r.title === 'Sunlight Walk & Pranayama')).toBe(true);
    expect(plan.some((r) => r.title === 'Family Dinner & Stroll')).toBe(true);
    expect(plan.some((r) => r.hhmm === '19:30' && r.title.includes('Revise Physics'))).toBe(true);
  });

  it('migrates legacy v2 backups cleanly to v3 while enriching defaults', () => {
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
    expect(result.state.habits[0].steps?.length).toBeGreaterThan(0);

    const reimported = importStateFromJson(exportStateToJson(result.state));
    expect(reimported.ok).toBe(true);
  });

  it('distributes habits and dated tasks into non-overlapping slots with +15m shift', () => {
    const now = new Date(2027, 0, 1, 16, 45, 0);
    const tasks: TaskItem[] = [
      {
        id: 'task_1',
        title: 'Submit assignment PDF',
        dateKey: '2027-01-01',
        startTime: '17:30',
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

  it('computes strictly ascending window boundaries, catch-up flags & stats accurately', () => {
    const scenarios: ScheduleSettings[] = [
      DEFAULT_SCHEDULE,
      {
        wakeTime: '08:30',
        collegeStart: '10:00',
        collegeEnd: '17:00',
        sleepTime: '00:30',
        notificationsEnabled: true,
      },
    ];

    for (const schedule of scenarios) {
      for (const mode of ['holiday', 'college'] as const) {
        const slots = computeWindowSlots(schedule, mode);
        expect(slots).toHaveLength(5);
        for (let i = 0; i < slots.length; i++) {
          expect(slots[i].endMinutes).toBeGreaterThan(slots[i].startMinutes);
          if (i > 0) expect(slots[i].startMinutes).toBe(slots[i - 1].endMinutes);
        }
      }
    }

    const now = new Date(2027, 0, 1, 17, 30, 0);
    const subset: Habit[] = DEFAULT_HABITS.filter((h) =>
      ['wake_water', 'hydration', 'core_study', 'market_check'].includes(h.id),
    );
    const logs = setEntryStatus({}, '2027-01-01', subset[0], 'done');
    const status = getActiveBlockStatus(now, DEFAULT_SCHEDULE, subset, logs, '2027-01-01');
    expect(status.hasCatchUp).toBe(true);

    const recovered = setBatchLowStatus(
      logs,
      '2027-01-01',
      subset,
      status.missedWindows.flatMap((w) => w.pendingHabitIds),
    );
    expect(
      getActiveBlockStatus(now, DEFAULT_SCHEDULE, subset, recovered, '2027-01-01').hasCatchUp,
    ).toBe(false);

    expect(generateAlignedHeatmap12Weeks(DEFAULT_HABITS, {}, '2027-01-01').columns).toHaveLength(12);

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
    let sLogs: LogsByDate = {};
    for (const d of ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07']) {
      sLogs = setEntryStatus(sLogs, d, m, 'done');
    }
    for (const d of ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31']) {
      sLogs = setEntryStatus(sLogs, d, m, 'low');
    }

    const report = buildDetailedStatsReport([m, e], sLogs, '2027-01-07');
    expect(report.weekDelta).toBe(25);
    expect(getWindowAdherence([m, e], sLogs, '2027-01-07', 30).find((w) => w.windowId === 'morning')?.percent).toBe(35);
    expect(getHabitBreakdown30d([m, e], sLogs, '2027-01-07', 30)[0].habit.id).toBe('e1');

    const morningBefore = DEFAULT_HABITS.filter((h) => h.window === 'morning').map((h) => h.id);
    const moved = moveHabitWithinWindow(DEFAULT_HABITS, morningBefore[1], -1);
    expect(moved.filter((h) => h.window === 'morning')[0].id).toBe(morningBefore[1]);
  });
});
