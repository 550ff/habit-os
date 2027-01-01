import { cloneDefaultHabits } from '../data/defaultHabits';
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
  HabitStoreState,
  LogsByDate,
  WindowId,
} from '../types';

export const SCHEMA_VERSION = 2 as const;
export const STORAGE_KEY = 'habit-os:v2';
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
]);

const VALID_STATUSES = new Set<CompletionStatus>(['none', 'low', 'done']);

export function createDefaultState(): HabitStoreState {
  return {
    schemaVersion: SCHEMA_VERSION,
    habits: cloneDefaultHabits(),
    logs: {},
    schedule: cloneDefaultSchedule(),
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

function sanitizeHabit(raw: unknown): Habit | null {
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

  const normalTarget =
    typeof raw.normalTarget === 'string' && raw.normalTarget.trim()
      ? raw.normalTarget.trim()
      : 'Complete target';

  const lowEnergyTarget =
    typeof raw.lowEnergyTarget === 'string' && raw.lowEnergyTarget.trim()
      ? raw.lowEnergyTarget.trim()
      : 'Minimum viable effort';

  const habit: Habit = {
    id: raw.id.trim(),
    title: raw.title.trim(),
    window: raw.window as WindowId,
    cadence,
    normalTarget,
    lowEnergyTarget,
  };

  if (typeof raw.shortHint === 'string' && raw.shortHint.trim()) {
    habit.shortHint = raw.shortHint.trim().slice(0, 48);
  }

  if (typeof raw.icon === 'string' && VALID_ICONS.has(raw.icon as HabitIconId)) {
    habit.icon = raw.icon as HabitIconId;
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

  if (raw.optional === true) {
    habit.optional = true;
  }

  if (raw.enabled === false) {
    habit.enabled = false;
  }

  if (typeof raw.reminderTime === 'string' && isValidTimeString(raw.reminderTime)) {
    habit.reminderTime = formatMinutesToHHMM(parseTimeToMinutes(raw.reminderTime));
  }

  const badges = sanitizeBadges(raw.badges);
  if (badges) {
    habit.badges = badges;
  }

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
      if (typeof entryRaw.updatedAt === 'string' && entryRaw.updatedAt.trim()) {
        entry.updatedAt = entryRaw.updatedAt;
      }
      if (
        entry.status !== 'none' ||
        (entry.count !== undefined && entry.count > 0) ||
        (entry.focusMinutes !== undefined && entry.focusMinutes > 0)
      ) {
        cleanDay[habitId] = entry;
      }
    }

    if (Object.keys(cleanDay).length > 0) {
      cleanLogs[dateKey] = cleanDay;
    }
  }

  return cleanLogs;
}

export type ValidationResult =
  | { ok: true; state: HabitStoreState; migratedFrom?: number }
  | { ok: false; error: string };

/**
 * Validates v2 payloads directly and cleanly migrates legacy v1 backups
 * while preserving every habit and completion log.
 */
export function validateAndNormalizeState(raw: unknown): ValidationResult {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Backup must be a JSON object.' };
  }

  const version = raw.schemaVersion;
  if (version !== 1 && version !== SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported schemaVersion (${String(version)}). Expected 1 or ${SCHEMA_VERSION}.`,
    };
  }

  if (!Array.isArray(raw.habits) || raw.habits.length === 0) {
    return { ok: false, error: 'Backup must contain at least one habit.' };
  }

  const seenIds = new Set<string>();
  const habits: Habit[] = [];
  for (const item of raw.habits) {
    const habit = sanitizeHabit(item);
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

  return {
    ok: true,
    state: {
      schemaVersion: SCHEMA_VERSION,
      habits,
      logs,
      schedule,
    },
    ...(version === 1 ? { migratedFrom: 1 } : {}),
  };
}

export function exportStateToJson(state: HabitStoreState): string {
  return JSON.stringify(
    {
      schemaVersion: SCHEMA_VERSION,
      habits: state.habits,
      logs: state.logs,
      schedule: sanitizeSchedule(state.schedule),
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
    const rawV2 = window.localStorage.getItem(STORAGE_KEY);
    if (rawV2) {
      const result = importStateFromJson(rawV2);
      if (result.ok) return result.state;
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
      window.localStorage.removeItem(LEGACY_STORAGE_KEY_V1);
    }
  } catch {
    // Ignore storage access errors in restricted environments.
  }
}
