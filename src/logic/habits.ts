import type {
  CompletionStatus,
  DayCompletionStats,
  Habit,
  HabitIconId,
  HabitLogEntry,
  HabitStep,
  HeatmapCell,
  LogsByDate,
  ScheduleMode,
  WeekStripDay,
  WindowId,
  WindowMeta,
} from '../types';

export const WINDOWS: WindowMeta[] = [
  { id: 'morning', label: 'Morning', pillLabel: 'MORNING', timeHint: '7–10 AM' },
  {
    id: 'midday',
    label: 'Mid-Day Focus',
    pillLabel: 'MIDDAY',
    timeHint: '10 AM–4 PM',
  },
  {
    id: 'afternoon',
    label: 'Late Afternoon',
    pillLabel: 'AFTERNOON',
    timeHint: '4–6 PM',
  },
  { id: 'evening', label: 'Evening', pillLabel: 'EVENING', timeHint: '6–10 PM' },
  { id: 'night', label: 'Night', pillLabel: 'NIGHT', timeHint: '10–11:30 PM' },
];

export const WINDOW_BY_ID: Record<WindowId, WindowMeta> = WINDOWS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<WindowId, WindowMeta>,
);

const WEEKDAY_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const WEEKDAY_SINGLE = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTH_SHORT = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
];

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function isValidDateKey(key: string): boolean {
  const match = DATE_KEY_RE.exec(key);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(year, month - 1, day, 12, 0, 0);
  return (
    d.getFullYear() === year &&
    d.getMonth() === month - 1 &&
    d.getDate() === day
  );
}

export function parseLocalDateKey(dateKey: string): Date {
  const match = DATE_KEY_RE.exec(dateKey);
  if (!match) {
    throw new Error(`Invalid date key: ${dateKey}`);
  }
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const d = parseLocalDateKey(dateKey);
  d.setDate(d.getDate() + deltaDays);
  return toLocalDateKey(d);
}

export function diffDateKeys(startKey: string, endKey: string): number {
  const a = parseLocalDateKey(startKey).getTime();
  const b = parseLocalDateKey(endKey).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function getWeekdayFromDateKey(dateKey: string): number {
  return parseLocalDateKey(dateKey).getDay();
}

export function getMonthShortLabel(dateKey: string): string {
  const d = parseLocalDateKey(dateKey);
  const name = MONTH_SHORT[d.getMonth()];
  return name.charAt(0) + name.slice(1).toLowerCase();
}

export function formatDisplayDate(dateKey: string): string {
  const d = parseLocalDateKey(dateKey);
  return `${WEEKDAY_SHORT[d.getDay()]}, ${MONTH_SHORT[d.getMonth()]} ${d.getDate()}`;
}

export function formatFriendlyDate(dateKey: string): string {
  const d = parseLocalDateKey(dateKey);
  const fullDays = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ];
  const month = getMonthShortLabel(dateKey);
  return `${fullDays[d.getDay()]}, ${month} ${d.getDate()}`;
}

export function getCurrentWindow(hour: number): WindowId {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 5 && h < 10) return 'morning';
  if (h >= 10 && h < 16) return 'midday';
  if (h >= 16 && h < 18) return 'afternoon';
  if (h >= 18 && h < 22) return 'evening';
  return 'night';
}

export function getOrderedWindows(activeWindow: WindowId): WindowMeta[] {
  const active = WINDOW_BY_ID[activeWindow];
  return [active, ...WINDOWS.filter((w) => w.id !== activeWindow)];
}

export function isHabitEnabled(habit: Habit): boolean {
  return habit.enabled !== false;
}

export function isHabitActiveInMode(habit: Habit, mode?: ScheduleMode): boolean {
  if (!mode || !habit.modes || habit.modes.length === 0) return true;
  return habit.modes.includes(mode);
}

export function isHabitScheduledOnDate(
  habit: Habit,
  dateKey: string,
  mode?: ScheduleMode,
): boolean {
  if (!isHabitEnabled(habit)) return false;
  if (!isHabitActiveInMode(habit, mode)) return false;
  const weekday = getWeekdayFromDateKey(dateKey);
  return habit.cadence.includes(weekday);
}

