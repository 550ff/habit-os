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

export type ScheduleMode = 'holiday' | 'college';

export type ScheduleModePref = 'auto' | ScheduleMode;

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
  /** Optional weekdays (0=Sun..6=Sat) when this step applies */
  weekdays?: number[];
}

export interface Habit {
  id: string;
  title: string;
  window: WindowId;
  /** Weekdays 0=Sun .. 6=Sat */
  cadence: number[];
  /** Optional mode restriction (omitted = active in both holiday & college) */
  modes?: ScheduleMode[];
  /** Flexible habits roll forward silently when missed instead of expiring */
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
  reminderTime?: string; // "HH:MM"
  badges?: HabitBadgeRule[];
}

export interface HabitLogEntry {
  status: CompletionStatus;
  count?: number;
  focusMinutes?: number;
  completedStepIds?: string[];
  skipped?: boolean;
  /** Minutes from 00:00 until which this item is quietly snoozed today */
  snoozedUntilMinutes?: number;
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
  modePref?: ScheduleModePref;
  holidayStart?: string; // YYYY-MM-DD
  holidayEnd?: string; // YYYY-MM-DD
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
  startMinutes: number;
  endMinutes: number;
  rangeLabel: string;
  startLabel: string;
  endLabel: string;
}

export interface ScheduledItem {
  kind: 'habit' | 'task';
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
  scheduledTasksCount: number;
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
  /** Earlier unlogged items quietly tucked away (not shown on main screen) */
  quietEarlierItems: ScheduledItem[];
  completedItems: ScheduledItem[];
  allTodayItems: ScheduledItem[];
  /** True during night wind-down (>= 9:00 PM) or when only night items remain */
  showNightSummary: boolean;
  tomorrowBrief: TomorrowBrief;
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
  rowIndex: number;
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
