import { LEVEL_MILESTONES } from '../data/defaultHabits';
import type {
  ComebackEvent,
  DailyRank,
  DailyRankReport,
  Habit,
  LogsByDate,
  ProgressionState,
  ScheduleMode,
  SevenDayRankPoint,
  UnlockLevel,
} from '../types';
import {
  getDayCompletionStats,
  getEntry,
  getHabitsForDate,
  getOverallStreaks,
  isHabitEnabled,
  isValidDateKey,
  parseLocalDateKey,
  shiftDateKey,
} from './habits';

const WEEKDAY_SINGLE = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function getUnlockedHabits(habits: Habit[], level: UnlockLevel): Habit[] {
  return habits.filter((h) => (h.unlockLevel ?? 1) <= level);
}

export function getRankLabel(rank: DailyRank): string {
  switch (rank) {
    case 'S':
      return 'Locked In';
    case 'A':
      return 'Sharp Day';
    case 'B':
      return 'Solid Rhythm';
    case 'C':
      return 'Streak Safe';
    case 'D':
      return 'Fresh Reset';
  }
}

export function computeDailyRank(
  unlockedHabits: Habit[],
  logs: LogsByDate,
  comebacks: ComebackEvent[],
  dateKey: string,
  mode?: ScheduleMode,
): DailyRankReport {
  const scheduled = getHabitsForDate(unlockedHabits, dateKey, mode);
  const stats = getDayCompletionStats(unlockedHabits, logs, dateKey, mode);
  const comebackCount = comebacks.filter((c) => c.dateKey === dateKey).length;

  let skippedCount = 0;
  for (const h of scheduled) {
    if (!h.optional && getEntry(logs, dateKey, h.id).skipped) {
      skippedCount += 1;
    }
  }

  // Pulling yourself back from a drift awards a real resilience lift (capped at 92%)
  const boostedPercent =
    comebackCount > 0 && stats.percent < 92
      ? Math.min(92, stats.percent + Math.min(18, comebackCount * 12))
      : stats.percent;

  let rank: DailyRank = 'D';
  if (boostedPercent >= 95 && skippedCount === 0 && stats.scheduledCount > 0) {
    rank = 'S';
  } else if (boostedPercent >= 80) {
    rank = 'A';
  } else if (boostedPercent >= 60) {
    rank = 'B';
  } else if (boostedPercent >= 35) {
    rank = 'C';
  } else {
    rank = 'D';
  }

  return {
    dateKey,
    rank,
    percent: boostedPercent,
    label: getRankLabel(rank),
    doneCount: stats.doneCount,
    lowCount: stats.lowCount,
    skippedCount,
    totalCount: stats.scheduledCount,
    comebackCount,
  };
}

export function computeTotalXp(
  logs: LogsByDate,
  comebacks: ComebackEvent[],
  currentStreak: number,
): number {
  let xp = 0;
  for (const [dateKey, day] of Object.entries(logs)) {
    if (!isValidDateKey(dateKey)) continue;
    for (const entry of Object.values(day)) {
      if (entry.status === 'done') xp += 25;
      else if (entry.status === 'low') xp += 12;
    }
  }
  for (const cb of comebacks) {
    xp += cb.xpAwarded || 25;
  }
  xp += currentStreak * 10;
  return xp;
}

export function getProgressionState(
  allHabits: Habit[],
  logs: LogsByDate,
  comebacks: ComebackEvent[],
  todayKey: string,
  manualUnlockLevel: UnlockLevel = 1,
): ProgressionState {
  // Base streak evaluated on Level 1+ currently enabled habits
  const baseHabits = getUnlockedHabits(allHabits.filter(isHabitEnabled), manualUnlockLevel);
  const baseStreaks = getOverallStreaks(baseHabits, logs, todayKey);
  const xp = computeTotalXp(logs, comebacks, baseStreaks.current);

  let earnedLevel: UnlockLevel = 1;
  for (const m of LEVEL_MILESTONES) {
    if (baseStreaks.best >= m.streakRequired || xp >= m.xpRequired) {
      earnedLevel = m.level;
    }
  }

  const level = (Math.max(earnedLevel, manualUnlockLevel) as UnlockLevel);
  const activeHabits = getUnlockedHabits(allHabits.filter(isHabitEnabled), level);
  const streaks = getOverallStreaks(activeHabits, logs, todayKey);

  const nextMilestone =
    LEVEL_MILESTONES.find((m) => m.level === level + 1) ?? null;

  if (!nextMilestone) {
    return {
      level,
      xp,
      currentStreak: streaks.current,
      bestStreak: streaks.best,
      totalComebacks: comebacks.length,
      nextLevel: null,
      nextStreakTarget: 0,
      nextXpTarget: 0,
      progressPercent: 100,
      nextUnlockTitles: [],
    };
  }

  const prevMilestone =
    LEVEL_MILESTONES.find((m) => m.level === level) ?? LEVEL_MILESTONES[0];
  const xpSpan = Math.max(1, nextMilestone.xpRequired - prevMilestone.xpRequired);
  const xpPct = Math.max(0, Math.min(100, ((xp - prevMilestone.xpRequired) / xpSpan) * 100));
  const streakSpan = Math.max(1, nextMilestone.streakRequired - prevMilestone.streakRequired);
  const streakPct = Math.max(
    0,
    Math.min(100, ((streaks.current - prevMilestone.streakRequired) / streakSpan) * 100),
  );
  const progressPercent = Math.round(Math.max(xpPct, streakPct));

  const nextUnlockTitles = allHabits
    .filter((h) => h.unlockLevel === nextMilestone.level)
    .map((h) => h.title);

  return {
    level,
    xp,
    currentStreak: streaks.current,
    bestStreak: streaks.best,
    totalComebacks: comebacks.length,
    nextLevel: nextMilestone.level,
    nextStreakTarget: nextMilestone.streakRequired,
    nextXpTarget: nextMilestone.xpRequired,
    progressPercent,
    nextUnlockTitles,
  };
}

export function getLast7DaysRanks(
  unlockedHabits: Habit[],
  logs: LogsByDate,
  comebacks: ComebackEvent[],
  todayKey: string,
  mode?: ScheduleMode,
): SevenDayRankPoint[] {
  const out: SevenDayRankPoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const dateKey = shiftDateKey(todayKey, -i);
    const d = parseLocalDateKey(dateKey);
    const report = computeDailyRank(unlockedHabits, logs, comebacks, dateKey, mode);
    const hasLogs = report.doneCount + report.lowCount + report.comebackCount > 0;
    out.push({
      dateKey,
      shortLabel: WEEKDAY_SINGLE[d.getDay()],
      dayNumber: d.getDate(),
      rank: report.rank,
      percent: report.percent,
      isToday: dateKey === todayKey,
      hasLogs,
    });
  }
  return out;
}

export function getTotalFocusMinutes(logs: LogsByDate): number {
  let total = 0;
  for (const [dateKey, day] of Object.entries(logs)) {
    if (!isValidDateKey(dateKey)) continue;
    for (const entry of Object.values(day)) {
      if (entry.focusMinutes && entry.focusMinutes > 0) {
        total += entry.focusMinutes;
      }
    }
  }
  return total;
}

export function formatFocusTotal(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  if (safe < 60) return `${safe}m`;
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}
