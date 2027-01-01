import type {
  ActiveBlockStatus,
  Habit,
  LogsByDate,
  MissedWindowInfo,
  ScheduleSettings,
  WindowId,
  WindowSlot,
} from '../types';
import {
  getEntry,
  getHabitsForDate,
  toLocalDateKey,
  WINDOW_BY_ID,
} from './habits';

export const DEFAULT_SCHEDULE: ScheduleSettings = {
  wakeTime: '07:00',
  collegeStart: '09:30',
  collegeEnd: '16:00',
  sleepTime: '23:30',
  notificationsEnabled: true,
};

const TIME_RE = /^(\d{1,2}):(\d{2})$/;

export function cloneDefaultSchedule(): ScheduleSettings {
  return { ...DEFAULT_SCHEDULE };
}

export function isValidTimeString(value: string): boolean {
  const m = TIME_RE.exec(value.trim());
  if (!m) return false;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h >= 0 && h <= 23 && min >= 0 && min <= 59;
}

export function parseTimeToMinutes(value: string, fallbackMinutes = 420): number {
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

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function makeSlot(id: WindowId, startMinutes: number, endMinutes: number): WindowSlot {
  const meta = WINDOW_BY_ID[id];
  const startLabel = formatClock12(startMinutes);
  const endLabel = formatClock12(endMinutes);
  return {
    id,
    label: meta.label,
    pillLabel: meta.pillLabel,
    startMinutes,
    endMinutes,
    startLabel,
    endLabel,
    rangeLabel: `${startLabel} – ${endLabel}`,
  };
}

/**
 * Computes 5 strictly ascending, non-overlapping dynamic window slots
 * anchored to wakeTime, collegeStart, collegeEnd, and sleepTime.
 * Handles post-midnight sleep times cleanly (e.g. "00:30").
 */
export function computeWindowSlots(schedule: ScheduleSettings): WindowSlot[] {
  const wake = parseTimeToMinutes(schedule.wakeTime, 7 * 60);
  let sleep = parseTimeToMinutes(schedule.sleepTime, 23 * 60 + 30);
  if (sleep <= wake) {
    sleep += 1440;
  }

  // Ensure awake span is at least 5 hours (300m) so all 5 blocks fit cleanly.
  if (sleep - wake < 300) {
    sleep = wake + 300;
  }

  const rawCollegeStart = parseTimeToMinutes(schedule.collegeStart, 9 * 60 + 30);
  const rawCollegeEnd = parseTimeToMinutes(schedule.collegeEnd, 16 * 60);

  let cStart = rawCollegeStart;
  if (cStart < wake) cStart += 1440;
  cStart = clamp(cStart, wake + 30, sleep - 150);

  let cEnd = rawCollegeEnd;
  if (cEnd <= cStart) cEnd += 1440;
  cEnd = clamp(cEnd, cStart + 30, sleep - 90);

  const postCollege = sleep - cEnd;
  let afternoonEnd: number;
  let nightStart: number;

  if (postCollege <= 150) {
    const aftDur = Math.max(30, roundTo15(postCollege * 0.34));
    const nightDur = Math.max(30, roundTo15(postCollege * 0.33));
    afternoonEnd = cEnd + aftDur;
    nightStart = sleep - nightDur;
  } else {
    const aftDur = clamp(roundTo15(postCollege * 0.27), 45, 120);
    const nightDur = clamp(roundTo15(postCollege * 0.2), 60, 120);
    afternoonEnd = cEnd + aftDur;
    nightStart = sleep - nightDur;
  }

  // Final strict monotonicity guard: cEnd < afternoonEnd < nightStart < sleep
  if (afternoonEnd >= nightStart - 30) {
    const mid = cEnd + Math.floor((sleep - cEnd) * 0.34);
    const late = cEnd + Math.floor((sleep - cEnd) * 0.68);
    afternoonEnd = Math.max(cEnd + 30, mid);
    nightStart = Math.max(afternoonEnd + 30, Math.min(sleep - 30, late));
  }

  return [
    makeSlot('morning', wake, cStart),
    makeSlot('midday', cStart, cEnd),
    makeSlot('afternoon', cEnd, afternoonEnd),
    makeSlot('evening', afternoonEnd, nightStart),
    makeSlot('night', nightStart, sleep),
  ];
}

export function getWindowSlotMap(
  schedule: ScheduleSettings,
): Record<WindowId, WindowSlot> {
  const slots = computeWindowSlots(schedule);
  return slots.reduce(
    (acc, slot) => {
      acc[slot.id] = slot;
      return acc;
    },
    {} as Record<WindowId, WindowSlot>,
  );
}

/**
 * Evaluates live schedule status, countdowns, day progress, and missed
 * earlier blocks for smart low-energy catch-up.
 */
export function getActiveBlockStatus(
  now: Date,
  schedule: ScheduleSettings,
  habits: Habit[],
  logs: LogsByDate,
  dateKeyOverride?: string,
): ActiveBlockStatus {
  const slots = computeWindowSlots(schedule);
  const wake = slots[0].startMinutes;
  const sleep = slots[slots.length - 1].endMinutes;
  const awakeSpan = Math.max(1, sleep - wake);

  const rawMin = now.getHours() * 60 + now.getMinutes();
  // Shift early post-midnight hours forward when sleepTime crosses midnight.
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
    nextLabel = `Next: ${slots[0].pillLabel.charAt(0)}${slots[0].pillLabel.slice(1).toLowerCase()} · ${slots[0].startLabel}`;
  } else if (isPastSleep) {
    const untilWake = (wake + 1440 - evalMin) % 1440 || 1440;
    remainingMinutes = untilWake;
    remainingLabel = `Sleep · ${formatDurationShort(untilWake)} to wake`;
    nextLabel = `Next: Morning · ${slots[0].startLabel}`;
  } else {
    remainingMinutes = Math.max(0, activeSlot.endMinutes - evalMin);
    remainingLabel = `${formatDurationShort(remainingMinutes)} left`;
    const nextName =
      nextSlot.id === 'midday'
        ? 'College'
        : nextSlot.pillLabel.charAt(0) + nextSlot.pillLabel.slice(1).toLowerCase();
    nextLabel = `Next: ${nextName} · ${nextSlot.startLabel}`;
  }

  const dayProgress = isPreWake
    ? 0
    : isPastSleep
      ? 1
      : clamp((evalMin - wake) / awakeSpan, 0, 1);

  const dateKey = dateKeyOverride ?? toLocalDateKey(now);
  const scheduledToday = getHabitsForDate(habits, dateKey);
  const missedWindows: MissedWindowInfo[] = [];

  for (const slot of slots) {
    if (evalMin >= slot.endMinutes) {
      const pendingIds = scheduledToday
        .filter(
          (h) =>
            h.window === slot.id &&
            !h.optional &&
            getEntry(logs, dateKey, h.id).status === 'none',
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

  return {
    wakeTime,
    collegeStart,
    collegeEnd,
    sleepTime,
    notificationsEnabled,
  };
}
