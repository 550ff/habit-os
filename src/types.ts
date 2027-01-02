export type WindowId =
  | 'morning'
  | 'midday'
  | 'afternoon'
  | 'evening'
  | 'night';

export type CompletionStatus = 'none' | 'low' | 'done';

export type TabId = 'now' | 'rank' | 'core';

export type HapticStyle = 'light' | 'medium' | 'success';

export type ScheduleMode = 'holiday' | 'college';

export type ScheduleModePref = 'auto' | ScheduleMode;

export type UnlockLevel = 1 | 2 | 3 | 4 | 5;

export type DailyRank = 'S' | 'A' | 'B' | 'C' | 'D';

export type DriftReason = 'gaming' | 'scrolling' | 'lost_cool' | 'low_energy';

export type ScheduledItemStatus =
  | 'now'
  | 'next'
  | 'overdue'
  | 'upcoming'
  | 'done'
  | 'low'
  | 'skipped';

export type HabitIconId =
  | 'droplet'
  | 'bed'
  | 'brush'
  | 'bowl'
  | 'sparkle'
  | 'bottle'
  | 'home'
  | 'dumbbell'
  | 'peanut'
  | 'book'
  | 'chart'
  | 'gamepad'
  | 'moon'
  | 'shield'
  | 'bolt'
  | 'clock'
  | 'flame'
  | 'walk'
  | 'note'
  | 'utensils'
  | 'sun'
  | 'list';

export interface HabitBadgeRule {
  label: string;
  /** Weekdays 0=Sun .. 6=Sat when badge is shown */
  weekdays: number[];
}

export interface HabitStep {
  id: string;
  label: string;
  durationMin?: number;
  weekdays?: number[];
}

export interface Habit {
  id: string;
  title: string;
  window: WindowId;
  /** Weekdays 0=Sun .. 6=Sat */
  cadence: number[];
  /** Progressive unlock tier (1 = Day 1 starter, 2–5 = streak/XP unlocks) */
  unlockLevel: UnlockLevel;
  modes?: ScheduleMode[];
  flexible?: boolean;
  normalTarget: string;
  lowEnergyTarget: string;
  shortHint?: string;
  icon?: HabitIconId;
  durationMinutes?: number;
  scheduledTime?: string;
  steps?: HabitStep[];
  timerMinutes?: number;
  targetCount?: number;
  optional?: boolean;
  enabled?: boolean;
  reminderTime?: string;
  badges?: HabitBadgeRule[];
}

export interface HabitLogEntry {
  status: CompletionStatus;
  count?: number;
  focusMinutes?: number;
  completedStepIds?: string[];
  skipped?: boolean;
  snoozedUntilMinutes?: number;
  updatedAt?: string;
}

export type DayLogs = Record<string, HabitLogEntry>;

export type LogsByDate = Record<string, DayLogs>;

export interface ComebackEvent {
  id: string;
  dateKey: string;
  reason: DriftReason;
  timestamp: string;
  xpAwarded: number;
}

export interface ScheduleSettings {
  wakeTime: string;
  collegeStart: string;
  collegeEnd: string;
  sleepTime: string;
  notificationsEnabled: boolean;
  modePref?: ScheduleModePref;
  holidayStart?: string;
  holidayEnd?: string;
}

export interface HabitStoreState {
  schemaVersion: 4;
  habits: Habit[];
  logs: LogsByDate;
  schedule: ScheduleSettings;
  comebacks: ComebackEvent[];
  manualUnlockLevel: UnlockLevel;
  scheduleShiftsByDate: Record<string, number>;
}

export interface WindowMeta {
  id: WindowId;
  label: string;
  pillLabel: string;
  timeHint: string;
}

export interface WindowSlot {
  id: WindowId;
  label: string;
  pillLabel: string;
  startMinutes: number;
  endMinutes: number;
  rangeLabel: string;
  startLabel: string;
  endLabel: string;
}

export interface ScheduledItem {
  kind: 'habit';
  key: string;
  windowId: WindowId;
  startMinutes: number;
  endMinutes: number;
  durationMinutes: number;
  startLabel: string;
  endLabel: string;
  rangeLabel: string;
  state: ScheduledItemStatus;
  rolledOver?: boolean;
  habit: Habit;
}

export interface ScheduledTimeline {
  slots: WindowSlot[];
  items: ScheduledItem[];
  nowItem: ScheduledItem | null;
  nextItem: ScheduledItem | null;
  overdueItems: ScheduledItem[];
  shiftMinutes: number;
}

export interface HolidayCountdownInfo {
  mode: ScheduleMode;
  dayNumber: number;
  totalDays: number;
  daysLeft: number;
  label: string;
}

export interface TomorrowBrief {
  dateKey: string;
  friendlyDate: string;
  mode: ScheduleMode;
  wakeLabel: string;
  firstHabitTitle: string | null;
  specialTags: string[];
  scheduledHabitsCount: number;
}

export interface LiveFocusState {
  mode: ScheduleMode;
  holidayInfo: HolidayCountdownInfo;
  greeting: string;
  stage: 'active' | 'up_next' | 'day_complete';
  primaryItem: ScheduledItem | null;
  nextItem: ScheduledItem | null;
  minutesUntilNext: number;
  minutesRemaining: number;
  quietEarlierItems: ScheduledItem[];
  completedItems: ScheduledItem[];
  allTodayItems: ScheduledItem[];
  showNightSummary: boolean;
  tomorrowBrief: TomorrowBrief;
}

export interface DailyRankReport {
  dateKey: string;
  rank: DailyRank;
  percent: number;
  label: string;
  doneCount: number;
  lowCount: number;
  skippedCount: number;
  totalCount: number;
  comebackCount: number;
}

export interface ProgressionState {
  level: UnlockLevel;
  xp: number;
  currentStreak: number;
  bestStreak: number;
  totalComebacks: number;
  nextLevel: UnlockLevel | null;
  nextStreakTarget: number;
  nextXpTarget: number;
  progressPercent: number;
  nextUnlockTitles: string[];
}

export interface SevenDayRankPoint {
  dateKey: string;
  shortLabel: string;
  dayNumber: number;
  rank: DailyRank;
  percent: number;
  isToday: boolean;
  hasLogs: boolean;
}

export interface DayCompletionStats {
  scheduledCount: number;
  requiredCount: number;
  doneCount: number;
  lowCount: number;
  score: number;
  percent: number;
}

export interface FocusSession {
  habitId: string | null;
  title: string;
  subtitle: string;
  activeStepLabel?: string;
  totalSeconds: number;
  remainingSeconds: number;
  isRunning: boolean;
  endAtMs: number | null;
  elapsedSeconds: number;
  isExpanded: boolean;
}