export function getHabitsForDate(
  habits: Habit[],
  dateKey: string,
  mode?: ScheduleMode,
): Habit[] {
  const weekday = getWeekdayFromDateKey(dateKey);
  return habits.filter(
    (h) =>
      isHabitEnabled(h) &&
      isHabitActiveInMode(h, mode) &&
      h.cadence.includes(weekday),
  );
}

export function getContextualBadges(habit: Habit, dateKey: string): string[] {
  if (!habit.badges || habit.badges.length === 0) return [];
  const weekday = getWeekdayFromDateKey(dateKey);
  return habit.badges
    .filter((rule) => rule.weekdays.includes(weekday))
    .map((rule) => rule.label);
}

export function getStepsForDate(habit: Habit, dateKey: string): HabitStep[] {
  if (!habit.steps || habit.steps.length === 0) return [];
  const weekday = getWeekdayFromDateKey(dateKey);
  return habit.steps.filter(
    (s) => !s.weekdays || s.weekdays.length === 0 || s.weekdays.includes(weekday),
  );
}

export function resolveHabitIcon(habit: Habit): HabitIconId {
  if (habit.icon) return habit.icon;
  const id = habit.id.toLowerCase();
  const title = habit.title.toLowerCase();
  if (id.includes('water') || title.includes('water')) return 'droplet';
  if (id.includes('hydrat') || title.includes('hydrat')) return 'bottle';
  if (id.includes('bed') || title.includes('bed')) return 'bed';
  if (id.includes('brush') || title.includes('brush')) return 'brush';
  if (id.includes('oat') || title.includes('breakfast')) return 'bowl';
  if (id.includes('lunch') || id.includes('dinner')) return 'utensils';
  if (id.includes('walk') || title.includes('walk')) return 'walk';
  if (id.includes('note') || title.includes('class')) return 'note';
  if (id.includes('build') || id.includes('plan')) return 'list';
  if (id.includes('groom') || id.includes('skin') || title.includes('skin')) return 'sparkle';
  if (id.includes('college') || title.includes('reset')) return 'home';
  if (id.includes('workout') || title.includes('gym')) return 'dumbbell';
  if (id.includes('fuel') || title.includes('peanut')) return 'peanut';
  if (id.includes('study') || title.includes('study')) return 'book';
  if (id.includes('market') || title.includes('chart')) return 'chart';
  if (id.includes('gam') || title.includes('chill')) return 'gamepad';
  if (id.includes('pillow') || title.includes('phone')) return 'shield';
  if (id.includes('sleep') || title.includes('sleep')) return 'moon';
  if (habit.timerMinutes) return 'clock';
  return 'flame';
}

export function formatCadenceLabel(cadence: number[]): string {
  if (cadence.length === 7) return 'Daily';
  const sorted = [...new Set(cadence)].sort((a, b) => a - b);
  const sig = sorted.join(',');
  if (sig === '1,2,3,4,5') return 'Mon–Fri';
  if (sig === '1,2,3,4,5,6') return 'Mon–Sat';
  if (sig === '0,6') return 'Weekends';
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return sorted.map((d) => names[d]).join(' · ');
}

export function clampHabitCount(count: number, targetCount: number): number {
  const max = Math.max(1, Math.floor(targetCount));
  if (!Number.isFinite(count)) return 0;
  return Math.max(0, Math.min(max, Math.round(count)));
}

export function getEntry(
  logs: LogsByDate,
  dateKey: string,
  habitId: string,
): HabitLogEntry {
  return logs[dateKey]?.[habitId] ?? { status: 'none' };
}

export function statusScore(status: CompletionStatus): number {
  if (status === 'done') return 1;
  if (status === 'low') return 0.5;
  return 0;
}

