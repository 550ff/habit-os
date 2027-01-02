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
  ComebackEvent,
  CompletionStatus,
  DriftReason,
  Habit,
  HabitBadgeRule,
  HabitIconId,
  HabitLogEntry,
  HabitStep,
  HabitStoreState,
  LogsByDate,
  ScheduleMode,
  UnlockLevel,
  WindowId,
} from '../types';

export const SCHEMA_VERSION = 4 as const;
export const STORAGE_KEY = 'habit-os:v4';
export const LEGACY_STORAGE_KEY_V3 = 'habit-os:v3';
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
const VALID_STATUSES = new Set<CompletionStatus>(['none', 'low', 'done']);
const VALID_DRIFT = new Set<DriftReason>([
  'gaming',
  'scrolling',
  'lost_cool',
  'low_energy',
]);

const KNOWN_LEGACY_SEED_IDS = new Set([
  'wake_water',
  'make_bed',
  'am_brush',
  'am_oats',
  'am_groom',
  'am_prep',
  'am_sunlight_walk',
  'holiday_deep_study',
  'hydration',
  'midday_lunch',
  'college_notes',
  'afternoon_break',
  'holiday_build',
  'college_reset',
  'home_workout',
  'afternoon_walk',
  'post_workout_fuel',
  'plan_evening',
  'core_study',
  'dinner_break',
  'family_dinner',
  'market_check',
  'bounded_gaming',
  'desk_reset',
  'pm_skincare',
  'pillow_phone',
  'sleep_target',
]);

const DEFAULT_HABIT_BY_ID = new Map(DEFAULT_HABITS.map((h) => [h.id, h]));

