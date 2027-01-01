import type {
  AlignedHeatmapCell,
  AlignedHeatmapData,
  DetailedStatsReport,
  Habit,
  HabitStatsSummary,
  LogsByDate,
  MonthLabelPos,
  OutcomeSplit30d,
  WeekBarPoint,
  WindowAdherence,
} from '../types';
import {
  getConsistencyPercent,
  getDayCompletionStats,
  getEntry,
  getHabitStreak,
  getMonthShortLabel,
  getOverallStreaks,
  getWeekdayFromDateKey,
  isHabitEnabled,
  isHabitScheduledOnDate,
  isValidDateKey,
  percentToHeatLevel,
  shiftDateKey,
  WINDOWS,
} from './habits';

/**
 * Generates a Monday–Sunday aligned 12-week heatmap grid (12 cols × 7 rows).
 * Future dates in the current week are marked `isFuture: true` so every row
 * stays strictly aligned to its weekday.
 */
export function generateAlignedHeatmap12Weeks(
  habits: Habit[],
  logs: LogsByDate,
  asOfDateKey: string,
): AlignedHeatmapData {
  const todayMonIndex = (getWeekdayFromDateKey(asOfDateKey) + 6) % 7;
  const currentWeekMonday = shiftDateKey(asOfDateKey, -todayMonIndex);
  const startMonday = shiftDateKey(currentWeekMonday, -11 * 7);

  const columns: AlignedHeatmapCell[][] = [];
  const cells: AlignedHeatmapCell[] = [];
  const monthLabels: MonthLabelPos[] = [];
  let lastMonth = '';

  for (let col = 0; col < 12; col++) {
    const columnCells: AlignedHeatmapCell[] = [];
    const colStartKey = shiftDateKey(startMonday, col * 7);

    let labelKey = colStartKey;
    for (let r = 0; r < 7; r++) {
      const candidate = shiftDateKey(colStartKey, r);
      if (candidate.endsWith('-01')) {
        labelKey = candidate;
        break;
      }
    }
    const monthLabel = getMonthShortLabel(labelKey);
    if (monthLabel !== lastMonth) {
      const prev = monthLabels[monthLabels.length - 1];
      if (!prev || col - prev.colIndex >= 2) {
        monthLabels.push({ colIndex: col, label: monthLabel });
      }
      lastMonth = monthLabel;
    }

    for (let row = 0; row < 7; row++) {
      const dateKey = shiftDateKey(colStartKey, row);
      const isFuture = dateKey > asOfDateKey;
      const stats = isFuture
        ? { percent: 0, score: 0, requiredCount: 0, scheduledCount: 0 }
        : getDayCompletionStats(habits, logs, dateKey);

      const cell: AlignedHeatmapCell = {
        dateKey,
        weekday: getWeekdayFromDateKey(dateKey),
        rowIndex: row,
        colIndex: col,
        percent: stats.percent,
        score: stats.score,
        total: stats.requiredCount > 0 ? stats.requiredCount : stats.scheduledCount,
        level: isFuture ? 0 : percentToHeatLevel(stats.percent),
        isFuture,
      };
      columnCells.push(cell);
      cells.push(cell);
    }

    columns.push(columnCells);
  }

  return { columns, monthLabels, cells };
}

/** Counts total completions ('done' + 'low') and unique active days in logs. */
export function getLifetimeLogTotals(
  logs: LogsByDate,
  activeHabitIds?: Set<string>,
): { totalCompletions: number; activeDays: number } {
  let totalCompletions = 0;
  let activeDays = 0;

  for (const [dateKey, day] of Object.entries(logs)) {
    if (!isValidDateKey(dateKey)) continue;
    let dayHasLog = false;
    for (const [habitId, entry] of Object.entries(day)) {
      if (activeHabitIds && !activeHabitIds.has(habitId)) continue;
      if (entry.status === 'done' || entry.status === 'low') {
        totalCompletions += 1;
        dayHasLog = true;
      }
    }
    if (dayHasLog) activeDays += 1;
  }

  return { totalCompletions, activeDays };
}