export function setEntryStatus(
  logs: LogsByDate,
  dateKey: string,
  habit: Habit,
  status: CompletionStatus,
  nowIso?: string,
): LogsByDate {
  const prevDay = logs[dateKey] ?? {};
  const prevEntry = prevDay[habit.id];
  const prevFocus =
    prevEntry?.focusMinutes && prevEntry.focusMinutes > 0
      ? prevEntry.focusMinutes
      : undefined;

  let nextCount = prevEntry?.count;
  if (typeof habit.targetCount === 'number' && habit.targetCount > 0) {
    if (status === 'done') {
      nextCount = habit.targetCount;
    } else if (status === 'none') {
      nextCount = 0;
    } else {
      const current = prevEntry?.count ?? 0;
      nextCount =
        current >= 1 && current < habit.targetCount
          ? current
          : Math.min(1, habit.targetCount);
    }
  }

  let nextSteps = prevEntry?.completedStepIds;
  const activeSteps = getStepsForDate(habit, dateKey);
  if (activeSteps.length > 0) {
    if (status === 'done') {
      nextSteps = activeSteps.map((s) => s.id);
    } else if (status === 'none') {
      nextSteps = undefined;
    }
  }

  const nextDay = { ...prevDay };
  if (
    status === 'none' &&
    (!nextCount || nextCount === 0) &&
    !prevFocus &&
    (!nextSteps || nextSteps.length === 0)
  ) {
    delete nextDay[habit.id];
  } else {
    nextDay[habit.id] = {
      status,
      ...(typeof nextCount === 'number' && nextCount > 0
        ? { count: nextCount }
        : {}),
      ...(prevFocus ? { focusMinutes: prevFocus } : {}),
      ...(nextSteps && nextSteps.length > 0
        ? { completedStepIds: nextSteps }
        : {}),
      ...(nowIso ? { updatedAt: nowIso } : {}),
    };
  }

  const nextLogs = { ...logs };
  if (Object.keys(nextDay).length === 0) {
    delete nextLogs[dateKey];
  } else {
    nextLogs[dateKey] = nextDay;
  }
  return nextLogs;
}

/** Quietly marks a habit skipped for today (clears it from active focus without clutter). */
export function setEntrySkipped(
  logs: LogsByDate,
  dateKey: string,
  habitId: string,
  skipped: boolean,
  nowIso?: string,
): LogsByDate {
  const prevDay = logs[dateKey] ?? {};
  const prevEntry = prevDay[habitId];
  const nextDay = { ...prevDay };

  if (!skipped) {
    if (!prevEntry) return logs;
    const { skipped: _unused, ...rest } = prevEntry;
    void _unused;
    if (rest.status === 'none' && !rest.count && !rest.focusMinutes) {
      delete nextDay[habitId];
    } else {
      nextDay[habitId] = rest;
    }
  } else {
    nextDay[habitId] = {
      status: 'none',
      ...(prevEntry?.focusMinutes ? { focusMinutes: prevEntry.focusMinutes } : {}),
      skipped: true,
      ...(nowIso ? { updatedAt: nowIso } : {}),
    };
  }

  const nextLogs = { ...logs };
  if (Object.keys(nextDay).length === 0) delete nextLogs[dateKey];
  else nextLogs[dateKey] = nextDay;
  return nextLogs;
}

/** Quietly snoozes a habit until `untilMinutes` (minutes from 00:00) so it disappears until then. */
export function setEntrySnoozed(
  logs: LogsByDate,
  dateKey: string,
  habitId: string,
  untilMinutes: number,
  nowIso?: string,
): LogsByDate {
  const prevDay = logs[dateKey] ?? {};
  const prevEntry = prevDay[habitId] ?? { status: 'none' as CompletionStatus };
  return {
    ...logs,
    [dateKey]: {
      ...prevDay,
      [habitId]: {
        ...prevEntry,
        skipped: undefined,
        snoozedUntilMinutes: Math.max(0, Math.round(untilMinutes)),
        ...(nowIso ? { updatedAt: nowIso } : {}),
      },
    },
  };
}

