import type {
  ActiveBlockStatus,
  Habit,
  HolidayCountdownInfo,
  LogsByDate,
  MissedWindowInfo,
  ScheduledItem,
  ScheduledItemStatus,
  ScheduledTimeline,
  ScheduleMode,
  ScheduleSettings,
  TaskItem,
  WindowId,
  WindowSlot,
} from '../types';
import {
  diffDateKeys,
  getEntry,
  getHabitsForDate,
  isValidDateKey,
  toLocalDateKey,
  WINDOW_BY_ID,
} from './habits';

export const DEFAULT_HOLIDAY_START = '2027-01-01';
export const DEFAULT_HOLIDAY_END = '2027-02-04';

export const DEFAULT_SCHEDULE: ScheduleSettings = {
  wakeTime: '07:30',
  collegeStart: '09:30',
  collegeEnd: '16:00',
  sleepTime: '23:30',
  notificationsEnabled: true,
  modePref: 'auto',
  holidayStart: DEFAULT_HOLIDAY_START,
  holidayEnd: DEFAULT_HOLIDAY_END,
};

const TIME_RE = /^(\d{1,2}):(\d{2})$/;

export function cloneDefaultSchedule(): ScheduleSettings {
  return { ...DEFAULT_SCHEDULE };
}

/** Resolves whether `dateKey` runs in Holiday Mode or College Mode. */
export function resolveScheduleMode(
  schedule: ScheduleSettings,
  dateKey: string,
): ScheduleMode {
  const pref = schedule.modePref ?? 'auto';
  if (pref === 'holiday' || pref === 'college') return pref;

  const start = schedule.holidayStart ?? DEFAULT_HOLIDAY_START;
  const end = schedule.holidayEnd ?? DEFAULT_HOLIDAY_END;
  if (isValidDateKey(start) && isValidDateKey(end) && dateKey >= start && dateKey <= end) {
    return 'holiday';
  }
  return 'college';
}

export function getHolidayCountdown(
  schedule: ScheduleSettings,
  dateKey: string,
): HolidayCountdownInfo {
  const mode = resolveScheduleMode(schedule, dateKey);
  const start = schedule.holidayStart ?? DEFAULT_HOLIDAY_START;
  const end = schedule.holidayEnd ?? DEFAULT_HOLIDAY_END;

  if (mode === 'holiday' && isValidDateKey(start) && isValidDateKey(end) && end >= start) {
    const totalDays = Math.max(1, diffDateKeys(start, end) + 1);
    const dayNumber = Math.max(1, Math.min(totalDays, diffDateKeys(start, dateKey) + 1));
    const daysLeft = Math.max(0, diffDateKeys(dateKey, end));
    return {
      mode,
      dayNumber,
      totalDays,
      daysLeft,
      label: `Holiday · Day ${dayNumber} of ${totalDays}`,
    };
  }

  return {
    mode,
    dayNumber: 0,
    totalDays: 0,
    daysLeft: 0,
    label: mode === 'holiday' ? 'Holiday Mode' : 'College Mode',
  };
}

export function isValidTimeString(value: string): boolean {
  const m = TIME_RE.exec(value.trim());
  if (!m) return false;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h >= 0 && h <= 23 && min >= 0 && min <= 59;
}

export function parseTimeToMinutes(value: string, fallbackMinutes = 450): number {
  const m = TIME_RE.exec(value.trim());
  if (!m) return fallbackMinutes;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return fallbackMinutes;
  return h * 60 + min;
}