export function getTotalFocusMinutes(
  logs: LogsByDate,
  activeHabitIds?: Set<string>,
): number {
  let total = 0;
  for (const [dateKey, day] of Object.entries(logs)) {
    if (!isValidDateKey(dateKey)) continue;
    for (const [habitId, entry] of Object.entries(day)) {
      if (activeHabitIds && !activeHabitIds.has(habitId)) continue;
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

export function getWeeklyBarData(
  habits: Habit[],
  logs: LogsByDate,
  asOfDateKey: string,
  todayKey: string,
): WeekBarPoint[] {
  const labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const monIndex = (getWeekdayFromDateKey(asOfDateKey) + 6) % 7;
  const monday = shiftDateKey(asOfDateKey, -monIndex);
  const points: WeekBarPoint[] = [];

  for (let i = 0; i < 7; i++) {
    const dateKey = shiftDateKey(monday, i);
    const isFuture = dateKey > todayKey;
    const stats = isFuture
      ? { percent: 0, doneCount: 0, lowCount: 0, scheduledCount: 0 }
      : getDayCompletionStats(habits, logs, dateKey);
    points.push({
      dateKey,
      label: labels[i],
      percent: stats.percent,
      doneCount: stats.doneCount,
      lowCount: stats.lowCount,
      scheduledCount: stats.scheduledCount,
      isToday: dateKey === todayKey,
      isFuture,
    });
  }

  return points;
}

export function getOutcomeSplit30d(
  habits: Habit[],
  logs: LogsByDate,
  asOfDateKey: string,
  days = 30,
): OutcomeSplit30d {
  const activeHabits = habits.filter(isHabitEnabled);
  let done = 0;
  let low = 0;
  let missed = 0;

  for (let i = 0; i < days; i++) {
    const dateKey = shiftDateKey(asOfDateKey, -i);
    for (const habit of activeHabits) {
      if (habit.optional || !isHabitScheduledOnDate(habit, dateKey)) continue;
      const status = getEntry(logs, dateKey, habit.id).status;
      if (status === 'done') done += 1;
      else if (status === 'low') low += 1;
      else missed += 1;
    }
  }

  const total = done + low + missed;
  if (total === 0) {
    return { done: 0, low: 0, missed: 0, total: 0, donePct: 0, lowPct: 0, missedPct: 100 };
  }

  const donePct = Math.round((done / total) * 100);
  const lowPct = Math.round((low / total) * 100);
  const missedPct = Math.max(0, 100 - donePct - lowPct);

  return { done, low, missed, total, donePct, lowPct, missedPct };
}

export function getWindowAdherence(
  habits: Habit[],
  logs: LogsByDate,
  asOfDateKey: string,
  days = 30,
): WindowAdherence[] {
  const activeHabits = habits.filter(isHabitEnabled);

  return WINDOWS.map((win) => {
    const winHabits = activeHabits.filter((h) => h.window === win.id);
    let scheduledCount = 0;
    let doneCount = 0;
    let lowCount = 0;
    let completedScore = 0;

    for (let i = 0; i < days; i++) {
      const dateKey = shiftDateKey(asOfDateKey, -i);
      for (const habit of winHabits) {
        if (!isHabitScheduledOnDate(habit, dateKey)) continue;
        const entry = getEntry(logs, dateKey, habit.id);
        if (!habit.optional) {
          scheduledCount += 1;
        }
        if (entry.status === 'done') {
          doneCount += 1;
          completedScore += 1;
        } else if (entry.status === 'low') {
          lowCount += 1;
          completedScore += 0.5;
        }
      }
    }

    const cappedScore =
      scheduledCount > 0 ? Math.min(scheduledCount, completedScore) : completedScore;
    const percent =
      scheduledCount > 0 ? Math.round((cappedScore / scheduledCount) * 100) : 0;

    return {
      windowId: win.id,
      label: win.id === 'midday' ? 'College' : win.label.replace('Late ', ''),
      completedScore: Math.round(cappedScore * 10) / 10,
      doneCount,
      lowCount,
      scheduledCount,
      percent,
    };
  });
}

/** Per-habit 30-day breakdown sorted by weakest consistency first. */
export function getHabitBreakdown30d(
  habits: Habit[],
  logs: LogsByDate,
  asOfDateKey: string,
  days = 30,
): HabitStatsSummary[] {
  const activeHabits = habits.filter(isHabitEnabled);

  const items: HabitStatsSummary[] = activeHabits.map((habit) => {
    let scheduled30d = 0;
    let done30d = 0;
    let low30d = 0;
    let score = 0;
    let focusMinutes30d = 0;

    for (let i = 0; i < days; i++) {
      const dateKey = shiftDateKey(asOfDateKey, -i);
      const entry = getEntry(logs, dateKey, habit.id);
      if (entry.focusMinutes && entry.focusMinutes > 0) {
        focusMinutes30d += entry.focusMinutes;
      }
      if (!isHabitScheduledOnDate(habit, dateKey)) continue;
      scheduled30d += 1;
      if (entry.status === 'done') {
        done30d += 1;
        score += 1;
      } else if (entry.status === 'low') {
        low30d += 1;
        score += 0.5;
      }
    }

    const percent30d =
      scheduled30d > 0 ? Math.round((score / scheduled30d) * 100) : 0;

    return {
      habit,
      streak: getHabitStreak(habit, logs, asOfDateKey),
      completed30d: Math.round(score * 10) / 10,
      done30d,
      low30d,
      scheduled30d,
      percent30d,
      focusMinutes30d,
    };
  });

  return items.sort((a, b) => {
    if (a.percent30d !== b.percent30d) return a.percent30d - b.percent30d;
    if (a.streak !== b.streak) return a.streak - b.streak;
    return a.habit.title.localeCompare(b.habit.title);
  });
}

export function buildDetailedStatsReport(
  habits: Habit[],
  logs: LogsByDate,
  asOfDateKey: string,
): DetailedStatsReport {
  const activeHabits = habits.filter(isHabitEnabled);
  const activeIds = new Set(activeHabits.map((h) => h.id));
  const streaks = getOverallStreaks(activeHabits, logs, asOfDateKey);
  const lifetime = getLifetimeLogTotals(logs, activeIds);
  const todayPercent = getDayCompletionStats(activeHabits, logs, asOfDateKey).percent;
  const weekPercent = getConsistencyPercent(activeHabits, logs, asOfDateKey, 7, 0);
  const prevWeekPercent = getConsistencyPercent(activeHabits, logs, asOfDateKey, 7, 7);
  const monthPercent = getConsistencyPercent(activeHabits, logs, asOfDateKey, 30, 0);

  return {
    currentStreak: streaks.current,
    bestStreak: streaks.best,
    totalCompletions: lifetime.totalCompletions,
    activeDays: lifetime.activeDays,
    todayPercent,
    weekPercent,
    prevWeekPercent,
    weekDelta: weekPercent - prevWeekPercent,
    monthPercent,
    windowAdherence: getWindowAdherence(activeHabits, logs, asOfDateKey, 30),
    habitBreakdown: getHabitBreakdown30d(activeHabits, logs, asOfDateKey, 30),
    heatmap: generateAlignedHeatmap12Weeks(activeHabits, logs, asOfDateKey),
  };
}
