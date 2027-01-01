import { cloneDefaultHabits, DEFAULT_HABITS } from '../data/defaultHabits';
import { isValidDateKey } from '../logic/habits';
import {
  cloneDefaultSchedule,
  formatMinutesToHHMM,
  isValidTimeString,
  parseTimeToMinutes,
  sanitizeSchedule,
} from '../logic/schedule';
import type {
  CompletionStatus,
  Habit,
  HabitBadgeRule,
  HabitIconId,
  HabitLogEntry,
  HabitStep,
  HabitStoreState,
  LogsByDate,
  ScheduleMode,
  TaskItem,
  TaskPriority,
  TaskSubtask,
  WindowId,
} from '../types';

export const SCHEMA_VERSION = 3 as const;
export const STORAGE_KEY = 'habit-os:v3';
export const LEGACY_STORAGE_KEY_V2 = 'habit-os:v2';
export const LEGACY_STORAGE_KEY_V1 = 'habit-os:v1';

const VALID_WINDOWS = new Set<WindowId>([
  'morning',
  'midday',
  'afternoon',
  'evening',
  'night',
]);

const VALID_ICONS = new Set<HabitIconId>([
  'droplet',
  'bed',
  'brush',
  'bowl',
  'sparkle',
  'bottle',
  'home',
  'dumbbell',
  'peanut',
  'book',
  'chart',
  'gamepad',
  'moon',
  'shield',
  'bolt',
  'clock',
  'flame',
  'walk',
  'note',
  'utensils',
  'sun',
  'list',
]);

const VALID_MODES = new Set<ScheduleMode>(['holiday', 'college']);
const VALID_PRIORITIES = new Set<TaskPriority>(['high', 'normal', 'low']);
const VALID_STATUSES = new Set<CompletionStatus>(['none', 'low', 'done']);

const DEFAULT_HABIT_BY_ID = new Map(DEFAULT_HABITS.map((h) => [h.id, h]));