export function formatMinutesToHHMM(totalMinutes: number): string {
  const norm = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatClock12(totalMinutes: number): string {
  const norm = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(norm / 60);
  const m = norm % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatDurationShort(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function roundTo15(value: number): number {
  return Math.round(value / 15) * 15;
}

function roundTo5(value: number): number {
  return Math.round(value / 5) * 5;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function makeSlot(
  id: WindowId,
  startMinutes: number,
  endMinutes: number,
  labelOverride?: string,
): WindowSlot {
  const meta = WINDOW_BY_ID[id];
  const startLabel = formatClock12(startMinutes);
  const endLabel = formatClock12(endMinutes);
  return {
    id,
    label: labelOverride ?? meta.label,
    pillLabel: meta.pillLabel,
    startMinutes,
    endMinutes,
    startLabel,
    endLabel,
    rangeLabel: `${startLabel} – ${endLabel}`,
  };
}

/**
 * Computes 5 strictly ascending, non-overlapping dynamic window slots.
 * Automatically adjusts midday labels & proportions for Holiday Mode vs College Mode.
 */
export function computeWindowSlots(
  schedule: ScheduleSettings,
  mode: ScheduleMode = 'college',
): WindowSlot[] {
  const wake = parseTimeToMinutes(schedule.wakeTime, 7 * 60 + 30);
  let sleep = parseTimeToMinutes(schedule.sleepTime, 23 * 60 + 30);
  if (sleep <= wake) sleep += 1440;
  if (sleep - wake < 300) sleep = wake + 300;

  let cStart: number;
  let cEnd: number;

  if (mode === 'holiday') {
    // Holiday Mode: Morning (~2h), Deep Focus + Midday (until 4:30 PM), Movement, Evening, Night
    cStart = clamp(wake + 120, wake + 60, sleep - 240);
    cEnd = clamp(16 * 60 + 30, cStart + 120, sleep - 150);
  } else {
    const rawCollegeStart = parseTimeToMinutes(schedule.collegeStart, 9 * 60 + 30);
    const rawCollegeEnd = parseTimeToMinutes(schedule.collegeEnd, 16 * 60);
    cStart = rawCollegeStart < wake ? rawCollegeStart + 1440 : rawCollegeStart;
    cStart = clamp(cStart, wake + 30, sleep - 150);
    cEnd = rawCollegeEnd <= cStart ? rawCollegeEnd + 1440 : rawCollegeEnd;
    cEnd = clamp(cEnd, cStart + 30, sleep - 90);
  }

  const postMid = sleep - cEnd;
  let afternoonEnd: number;
  let nightStart: number;

  if (postMid <= 150) {
    const aftDur = Math.max(30, roundTo15(postMid * 0.34));
    const nightDur = Math.max(30, roundTo15(postMid * 0.33));
    afternoonEnd = cEnd + aftDur;
    nightStart = sleep - nightDur;
  } else {
    const aftDur = clamp(roundTo15(postMid * 0.25), 45, 110);
    const nightDur = clamp(roundTo15(postMid * 0.2), 60, 105);
    afternoonEnd = cEnd + aftDur;
    nightStart = sleep - nightDur;
  }

  if (afternoonEnd >= nightStart - 30) {
    const mid = cEnd + Math.floor((sleep - cEnd) * 0.34);
    const late = cEnd + Math.floor((sleep - cEnd) * 0.68);
    afternoonEnd = Math.max(cEnd + 30, mid);
    nightStart = Math.max(afternoonEnd + 30, Math.min(sleep - 30, late));
  }

  return [
    makeSlot('morning', wake, cStart, 'Morning'),
    makeSlot(
      'midday',
      cStart,
      cEnd,
      mode === 'holiday' ? 'Deep Focus & Midday' : 'College / Midday',
    ),
    makeSlot('afternoon', cEnd, afternoonEnd, 'Movement & Reset'),
    makeSlot('evening', afternoonEnd, nightStart, 'Evening'),
    makeSlot('night', nightStart, sleep, 'Night Wind-Down'),
  ];
}

export function getWindowSlotMap(
  schedule: ScheduleSettings,
  mode: ScheduleMode = 'college',
): Record<WindowId, WindowSlot> {
  const slots = computeWindowSlots(schedule, mode);
  return slots.reduce(
    (acc, slot) => {
      acc[slot.id] = slot;
      return acc;
    },
    {} as Record<WindowId, WindowSlot>,
  );
}

function findWindowForMinutes(slots: WindowSlot[], minutes: number): WindowId {
  for (const slot of slots) {
    if (minutes >= slot.startMinutes && minutes < slot.endMinutes) {
      return slot.id;
    }
  }
  return minutes < slots[0].startMinutes ? slots[0].id : slots[slots.length - 1].id;
}

export function computeScheduledTimeline(
  habits: Habit[],
  tasks: TaskItem[],
  schedule: ScheduleSettings,
  dateKey: string,
  now: Date,
  shiftMinutes = 0,
): ScheduledTimeline {
  const mode = resolveScheduleMode(schedule, dateKey);
  const slots = computeWindowSlots(schedule, mode);
  const wake = slots[0].startMinutes;
  const sleep = slots[slots.length - 1].endMinutes;
  const todayKey = toLocalDateKey(now);
  const isToday = dateKey === todayKey;

  const rawNowMin = now.getHours() * 60 + now.getMinutes();
  const evalMin = sleep > 1440 && rawNowMin < wake ? rawNowMin + 1440 : rawNowMin;

  const scheduledHabits = getHabitsForDate(habits, dateKey, mode);
  const rawItems: ScheduledItem[] = [];

  for (const slot of slots) {
    const winHabits = scheduledHabits.filter((h) => h.window === slot.id);
    if (winHabits.length === 0) continue;

    const slotSpan = Math.max(15, slot.endMinutes - slot.startMinutes);
    const totalRequested = winHabits.reduce(
      (sum, h) => sum + Math.max(5, h.durationMinutes ?? h.timerMinutes ?? 15),
      0,
    );

    const hasExplicitAnchors = winHabits.some((h) => Boolean(h.scheduledTime));
    const scale = totalRequested > slotSpan ? slotSpan / totalRequested : 1;

    const gapTotal = Math.max(0, slotSpan - totalRequested);
    const gapBetween =
      winHabits.length > 1
        ? Math.min(15, Math.floor(gapTotal / winHabits.length / 5) * 5)
        : 0;

    let cursor = slot.startMinutes;

    winHabits.forEach((habit, idx) => {
      const baseDur = Math.max(5, habit.durationMinutes ?? habit.timerMinutes ?? 15);
      const dur = Math.max(5, roundTo5(baseDur * scale));

      let start = cursor;
      if (hasExplicitAnchors && habit.scheduledTime) {
        let parsed = parseTimeToMinutes(habit.scheduledTime, start);
        if (sleep > 1440 && parsed < wake) parsed += 1440;
        if (parsed >= slot.startMinutes && parsed + 5 <= slot.endMinutes) {
          start = Math.max(cursor, parsed);
        }
      }

      if (start + dur > slot.endMinutes) {
        start = Math.max(slot.startMinutes, slot.endMinutes - dur);
      }

      const appliedShift = shiftMinutes > 0 ? shiftMinutes : 0;
      const finalStart =
        appliedShift > 0 ? Math.min(sleep - dur, start + appliedShift) : start;
      const finalEnd = Math.min(sleep + 60, finalStart + dur);

      rawItems.push({
        kind: 'habit',
        key: `habit:${habit.id}`,
        windowId: slot.id,
        startMinutes: finalStart,
        endMinutes: finalEnd,
        durationMinutes: Math.max(5, finalEnd - finalStart),
        startLabel: formatClock12(finalStart),
        endLabel: formatClock12(finalEnd),
        rangeLabel: `${formatClock12(finalStart)} – ${formatClock12(finalEnd)}`,
        state: 'upcoming',
        habit,
      });

      cursor = start + dur + (idx < winHabits.length - 1 ? gapBetween : 0);
    });
  }

  const dateTasks = tasks.filter((t) => t.dateKey === dateKey);
  for (const task of dateTasks) {
    const dur = Math.max(5, Math.min(240, task.durationMinutes || 20));
    let start = slots[3].startMinutes;
    if (task.startTime) {
      let parsed = parseTimeToMinutes(task.startTime, start);
      if (sleep > 1440 && parsed < wake) parsed += 1440;
      start = parsed;
    } else if (isToday) {
      start = Math.min(sleep - dur, Math.max(wake, roundTo15(evalMin + 10)));
    }
    const end = start + dur;
    rawItems.push({
      kind: 'task',
      key: `task:${task.id}`,
      windowId: findWindowForMinutes(slots, start),
      startMinutes: start,
      endMinutes: end,
      durationMinutes: dur,
      startLabel: formatClock12(start),
      endLabel: formatClock12(end),
      rangeLabel: `${formatClock12(start)} – ${formatClock12(end)}`,
      state: task.done ? 'done' : 'upcoming',
      task,
    });
  }

  rawItems.sort((a, b) => {
    if (a.startMinutes !== b.startMinutes) return a.startMinutes - b.startMinutes;
    if (a.kind !== b.kind) return a.kind === 'task' ? -1 : 1;
    return a.key.localeCompare(b.key);
  });

  return {
    slots,
    items: rawItems,
    nowItem: null,
    nextItem: null,
    overdueItems: [],
    shiftMinutes,
  };
}

export function resolveScheduledTimeline(
  habits: Habit[],
  tasks: TaskItem[],
  logs: LogsByDate,
  schedule: ScheduleSettings,
  dateKey: string,
  now: Date,
  shiftMinutes = 0,
): ScheduledTimeline {
  const base = computeScheduledTimeline(habits, tasks, schedule, dateKey, now, shiftMinutes);
  const wake = base.slots[0].startMinutes;
  const sleep = base.slots[base.slots.length - 1].endMinutes;
  const isToday = dateKey === toLocalDateKey(now);
  const rawMin = now.getHours() * 60 + now.getMinutes();
  const evalMin = sleep > 1440 && rawMin < wake ? rawMin + 1440 : rawMin;

  let nowItem: ScheduledItem | null = null;
  let nextIndex = -1;
  const overdueItems: ScheduledItem[] = [];
  const resolved: ScheduledItem[] = [];

  for (let i = 0; i < base.items.length; i++) {
    const item = base.items[i];
    let startMin = item.startMinutes;
    let endMin = item.endMinutes;
    let status: ScheduledItemStatus = 'upcoming';

    if (item.kind === 'habit' && item.habit) {
      const entry = getEntry(logs, dateKey, item.habit.id);
      if (entry.snoozedUntilMinutes && entry.snoozedUntilMinutes > startMin) {
        startMin = entry.snoozedUntilMinutes;
        endMin = startMin + item.durationMinutes;
      }

      if (entry.status === 'done') {
        status = 'done';
      } else if (entry.status === 'low') {
        status = 'low';
      } else if (entry.skipped) {
        status = 'skipped';
      } else if (isToday) {
        if (evalMin >= startMin && evalMin < endMin) {
          status = 'now';
        } else if (evalMin >= endMin) {
          status = 'overdue';
        }
      }
    } else if (item.kind === 'task' && item.task) {
      if (item.task.done) {
        status = 'done';
      } else if (isToday) {
        if (evalMin >= startMin && evalMin < endMin) {
          status = 'now';
        } else if (evalMin >= endMin) {
          status = 'overdue';
        }
      }
    }

    const updated: ScheduledItem = {
      ...item,
      startMinutes: startMin,
      endMinutes: endMin,
      startLabel: formatClock12(startMin),
      endLabel: formatClock12(endMin),
      rangeLabel: `${formatClock12(startMin)} – ${formatClock12(endMin)}`,
      state: status,
    };
    resolved.push(updated);

    if (status === 'now' && !nowItem) {
      nowItem = updated;
    } else if (status === 'overdue') {
      overdueItems.push(updated);
    } else if (status === 'upcoming' && nextIndex === -1) {
      nextIndex = i;
    }
  }

  let nextItem: ScheduledItem | null = null;
  if (nextIndex >= 0) {
    resolved[nextIndex] = { ...resolved[nextIndex], state: 'next' };
    nextItem = resolved[nextIndex];
  }

  return {
    slots: base.slots,
    items: resolved,
    nowItem,
    nextItem,
    overdueItems,
    shiftMinutes,
  };
}

export function getActiveBlockStatus(
  now: Date,
  schedule: ScheduleSettings,
  habits: Habit[],
  logs: LogsByDate,
  dateKeyOverride?: string,
): ActiveBlockStatus {
  const dateKey = dateKeyOverride ?? toLocalDateKey(now);
  const mode = resolveScheduleMode(schedule, dateKey);
  const slots = computeWindowSlots(schedule, mode);
  const wake = slots[0].startMinutes;
  const sleep = slots[slots.length - 1].endMinutes;
  const awakeSpan = Math.max(1, sleep - wake);

  const rawMin = now.getHours() * 60 + now.getMinutes();
  const evalMin = sleep > 1440 && rawMin < wake ? rawMin + 1440 : rawMin;

  const isPreWake = evalMin < wake;
  const isPastSleep = evalMin >= sleep;

  let activeIndex = slots.length - 1;
  if (isPreWake) {
    activeIndex = 0;
  } else if (isPastSleep) {
    activeIndex = slots.length - 1;
  } else {
    const found = slots.findIndex(
      (s) => evalMin >= s.startMinutes && evalMin < s.endMinutes,
    );
    activeIndex = found >= 0 ? found : slots.length - 1;
  }

  const activeSlot = slots[activeIndex];
  const nextSlot =
    isPreWake
      ? slots[0]
      : activeIndex < slots.length - 1
        ? slots[activeIndex + 1]
        : slots[0];

  let remainingMinutes = 0;
  let remainingLabel = '';
  let nextLabel = '';

  if (isPreWake) {
    remainingMinutes = wake - evalMin;
    remainingLabel = `Starts in ${formatDurationShort(remainingMinutes)}`;
    nextLabel = `Next: Morning · ${slots[0].startLabel}`;
  } else if (isPastSleep) {
    const untilWake = (wake + 1440 - evalMin) % 1440 || 1440;
    remainingMinutes = untilWake;
    remainingLabel = `Rest · ${formatDurationShort(untilWake)} to wake`;
    nextLabel = `Next: Morning · ${slots[0].startLabel}`;
  } else {
    remainingMinutes = Math.max(0, activeSlot.endMinutes - evalMin);
    remainingLabel = `${formatDurationShort(remainingMinutes)} left`;
    nextLabel = `Next: ${nextSlot.label} · ${nextSlot.startLabel}`;
  }

  const dayProgress = isPreWake
    ? 0
    : isPastSleep
      ? 1
      : clamp((evalMin - wake) / awakeSpan, 0, 1);

  const scheduledToday = getHabitsForDate(habits, dateKey, mode);
  const missedWindows: MissedWindowInfo[] = [];

  for (const slot of slots) {
    if (evalMin >= slot.endMinutes) {
      const pendingIds = scheduledToday
        .filter(
          (h) =>
            h.window === slot.id &&
            !h.optional &&
            getEntry(logs, dateKey, h.id).status === 'none' &&
            !getEntry(logs, dateKey, h.id).skipped,
        )
        .map((h) => h.id);

      if (pendingIds.length > 0) {
        missedWindows.push({
          windowId: slot.id,
          label: slot.label,
          rangeLabel: slot.rangeLabel,
          pendingHabitIds: pendingIds,
          pendingCount: pendingIds.length,
        });
      }
    }
  }

  const totalMissedPendingCount = missedWindows.reduce(
    (sum, item) => sum + item.pendingCount,
    0,
  );

  return {
    activeWindow: activeSlot.id,
    activeSlot,
    nextSlot,
    isPreWake,
    isPastSleep,
    remainingMinutes,
    remainingLabel,
    nextLabel,
    dayProgress,
    missedWindows,
    totalMissedPendingCount,
    hasCatchUp: totalMissedPendingCount > 0,
  };
}

export function sanitizeSchedule(raw: unknown): ScheduleSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return cloneDefaultSchedule();
  }
  const obj = raw as Record<string, unknown>;
  const wakeTime =
    typeof obj.wakeTime === 'string' && isValidTimeString(obj.wakeTime)
      ? formatMinutesToHHMM(parseTimeToMinutes(obj.wakeTime))
      : DEFAULT_SCHEDULE.wakeTime;
  const collegeStart =
    typeof obj.collegeStart === 'string' && isValidTimeString(obj.collegeStart)
      ? formatMinutesToHHMM(parseTimeToMinutes(obj.collegeStart))
      : DEFAULT_SCHEDULE.collegeStart;
  const collegeEnd =
    typeof obj.collegeEnd === 'string' && isValidTimeString(obj.collegeEnd)
      ? formatMinutesToHHMM(parseTimeToMinutes(obj.collegeEnd))
      : DEFAULT_SCHEDULE.collegeEnd;
  const sleepTime =
    typeof obj.sleepTime === 'string' && isValidTimeString(obj.sleepTime)
      ? formatMinutesToHHMM(parseTimeToMinutes(obj.sleepTime))
      : DEFAULT_SCHEDULE.sleepTime;
  const notificationsEnabled =
    typeof obj.notificationsEnabled === 'boolean'
      ? obj.notificationsEnabled
      : DEFAULT_SCHEDULE.notificationsEnabled;
  const modePref =
    obj.modePref === 'auto' || obj.modePref === 'holiday' || obj.modePref === 'college'
      ? obj.modePref
      : 'auto';
  const holidayStart =
    typeof obj.holidayStart === 'string' && isValidDateKey(obj.holidayStart)
      ? obj.holidayStart
      : DEFAULT_HOLIDAY_START;
  const holidayEnd =
    typeof obj.holidayEnd === 'string' && isValidDateKey(obj.holidayEnd)
      ? obj.holidayEnd
      : DEFAULT_HOLIDAY_END;

  return {
    wakeTime,
    collegeStart,
    collegeEnd,
    sleepTime,
    notificationsEnabled,
    modePref,
    holidayStart,
    holidayEnd,
  };
}