export function toggleHabitStep(
  logs: LogsByDate,
  dateKey: string,
  habit: Habit,
  stepId: string,
  nowIso?: string,
): LogsByDate {
  const activeSteps = getStepsForDate(habit, dateKey);
  const validIds = new Set(activeSteps.map((s) => s.id));
  const prevDay = logs[dateKey] ?? {};
  const prevEntry = prevDay[habit.id];
  const prevFocus =
    prevEntry?.focusMinutes && prevEntry.focusMinutes > 0
      ? prevEntry.focusMinutes
      : undefined;

  const currentSet = new Set(
    (prevEntry?.completedStepIds ?? []).filter((id) => validIds.has(id)),
  );
  if (currentSet.has(stepId)) currentSet.delete(stepId);
  else currentSet.add(stepId);

  const nextStepIds = [...currentSet];
  let nextStatus: CompletionStatus = 'none';
  if (activeSteps.length > 0 && nextStepIds.length >= activeSteps.length) {
    nextStatus = 'done';
  } else if (nextStepIds.length > 0) {
    nextStatus = 'low';
  }

  let nextCount = prevEntry?.count;
  if (typeof habit.targetCount === 'number' && habit.targetCount > 0) {
    nextCount = Math.min(habit.targetCount, nextStepIds.length);
  }

  const nextDay = { ...prevDay };
  if (
    nextStatus === 'none' &&
    nextStepIds.length === 0 &&
    !prevFocus &&
    (!nextCount || nextCount === 0)
  ) {
    delete nextDay[habit.id];
  } else {
    nextDay[habit.id] = {
      status: nextStatus,
      ...(typeof nextCount === 'number' && nextCount > 0
        ? { count: nextCount }
        : {}),
      ...(prevFocus ? { focusMinutes: prevFocus } : {}),
      ...(nextStepIds.length > 0 ? { completedStepIds: nextStepIds } : {}),
      ...(nowIso ? { updatedAt: nowIso } : {}),
    };
  }

  const nextLogs = { ...logs };
  if (Object.keys(nextDay).length === 0) delete nextLogs[dateKey];
  else nextLogs[dateKey] = nextDay;
  return nextLogs;
}

export function addFocusMinutes(
  logs: LogsByDate,
  dateKey: string,
  habit: Habit,
  minutes: number,
  markStatus?: CompletionStatus,
  nowIso?: string,
): LogsByDate {
  const addMins = Math.max(0, Math.round(minutes));
  let base = logs;
  if (markStatus) {
    base = setEntryStatus(base, dateKey, habit, markStatus, nowIso);
  }
  if (addMins <= 0) return base;

  const prevDay = base[dateKey] ?? {};
  const prevEntry = prevDay[habit.id] ?? { status: 'none' as CompletionStatus };
  const nextFocus = Math.min(1440, (prevEntry.focusMinutes ?? 0) + addMins);

  return {
    ...base,
    [dateKey]: {
      ...prevDay,
      [habit.id]: {
        ...prevEntry,
        focusMinutes: nextFocus,
        ...(nowIso ? { updatedAt: nowIso } : {}),
      },
    },
  };
}

export function setBatchLowStatus(
  logs: LogsByDate,
  dateKey: string,
  habits: Habit[],
  habitIds: string[],
  nowIso?: string,
): LogsByDate {
  const targetSet = new Set(habitIds);
  let nextLogs = logs;
  for (const habit of habits) {
    if (!targetSet.has(habit.id)) continue;
    if (getEntry(nextLogs, dateKey, habit.id).status !== 'none') continue;
    nextLogs = setEntryStatus(nextLogs, dateKey, habit, 'low', nowIso);
  }
  return nextLogs;
}

export function incrementHabitCount(
  logs: LogsByDate,
  dateKey: string,
  habit: Habit,
  delta = 1,
  nowIso?: string,
): LogsByDate {
  const target = habit.targetCount ?? 1;
  const prev = getEntry(logs, dateKey, habit.id);
  const prevFocus =
    prev.focusMinutes && prev.focusMinutes > 0 ? prev.focusMinutes : undefined;
  const current = clampHabitCount(
    prev.count ?? (prev.status === 'done' ? target : 0),
    target,
  );
  const nextCount = clampHabitCount(current + delta, target);

  let nextStatus: CompletionStatus = 'none';
  if (nextCount >= target) nextStatus = 'done';
  else if (nextCount > 0) nextStatus = 'low';

  const activeSteps = getStepsForDate(habit, dateKey);
  const syncedSteps =
    activeSteps.length === target
      ? activeSteps.slice(0, nextCount).map((s) => s.id)
      : prev.completedStepIds;

  const prevDay = logs[dateKey] ?? {};
  const nextDay = { ...prevDay };

  if (nextCount === 0 && !prevFocus) {
    delete nextDay[habit.id];
  } else {
    nextDay[habit.id] = {
      status: nextStatus,
      ...(nextCount > 0 ? { count: nextCount } : {}),
      ...(prevFocus ? { focusMinutes: prevFocus } : {}),
      ...(syncedSteps && syncedSteps.length > 0
        ? { completedStepIds: syncedSteps }
        : {}),
      ...(nowIso ? { updatedAt: nowIso } : {}),
    };
  }

  const nextLogs = { ...logs };
  if (Object.keys(nextDay).length === 0) delete nextLogs[dateKey];
  else nextLogs[dateKey] = nextDay;
  return nextLogs;
}