export function createDefaultState(): HabitStoreState {
  return {
    schemaVersion: SCHEMA_VERSION,
    habits: cloneDefaultHabits(),
    logs: {},
    schedule: cloneDefaultSchedule(),
    tasks: [],
    scheduleShiftsByDate: {},
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeWeekdays(value: unknown): number[] | null {
  if (!Array.isArray(value)) return null;
  const days = new Set<number>();
  for (const item of value) {
    if (
      typeof item === 'number' &&
      Number.isInteger(item) &&
      item >= 0 &&
      item <= 6
    ) {
      days.add(item);
    }
  }
  return days.size > 0 ? [...days].sort((a, b) => a - b) : null;
}

function sanitizeModes(value: unknown): ScheduleMode[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out = value.filter(
    (m): m is ScheduleMode => typeof m === 'string' && VALID_MODES.has(m as ScheduleMode),
  );
  return out.length > 0 ? [...new Set(out)] : undefined;
}

function sanitizeBadges(value: unknown): HabitBadgeRule[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const rules: HabitBadgeRule[] = [];
  for (const item of value) {
    if (!isPlainObject(item)) continue;
    if (typeof item.label !== 'string' || !item.label.trim()) continue;
    const weekdays = sanitizeWeekdays(item.weekdays);
    if (!weekdays) continue;
    rules.push({ label: item.label.trim().slice(0, 24), weekdays });
  }
  return rules.length > 0 ? rules : undefined;
}

function sanitizeSteps(value: unknown): HabitStep[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const steps: HabitStep[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!isPlainObject(item)) continue;
    if (typeof item.id !== 'string' || !item.id.trim()) continue;
    if (typeof item.label !== 'string' || !item.label.trim()) continue;
    const id = item.id.trim().slice(0, 40);
    if (seen.has(id)) continue;
    seen.add(id);
    const step: HabitStep = {
      id,
      label: item.label.trim().slice(0, 140),
    };
    if (
      typeof item.durationMin === 'number' &&
      Number.isFinite(item.durationMin) &&
      item.durationMin > 0
    ) {
      step.durationMin = Math.min(240, Math.round(item.durationMin));
    }
    const weekdays = sanitizeWeekdays(item.weekdays);
    if (weekdays) step.weekdays = weekdays;
    steps.push(step);
  }
  return steps.length > 0 ? steps : undefined;
}

function sanitizeHabit(raw: unknown, enrichMissingDefaults: boolean): Habit | null {
  if (!isPlainObject(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (typeof raw.title !== 'string' || !raw.title.trim()) return null;
  if (
    typeof raw.window !== 'string' ||
    !VALID_WINDOWS.has(raw.window as WindowId)
  ) {
    return null;
  }

  const cadence = sanitizeWeekdays(raw.cadence);
  if (!cadence) return null;

  const id = raw.id.trim();
  const seed = enrichMissingDefaults ? DEFAULT_HABIT_BY_ID.get(id) : undefined;

  const normalTarget =
    typeof raw.normalTarget === 'string' && raw.normalTarget.trim()
      ? raw.normalTarget.trim()
      : 'Complete target';

  const lowEnergyTarget =
    typeof raw.lowEnergyTarget === 'string' && raw.lowEnergyTarget.trim()
      ? raw.lowEnergyTarget.trim()
      : 'Minimum viable effort';

  const habit: Habit = {
    id,
    title: raw.title.trim(),
    window: raw.window as WindowId,
    cadence,
    normalTarget,
    lowEnergyTarget,
  };

  const modes = sanitizeModes(raw.modes);
  if (modes) habit.modes = modes;
  else if (seed?.modes) habit.modes = [...seed.modes];

  if (raw.flexible === true) habit.flexible = true;
  else if (seed?.flexible) habit.flexible = true;

  if (typeof raw.shortHint === 'string' && raw.shortHint.trim()) {
    habit.shortHint = raw.shortHint.trim().slice(0, 48);
  } else if (seed?.shortHint) {
    habit.shortHint = seed.shortHint;
  }

  if (typeof raw.icon === 'string' && VALID_ICONS.has(raw.icon as HabitIconId)) {
    habit.icon = raw.icon as HabitIconId;
  } else if (seed?.icon) {
    habit.icon = seed.icon;
  }

  if (
    typeof raw.durationMinutes === 'number' &&
    Number.isFinite(raw.durationMinutes) &&
    raw.durationMinutes > 0
  ) {
    habit.durationMinutes = Math.min(300, Math.round(raw.durationMinutes));
  } else if (seed?.durationMinutes) {
    habit.durationMinutes = seed.durationMinutes;
  }

  if (typeof raw.scheduledTime === 'string' && isValidTimeString(raw.scheduledTime)) {
    habit.scheduledTime = formatMinutesToHHMM(parseTimeToMinutes(raw.scheduledTime));
  } else if (seed?.scheduledTime) {
    habit.scheduledTime = seed.scheduledTime;
  }

  const steps = sanitizeSteps(raw.steps);
  if (steps) {
    habit.steps = steps;
  } else if (seed?.steps) {
    habit.steps = seed.steps.map((s) => ({
      ...s,
      ...(s.weekdays ? { weekdays: [...s.weekdays] } : {}),
    }));
  }

  if (
    typeof raw.timerMinutes === 'number' &&
    Number.isFinite(raw.timerMinutes) &&
    raw.timerMinutes > 0
  ) {
    habit.timerMinutes = Math.min(240, Math.round(raw.timerMinutes));
  }

  if (
    typeof raw.targetCount === 'number' &&
    Number.isFinite(raw.targetCount) &&
    raw.targetCount > 0
  ) {
    habit.targetCount = Math.min(50, Math.round(raw.targetCount));
  }

  if (raw.optional === true) habit.optional = true;
  if (raw.enabled === false) habit.enabled = false;

  if (typeof raw.reminderTime === 'string' && isValidTimeString(raw.reminderTime)) {
    habit.reminderTime = formatMinutesToHHMM(parseTimeToMinutes(raw.reminderTime));
  }

  const badges = sanitizeBadges(raw.badges);
  if (badges) habit.badges = badges;

  return habit;
}

function sanitizeLogs(rawLogs: unknown): LogsByDate | null {
  if (!isPlainObject(rawLogs)) return null;
  const cleanLogs: LogsByDate = {};

  for (const [dateKey, dayRaw] of Object.entries(rawLogs)) {
    if (!isValidDateKey(dateKey) || !isPlainObject(dayRaw)) continue;
    const cleanDay: Record<string, HabitLogEntry> = {};

    for (const [habitId, entryRaw] of Object.entries(dayRaw)) {
      if (!habitId.trim() || !isPlainObject(entryRaw)) continue;
      const status = entryRaw.status;
      if (
        typeof status !== 'string' ||
        !VALID_STATUSES.has(status as CompletionStatus)
      ) {
        continue;
      }
      const entry: HabitLogEntry = { status: status as CompletionStatus };
      if (
        typeof entryRaw.count === 'number' &&
        Number.isFinite(entryRaw.count) &&
        entryRaw.count >= 0
      ) {
        entry.count = Math.round(entryRaw.count);
      }
      if (
        typeof entryRaw.focusMinutes === 'number' &&
        Number.isFinite(entryRaw.focusMinutes) &&
        entryRaw.focusMinutes > 0
      ) {
        entry.focusMinutes = Math.min(1440, Math.round(entryRaw.focusMinutes));
      }
      if (Array.isArray(entryRaw.completedStepIds)) {
        const ids = entryRaw.completedStepIds.filter(
          (id): id is string => typeof id === 'string' && id.trim().length > 0,
        );
        if (ids.length > 0) entry.completedStepIds = [...new Set(ids)];
      }
      if (entryRaw.skipped === true) entry.skipped = true;
      if (
        typeof entryRaw.snoozedUntilMinutes === 'number' &&
        Number.isFinite(entryRaw.snoozedUntilMinutes) &&
        entryRaw.snoozedUntilMinutes > 0
      ) {
        entry.snoozedUntilMinutes = Math.round(entryRaw.snoozedUntilMinutes);
      }
      if (typeof entryRaw.updatedAt === 'string' && entryRaw.updatedAt.trim()) {
        entry.updatedAt = entryRaw.updatedAt;
      }
      if (
        entry.status !== 'none' ||
        entry.skipped === true ||
        (entry.snoozedUntilMinutes !== undefined && entry.snoozedUntilMinutes > 0) ||
        (entry.count !== undefined && entry.count > 0) ||
        (entry.focusMinutes !== undefined && entry.focusMinutes > 0) ||
        (entry.completedStepIds && entry.completedStepIds.length > 0)
      ) {
        cleanDay[habitId] = entry;
      }
    }

    if (Object.keys(cleanDay).length > 0) cleanLogs[dateKey] = cleanDay;
  }

  return cleanLogs;
}

function sanitizeTasks(rawTasks: unknown): TaskItem[] {
  if (!Array.isArray(rawTasks)) return [];
  const tasks: TaskItem[] = [];
  const seen = new Set<string>();

  for (const item of rawTasks) {
    if (!isPlainObject(item)) continue;
    if (typeof item.id !== 'string' || !item.id.trim()) continue;
    if (typeof item.title !== 'string' || !item.title.trim()) continue;
    if (typeof item.dateKey !== 'string' || !isValidDateKey(item.dateKey)) continue;
    const id = item.id.trim();
    if (seen.has(id)) continue;
    seen.add(id);

    const priority: TaskPriority =
      typeof item.priority === 'string' && VALID_PRIORITIES.has(item.priority as TaskPriority)
        ? (item.priority as TaskPriority)
        : 'normal';

    const subtasks: TaskSubtask[] = [];
    if (Array.isArray(item.subtasks)) {
      for (const st of item.subtasks) {
        if (!isPlainObject(st)) continue;
        if (typeof st.id !== 'string' || !st.id.trim()) continue;
        if (typeof st.label !== 'string' || !st.label.trim()) continue;
        subtasks.push({
          id: st.id.trim().slice(0, 40),
          label: st.label.trim().slice(0, 140),
          done: st.done === true,
        });
      }
    }

    const durationMinutes =
      typeof item.durationMinutes === 'number' &&
      Number.isFinite(item.durationMinutes) &&
      item.durationMinutes > 0
        ? Math.min(240, Math.round(item.durationMinutes))
        : 20;

    tasks.push({
      id,
      title: item.title.trim().slice(0, 120),
      dateKey: item.dateKey,
      ...(typeof item.startTime === 'string' && isValidTimeString(item.startTime)
        ? { startTime: formatMinutesToHHMM(parseTimeToMinutes(item.startTime)) }
        : {}),
      durationMinutes,
      priority,
      done: item.done === true,
      ...(typeof item.notes === 'string' && item.notes.trim()
        ? { notes: item.notes.trim().slice(0, 300) }
        : {}),
      subtasks,
      createdAt:
        typeof item.createdAt === 'string' && item.createdAt.trim()
          ? item.createdAt
          : new Date().toISOString(),
    });
  }

  return tasks;
}

function sanitizeShifts(raw: unknown): Record<string, number> {
  if (!isPlainObject(raw)) return {};
  const clean: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (isValidDateKey(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      clean[k] = Math.min(240, Math.round(v));
    }
  }
  return clean;
}

export type ValidationResult =
  | { ok: true; state: HabitStoreState; migratedFrom?: number }
  | { ok: false; error: string };

export function validateAndNormalizeState(raw: unknown): ValidationResult {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Backup must be a JSON object.' };
  }

  const version = raw.schemaVersion;
  if (version !== 1 && version !== 2 && version !== SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported schemaVersion (${String(version)}). Expected 1, 2, or ${SCHEMA_VERSION}.`,
    };
  }

  if (!Array.isArray(raw.habits) || raw.habits.length === 0) {
    return { ok: false, error: 'Backup must contain at least one habit.' };
  }

  const isLegacy = version === 1 || version === 2;
  const seenIds = new Set<string>();
  const habits: Habit[] = [];
  for (const item of raw.habits) {
    const habit = sanitizeHabit(item, isLegacy);
    if (!habit) {
      return { ok: false, error: 'Backup contains an invalid habit entry.' };
    }
    if (seenIds.has(habit.id)) {
      return { ok: false, error: `Duplicate habit id: ${habit.id}.` };
    }
    seenIds.add(habit.id);
    habits.push(habit);
  }

  const logs = sanitizeLogs(raw.logs ?? {});
  if (!logs) {
    return {
      ok: false,
      error: 'Backup logs must be an object keyed by YYYY-MM-DD.',
    };
  }

  const schedule =
    version === 1 ? cloneDefaultSchedule() : sanitizeSchedule(raw.schedule);
  const tasks = version === 3 ? sanitizeTasks(raw.tasks) : [];
  const scheduleShiftsByDate =
    version === 3 ? sanitizeShifts(raw.scheduleShiftsByDate) : {};

  return {
    ok: true,
    state: {
      schemaVersion: SCHEMA_VERSION,
      habits,
      logs,
      schedule,
      tasks,
      scheduleShiftsByDate,
    },
    ...(isLegacy ? { migratedFrom: version } : {}),
  };
}

export function exportStateToJson(state: HabitStoreState): string {
  return JSON.stringify(
    {
      schemaVersion: SCHEMA_VERSION,
      habits: state.habits,
      logs: state.logs,
      schedule: sanitizeSchedule(state.schedule),
      tasks: state.tasks,
      scheduleShiftsByDate: sanitizeShifts(state.scheduleShiftsByDate),
    },
    null,
    2,
  );
}

export function importStateFromJson(jsonText: string): ValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'Invalid JSON file.' };
  }
  return validateAndNormalizeState(parsed);
}

export function loadState(): HabitStoreState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultState();
    }
    const rawV3 = window.localStorage.getItem(STORAGE_KEY);
    if (rawV3) {
      const result = importStateFromJson(rawV3);
      if (result.ok) return result.state;
    }

    const rawV2 = window.localStorage.getItem(LEGACY_STORAGE_KEY_V2);
    if (rawV2) {
      const migrated = importStateFromJson(rawV2);
      if (migrated.ok) {
        saveState(migrated.state);
        return migrated.state;
      }
    }

    const rawV1 = window.localStorage.getItem(LEGACY_STORAGE_KEY_V1);
    if (rawV1) {
      const migrated = importStateFromJson(rawV1);
      if (migrated.ok) {
        saveState(migrated.state);
        return migrated.state;
      }
    }

    return createDefaultState();
  } catch {
    return createDefaultState();
  }
}

export function saveState(state: HabitStoreState): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return false;
    }
    window.localStorage.setItem(STORAGE_KEY, exportStateToJson(state));
    return true;
  } catch {
    return false;
  }
}

export function clearState(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(LEGACY_STORAGE_KEY_V2);
      window.localStorage.removeItem(LEGACY_STORAGE_KEY_V1);
    }
  } catch {
    // Ignore storage access errors in restricted environments.
  }
}
