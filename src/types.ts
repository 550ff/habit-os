export type WindowId =
  | 'morning'
  | 'midday'
  | 'afternoon'
  | 'evening'
  | 'night';

export type CompletionStatus = 'none' | 'low' | 'done';

export type TabId = 'today' | 'tasks' | 'stats' | 'routine';

export type HapticStyle = 'light' | 'medium' | 'success';

export type TaskPriority = 'high' | 'normal' | 'low';

export type ScheduledItemStatus =
  | 'now'
  | 'next'
  | 'overdue'
  | 'upcoming'
  | 'done'
  | 'low';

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
  /** Optional weekdays (0=Sun..6=Sat) when this step applies */
  weekdays?: number[];
}

export interface Habit {
  id: string;
  title: string;
  window: WindowId;
  /** Weekdays 0=Sun .. 6=Sat */
  cadence: number[];
  normalTarget: string;
  lowEnergyTarget: string;
  shortHint?: string;
  icon?: HabitIconId;
  /** Estimated duration in minutes used by auto-scheduler */
  durationMinutes?: number;
  /** Optional preferred start time anchor inside its window ("HH:MM") */
  scheduledTime?: string;
  /** Accurate ordered micro-steps for this habit */
  steps?: HabitStep[];
  timerMinutes?: number;
  targetCount?: number;
  optional?: boolean;
  enabled?: boolean;
  reminderTime?: string; // "HH:MM"
  badges?: HabitBadgeRule[];
}

export interface HabitLogEntry {
  status: CompletionStatus;
  count?: number;
  focusMinutes?: number;
  completedStepIds?: string[];
  updatedAt?: string;
}

export type DayLogs = Record<string, HabitLogEntry>;

export type LogsByDate = Record<string, DayLogs>;

export interface TaskSubtask {
  id: string;
  label: string;
  done: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  dateKey: string; // YYYY-MM-DD
  startTime?: string; // "HH:MM"
  durationMinutes: number;
  priority: TaskPriority;
  done: boolean;
  notes?: string;
  subtasks: TaskSubtask[];
  createdAt: string;
}

export interface ScheduleSettings {
  wakeTime: string;
  collegeStart: string;
  collegeEnd: string;
  sleepTime: string;
  notificationsEnabled: boolean;
}

export interface HabitStoreState {
  schemaVersion: 3;
  habits: Habit[];
  logs: LogsByDate;
  schedule: ScheduleSettings;
  tasks: TaskItem[];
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
  /** Minutes from 00:00 (may exceed 1440 for post-midnight sleep times) */
  startMinutes: number;
  endMinutes: number;
  rangeLabel: string;
  startLabel: string;
  endLabel: string;
}

export interface ScheduledItem {
  kind: 'habit' | 'task';
  key: string; // "habit:<id>" or "task:<id>"
  windowId: WindowId;
  startMinutes: number;
  endMinutes: number;
  durationMinutes: number;
  startLabel: string;
  endLabel: string;
  rangeLabel: string;
  state: ScheduledItemStatus;
  habit?: Habit;
  task?: TaskItem;
}

export interface ScheduledTimeline {
  slots: WindowSlot[];
  items: ScheduledItem[];
  nowItem: ScheduledItem | null;
  nextItem: ScheduledItem | null;
  overdueItems: ScheduledItem[];
  shiftMinutes: number;
}

export interface MissedWindowInfo {
  windowId: WindowId;
  label: string;
  rangeLabel: string;
  pendingHabitIds: string[];
  pendingCount: number;
}

export interface ActiveBlockStatus {
  activeWindow: WindowId;
  activeSlot: WindowSlot;
  nextSlot: WindowSlot;
  isPreWake: boolean;
  isPastSleep: boolean;
  remainingMinutes: number;
  remainingLabel: string;
  nextLabel: string;
  /** 0..1 linear progress through the awake day [wake, sleep] */
  dayProgress: number;
  missedWindows: MissedWindowInfo[];
  totalMissedPendingCount: number;
  hasCatchUp: boolean;
}

export interface DayCompletionStats {
  scheduledCount: number;
  requiredCount: number;
  doneCount: number;
  lowCount: number;
  score: number;
  percent: number;
}

export interface HeatmapCell {
  dateKey: string;
  weekday: number;
  percent: number;
  score: number;
  total: number;
  level: 0 | 1 | 2 | 3;
}

export interface AlignedHeatmapCell extends HeatmapCell {
  /** 0 = Mon .. 6 = Sun */
  rowIndex: number;
  /** 0 .. 11 */
  colIndex: number;
  isFuture: boolean;
}

export interface MonthLabelPos {
  colIndex: number;
  label: string;
}

export interface AlignedHeatmapData {
  columns: AlignedHeatmapCell[][];
  monthLabels: MonthLabelPos[];
  cells: AlignedHeatmapCell[];
}

export interface WindowAdherence {
  windowId: WindowId;
  label: string;
  completedScore: number;
  doneCount: number;
  lowCount: number;
  scheduledCount: number;
  percent: number;
}

export interface HabitStatsSummary {
  habit: Habit;
  streak: number;
  completed30d: number;
  done30d: number;
  low30d: number;
  scheduled30d: number;
  percent30d: number;
  focusMinutes30d?: number;
}

export interface DetailedStatsReport {
  currentStreak: number;
  bestStreak: number;
  totalCompletions: number;
  activeDays: number;
  todayPercent: number;
  weekPercent: number;
  prevWeekPercent: number;
  weekDelta: number;
  monthPercent: number;
  windowAdherence: WindowAdherence[];
  habitBreakdown: HabitStatsSummary[];
  heatmap: AlignedHeatmapData;
}

export interface FocusSession {
  habitId: string | null;
  taskId: string | null;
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

export interface WeekStripDay {
  dateKey: string;
  shortLabel: string;
  dayNumber: number;
  percent: number;
  isToday: boolean;
  isSelected: boolean;
  isFuture: boolean;
  hasActivity: boolean;
}

export interface WeekBarPoint {
  dateKey: string;
  label: string;
  percent: number;
  doneCount: number;
  lowCount: number;
  scheduledCount: number;
  isToday: boolean;
  isFuture: boolean;
}

export interface OutcomeSplit30d {
  done: number;
  low: number;
  missed: number;
  total: number;
  donePct: number;
  lowPct: number;
  missedPct: number;
}