export function cycleHabitCount(
  logs: LogsByDate,
  dateKey: string,
  habit: Habit,
  nowIso?: string,
): LogsByDate {
  const target = habit.targetCount ?? 1;
  const prev = getEntry(logs, dateKey, habit.id);
  const current = clampHabitCount(
    prev.count ?? (prev.status === 'done' ? target : 0),
    target,
  );
  if (current >= target) {
    return setEntryStatus(logs, dateKey, habit, 'none', nowIso);
  }
  return incrementHabitCount(logs, dateKey, habit, 1, nowIso);
}

export function moveHabitWithinWindow(
  habits: Habit[],
  habitId: string,
  direction: -1 | 1,
): Habit[] {
  const index = habits.findIndex((h) => h.id === habitId);
  if (index < 0) return habits;
  const targetWindow = habits[index].window;

  const sameWindowIndices: number[] = [];
  habits.forEach((h, i) => {
    if (h.window === targetWindow) sameWindowIndices.push(i);
  });

  const pos = sameWindowIndices.indexOf(index);
  const swapPos = pos + direction;
  if (swapPos < 0 || swapPos >= sameWindowIndices.length) return habits;

  const swapIndex = sameWindowIndices[swapPos];
  const next = [...habits];
  const temp = next[index];
  next[index] = next[swapIndex];
  next[swapIndex] = temp;
  return next;
}

export function getDayCompletionStats(
  habits: Habit[],
  logs: LogsByDate,
  dateKey: string,
  mode?: ScheduleMode,
): DayCompletionStats {
  const scheduled = getHabitsForDate(habits, dateKey, mode);
  if (scheduled.length === 0) {
    return {
      scheduledCount: 0,
      requiredCount: 0,
      doneCount: 0,
      lowCount: 0,
      score: 0,
      percent: 0,
    };
  }

  const required = scheduled.filter((h) => !h.optional);
  const denominator = required.length > 0 ? required.length : scheduled.length;

  let doneCount = 0;
  let lowCount = 0;
  let rawScore = 0;

  for (const habit of scheduled) {
    const entry = getEntry(logs, dateKey, habit.id);
    if (entry.status === 'done') {
      doneCount += 1;
      rawScore += 1;
    } else if (entry.status === 'low') {
      lowCount += 1;
      rawScore += 0.5;
    }
  }

  const score = Math.min(denominator, rawScore);
  const percent = Math.round((score / denominator) * 100);

  return {
    scheduledCount: scheduled.length,
    requiredCount: required.length,
    doneCount,
    lowCount,
    score,
    percent,
  };
}

export function getWeekStripDays(
  habits: Habit[],
  logs: LogsByDate,
  anchorDateKey: string,
  selectedDateKey: string,
  todayKey: string,
  mode?: ScheduleMode,
): WeekStripDay[] {
  const monIndex = (getWeekdayFromDateKey(anchorDateKey) + 6) % 7;
  const mondayKey = shiftDateKey(anchorDateKey, -monIndex);
  const items: WeekStripDay[] = [];

  for (let i = 0; i < 7; i++) {
    const dateKey = shiftDateKey(mondayKey, i);
    const d = parseLocalDateKey(dateKey);
    const stats = getDayCompletionStats(habits, logs, dateKey, mode);
    items.push({
      dateKey,
      shortLabel: WEEKDAY_SINGLE[d.getDay()],
      dayNumber: d.getDate(),
      percent: stats.percent,
      isToday: dateKey === todayKey,
      isSelected: dateKey === selectedDateKey,
      isFuture: dateKey > todayKey,
      hasActivity: stats.doneCount + stats.lowCount > 0,
    });
  }

  return items;
}