export function createDefaultState(): HabitStoreState {
  return {
    schemaVersion: SCHEMA_VERSION,
    habits: cloneDefaultHabits(),
    logs: {},
    schedule: cloneDefaultSchedule(),
    comebacks: [],
    manualUnlockLevel: 1,
    scheduleShiftsByDate: {},
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clampUnlockLevel(val: unknown): UnlockLevel {
  if (val === 1 || val === 2 || val === 3 || val === 4 || val === 5) return val;
  return 1;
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

  const id = raw.id.trim();
  const seed = DEFAULT_HABIT_BY_ID.get(id);

  const habit: Habit = {
    id,
    title: raw.title.trim(),
    window: raw.window as WindowId,
    cadence,
    unlockLevel:
      raw.unlockLevel !== undefined
        ? clampUnlockLevel(raw.unlockLevel)
        : (seed?.unlockLevel ?? 1),
    normalTarget:
      typeof raw.normalTarget === 'string' && raw.normalTarget.trim()
        ? raw.normalTarget.trim()
        : 'Complete target',
    lowEnergyTarget:
      typeof raw.lowEnergyTarget === 'string' && raw.lowEnergyTarget.trim()
        ? raw.lowEnergyTarget.trim()
        : 'Minimum viable effort',
  };

  const modes = sanitizeModes(raw.modes);
  if (modes) habit.modes = modes;
  if (raw.flexible === true) habit.flexible = true;
  if (typeof raw.shortHint === 'string' && raw.shortHint.trim()) {
    habit.shortHint = raw.shortHint.trim().slice(0, 48);
  }
  if (typeof raw.icon === 'string' && VALID_ICONS.has(raw.icon as HabitIconId)) {
    habit.icon = raw.icon as HabitIconId;
  }
  if (
    typeof raw.durationMinutes === 'number' &&
    Number.isFinite(raw.durationMinutes) &&
    raw.durationMinutes > 0
  ) {
    habit.durationMinutes = Math.min(300, Math.round(raw.durationMinutes));
  }
  if (typeof raw.scheduledTime === 'string' && isValidTimeString(raw.scheduledTime)) {
    habit.scheduledTime = formatMinutesToHHMM(parseTimeToMinutes(raw.scheduledTime));
  }
  const steps = sanitizeSteps(raw.steps);
  if (steps) habit.steps = steps;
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

function sanitizeComebacks(raw: unknown): ComebackEvent[] {
  if (!Array.isArray(raw)) return [];
  const out: ComebackEvent[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    if (typeof item.id !== 'string' || !item.id.trim()) continue;
    if (typeof item.dateKey !== 'string' || !isValidDateKey(item.dateKey)) continue;
    if (typeof item.reason !== 'string' || !VALID_DRIFT.has(item.reason as DriftReason)) continue;
    out.push({
      id: item.id.trim(),
      dateKey: item.dateKey,
      reason: item.reason as DriftReason,
      timestamp:
        typeof item.timestamp === 'string' && item.timestamp.trim()
          ? item.timestamp
          : new Date().toISOString(),
      xpAwarded:
        typeof item.xpAwarded === 'number' && Number.isFinite(item.xpAwarded)
          ? Math.max(0, Math.min(200, Math.round(item.xpAwarded)))
          : 25,
    });
  }
  return out;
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

/**
 * Validates v4 payloads directly and cleanly upgrades legacy v1/v2/v3 saves:
 * preserves all logs, schedule, and custom user habits while installing the
 * clean 4-habit Level 1 progressive starter ladder automatically.
 */
export function validateAndNormalizeState(raw: unknown): ValidationResult {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Backup must be a JSON object.' };
  }

  const version = raw.schemaVersion;
  if (version !== 1 && version !== 2 && version !== 3 && version !== SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported schemaVersion (${String(version)}).`,
    };
  }

  if (!Array.isArray(raw.habits) || raw.habits.length === 0) {
    return { ok: false, error: 'Backup must contain at least one habit.' };
  }

  const logs = sanitizeLogs(raw.logs ?? {});
  if (!logs) {
    return { ok: false, error: 'Backup logs must be an object keyed by YYYY-MM-DD.' };
  }

  const isLegacy = version === 1 || version === 2 || version === 3;
  let habits: Habit[] = [];

  if (isLegacy) {
    // Start with the lean v7 progressive ladder + append any custom habits user added
    habits = cloneDefaultHabits();
    const seen = new Set(habits.map((h) => h.id));
    for (const item of raw.habits) {
      const parsed = sanitizeHabit(item);
      if (!parsed) continue;
      if (!KNOWN_LEGACY_SEED_IDS.has(parsed.id) && !seen.has(parsed.id)) {
        seen.add(parsed.id);
        habits.push({ ...parsed, unlockLevel: 1 });
      }
    }
  } else {
    const seen = new Set<string>();
    for (const item of raw.habits) {
      const parsed = sanitizeHabit(item);
      if (!parsed) {
        return { ok: false, error: 'Backup contains an invalid habit entry.' };
      }
      if (seen.has(parsed.id)) {
        return { ok: false, error: `Duplicate habit id: ${parsed.id}.` };
      }
      seen.add(parsed.id);
      habits.push(parsed);
    }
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
      comebacks: version === 4 ? sanitizeComebacks(raw.comebacks) : [],
      manualUnlockLevel:
        version === 4 ? clampUnlockLevel(raw.manualUnlockLevel) : 1,
      scheduleShiftsByDate:
        version >= 3 ? sanitizeShifts(raw.scheduleShiftsByDate) : {},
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
      comebacks: state.comebacks,
      manualUnlockLevel: state.manualUnlockLevel,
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
    for (const key of [
      STORAGE_KEY,
      LEGACY_STORAGE_KEY_V3,
      LEGACY_STORAGE_KEY_V2,
      LEGACY_STORAGE_KEY_V1,
    ]) {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const result = importStateFromJson(raw);
      if (result.ok) {
        if (key !== STORAGE_KEY) saveState(result.state);
        return result.state;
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
      window.localStorage.removeItem(LEGACY_STORAGE_KEY_V3);
      window.localStorage.removeItem(LEGACY_STORAGE_KEY_V2);
      window.localStorage.removeItem(LEGACY_STORAGE_KEY_V1);
    }
  } catch {
    // Ignore storage access errors.
  }
}
