import type {
  Habit,
  LiveFocusState,
  LogsByDate,
  ScheduledItem,
  ScheduleSettings,
  TomorrowBrief,
} from '../types';
import {
  formatFriendlyDate,
  getContextualBadges,
  getHabitsForDate,
  shiftDateKey,
  toLocalDateKey,
} from './habits';
import {
  formatClock12,
  getHolidayCountdown,
  parseTimeToMinutes,
  resolveScheduledTimeline,
  resolveScheduleMode,
} from './schedule';

function getGreetingForHour(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Morning';
  if (hour >= 12 && hour < 17) return 'Afternoon';
  if (hour >= 17 && hour < 21) return 'Evening';
  return 'Tonight';
}

export function buildTomorrowBrief(
  unlockedHabits: Habit[],
  schedule: ScheduleSettings,
  todayKey: string,
): TomorrowBrief {
  const tomorrowKey = shiftDateKey(todayKey, 1);
  const mode = resolveScheduleMode(schedule, tomorrowKey);
  const tomorrowHabits = getHabitsForDate(unlockedHabits, tomorrowKey, mode);

  const tagSet = new Set<string>();
  for (const h of tomorrowHabits) {
    if (h.id === 'home_workout') tagSet.add('WORKOUT');
    for (const badge of getContextualBadges(h, tomorrowKey)) {
      tagSet.add(badge);
    }
  }

  return {
    dateKey: tomorrowKey,
    friendlyDate: formatFriendlyDate(tomorrowKey),
    mode,
    wakeLabel: formatClock12(parseTimeToMinutes(schedule.wakeTime, 450)),
    firstHabitTitle: tomorrowHabits[0]?.title ?? null,
    specialTags: [...tagSet],
    scheduledHabitsCount: tomorrowHabits.length,
  };
}

/**
 * Single-Focus Engine operating ONLY on currently unlocked habits.
 * Surfaces strictly ONE primary focus card + ONE quiet Next line.
 */
export function computeLiveFocusState(
  unlockedHabits: Habit[],
  logs: LogsByDate,
  schedule: ScheduleSettings,
  now: Date,
  shiftMinutes = 0,
): LiveFocusState {
  const todayKey = toLocalDateKey(now);
  const mode = resolveScheduleMode(schedule, todayKey);
  const holidayInfo = getHolidayCountdown(schedule, todayKey);
  const timeline = resolveScheduledTimeline(
    unlockedHabits,
    logs,
    schedule,
    todayKey,
    now,
    shiftMinutes,
  );

  const wake = timeline.slots[0].startMinutes;
  const sleep = timeline.slots[timeline.slots.length - 1].endMinutes;
  const rawMin = now.getHours() * 60 + now.getMinutes();
  const evalMin = sleep > 1440 && rawMin < wake ? rawMin + 1440 : rawMin;

  const completedItems = timeline.items.filter(
    (i) => i.state === 'done' || i.state === 'low',
  );

  const rolloverCandidates: ScheduledItem[] = [];
  const quietEarlierItems: ScheduledItem[] = [];

  for (const item of timeline.overdueItems) {
    if (item.habit.flexible && !item.habit.optional && evalMin < 21 * 60 + 30) {
      rolloverCandidates.push({ ...item, rolledOver: true });
    } else {
      quietEarlierItems.push(item);
    }
  }

  const upcomingItems = timeline.items.filter(
    (i) => i.state === 'next' || i.state === 'upcoming',
  );

  let stage: 'active' | 'up_next' | 'day_complete' = 'day_complete';
  let primaryItem: ScheduledItem | null = null;
  let nextItem: ScheduledItem | null = null;

  if (timeline.nowItem) {
    stage = 'active';
    primaryItem = timeline.nowItem;
    nextItem = upcomingItems[0] ?? rolloverCandidates[0] ?? null;
  } else if (rolloverCandidates.length > 0 && evalMin < 21 * 60 + 30) {
    stage = 'active';
    primaryItem = rolloverCandidates[0];
    nextItem = upcomingItems[0] ?? rolloverCandidates[1] ?? null;
  } else if (upcomingItems.length > 0) {
    stage = 'up_next';
    primaryItem = upcomingItems[0];
    nextItem = upcomingItems[1] ?? null;
  } else {
    stage = 'day_complete';
    primaryItem = null;
    nextItem = null;
  }

  for (const cand of rolloverCandidates) {
    if (cand.key !== primaryItem?.key) {
      quietEarlierItems.push(cand);
    }
  }

  const minutesRemaining =
    stage === 'active' && primaryItem
      ? Math.max(1, primaryItem.endMinutes - evalMin)
      : 0;
  const minutesUntilNext =
    stage === 'up_next' && primaryItem
      ? Math.max(0, primaryItem.startMinutes - evalMin)
      : 0;

  const isNightHour = now.getHours() >= 21 || now.getHours() < 4;
  const onlyNightLeft =
    upcomingItems.every((i) => i.windowId === 'night') &&
    (!primaryItem || primaryItem.windowId === 'night');
  const showNightSummary = isNightHour || stage === 'day_complete' || onlyNightLeft;

  return {
    mode,
    holidayInfo,
    greeting: getGreetingForHour(now.getHours()),
    stage,
    primaryItem,
    nextItem,
    minutesUntilNext,
    minutesRemaining,
    quietEarlierItems,
    completedItems,
    allTodayItems: timeline.items,
    showNightSummary,
    tomorrowBrief: buildTomorrowBrief(unlockedHabits, schedule, todayKey),
  };
}