export function isDayStreakKept(
  habits: Habit[],
  logs: LogsByDate,
  dateKey: string,
  mode?: ScheduleMode,
): boolean | null {
  const scheduled = getHabitsForDate(habits, dateKey, mode);
  const required = scheduled.filter((h) => !h.optional);
  if (required.length === 0) return null;

  return required.every((h) => {
    const status = getEntry(logs, dateKey, h.id).status;
    return status === 'done' || status === 'low';
  });
}

export function getHabitStreak(
  habit: Habit,
  logs: LogsByDate,
  asOfDateKey: string,
  maxLookbackDays = 365,
): number {
  if (!isHabitEnabled(habit)) return 0;
  let streak = 0;

  for (let i = 0; i < maxLookbackDays; i++) {
    const key = shiftDateKey(asOfDateKey, -i);
    if (!isHabitScheduledOnDate(habit, key)) {
      continue;
    }
    const status = getEntry(logs, key, habit.id).status;
    if (status === 'done' || status === 'low') {
      streak += 1;
    } else if (i === 0) {
      continue;
    } else {
      break;
    }
  }

  return streak;
}

export function getOverallStreaks(
  habits: Habit[],
  logs: LogsByDate,
  asOfDateKey: string,
  maxLookbackDays = 365,
): { current: number; best: number } {
  let current = 0;

  for (let i = 0; i < maxLookbackDays; i++) {
    const key = shiftDateKey(asOfDateKey, -i);
    const kept = isDayStreakKept(habits, logs, key);
    if (kept === null) continue;
    if (kept) {
      current += 1;
    } else if (i === 0) {
      continue;
    } else {
      break;
    }
  }

  const loggedKeys = Object.keys(logs).filter(isValidDateKey).sort();
  if (loggedKeys.length === 0) {
    return { current, best: current };
  }

  const startKey =
    loggedKeys[0] < shiftDateKey(asOfDateKey, -(maxLookbackDays - 1))
      ? loggedKeys[0]
      : shiftDateKey(asOfDateKey, -(maxLookbackDays - 1));

  let best = 0;
  let running = 0;
  let cursor = startKey;
  let safety = 0;

  while (cursor <= asOfDateKey && safety < 2000) {
    const kept = isDayStreakKept(habits, logs, cursor);
    if (kept === true) {
      running += 1;
      if (running > best) best = running;
    } else if (kept === false) {
      running = 0;
    }
    cursor = shiftDateKey(cursor, 1);
    safety += 1;
  }

  return { current, best: Math.max(best, current) };
}

export function getConsistencyPercent(
  habits: Habit[],
  logs: LogsByDate,
  asOfDateKey: string,
  days: number,
  offsetDays = 0,
): number {
  if (days <= 0) return 0;
  let sum = 0;
  let counted = 0;

  for (let i = 0; i < days; i++) {
    const key = shiftDateKey(asOfDateKey, -(i + offsetDays));
    const stats = getDayCompletionStats(habits, logs, key);
    if (stats.scheduledCount === 0) continue;
    sum += stats.percent;
    counted += 1;
  }

  return counted === 0 ? 0 : Math.round(sum / counted);
}

export function percentToHeatLevel(percent: number): 0 | 1 | 2 | 3 {
  if (percent <= 0) return 0;
  if (percent < 45) return 1;
  if (percent < 85) return 2;
  return 3;
}

export function generateHeatmap84(
  habits: Habit[],
  logs: LogsByDate,
  asOfDateKey: string,
): HeatmapCell[] {
  const cells: HeatmapCell[] = [];

  for (let i = 83; i >= 0; i--) {
    const dateKey = shiftDateKey(asOfDateKey, -i);
    const stats = getDayCompletionStats(habits, logs, dateKey);
    cells.push({
      dateKey,
      weekday: getWeekdayFromDateKey(dateKey),
      percent: stats.percent,
      score: stats.score,
      total: stats.requiredCount > 0 ? stats.requiredCount : stats.scheduledCount,
      level: percentToHeatLevel(stats.percent),
    });
  }

  return cells;
}

export function createHabitId(title: string, existingIds: Set<string>): string {
  const base =
    title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 28) || 'habit';

  if (!existingIds.has(base)) return base;
  let suffix = 2;
  while (existingIds.has(`${base}_${suffix}`)) {
    suffix += 1;
  }
  return `${base}_${suffix}`;
}
