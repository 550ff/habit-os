import { computeWindowSlots, formatMinutesToHHMM, parseTimeToMinutes } from '../logic/schedule';
import type { Habit, HapticStyle, ScheduleSettings } from '../types';

interface CapacitorHapticsPlugin {
  impact?: (opts: { style: 'LIGHT' | 'MEDIUM' | 'HEAVY' }) => Promise<void>;
  notification?: (opts: { type: 'SUCCESS' | 'WARNING' | 'ERROR' }) => Promise<void>;
}

interface CapacitorLocalNotification {
  id: number;
  title: string;
  body: string;
  schedule: {
    on: { hour: number; minute: number };
    repeats: true;
    allowWhileIdle?: boolean;
  };
}

interface CapacitorLocalNotificationsPlugin {
  requestPermissions?: () => Promise<{ display: string }>;
  getPending?: () => Promise<{ notifications: { id: number }[] }>;
  cancel?: (opts: { notifications: { id: number }[] }) => Promise<void>;
  schedule?: (opts: { notifications: CapacitorLocalNotification[] }) => Promise<void>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: {
    Haptics?: CapacitorHapticsPlugin;
    LocalNotifications?: CapacitorLocalNotificationsPlugin;
  };
}

interface WindowWithCapacitor extends Window {
  Capacitor?: CapacitorGlobal;
}

export interface PlannedReminder {
  id: number;
  title: string;
  body: string;
  hour: number;
  minute: number;
  hhmm: string;
}

function getCapacitor(): CapacitorGlobal | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as WindowWithCapacitor).Capacitor;
  return cap ?? null;
}

export function isNativeCapacitor(): boolean {
  const cap = getCapacitor();
  return Boolean(cap?.isNativePlatform?.());
}

/**
 * Triggers crisp haptic feedback.
 * Uses Capacitor Haptics in the Android APK; falls back to navigator.vibrate
 * on Android Chrome / no-op on desktop browsers.
 */
export function triggerHaptic(style: HapticStyle): void {
  const cap = getCapacitor();
  const haptics = cap?.Plugins?.Haptics;

  if (haptics) {
    try {
      if (style === 'success' && haptics.notification) {
        void haptics.notification({ type: 'SUCCESS' });
        return;
      }
      if (haptics.impact) {
        void haptics.impact({
          style: style === 'medium' ? 'MEDIUM' : 'LIGHT',
        });
        return;
      }
    } catch {
      // Fall through to Web Vibration API.
    }
  }

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      if (style === 'success') navigator.vibrate([10, 36, 14]);
      else if (style === 'medium') navigator.vibrate(14);
      else navigator.vibrate(8);
    }
  } catch {
    // Safe no-op in unsupported browsers.
  }
}

/** Builds deterministic daily reminder schedule for active blocks and timed habits. */
export function buildReminderPlan(
  habits: Habit[],
  schedule: ScheduleSettings,
): PlannedReminder[] {
  if (!schedule.notificationsEnabled) return [];

  const reminders: PlannedReminder[] = [];
  const slots = computeWindowSlots(schedule);
  let nextId = 1001;

  // Block-level reminders at the start of each active window.
  for (const slot of slots) {
    const windowHabits = habits.filter(
      (h) => h.enabled !== false && h.window === slot.id,
    );
    if (windowHabits.length === 0) continue;
    const norm = ((slot.startMinutes % 1440) + 1440) % 1440;
    const hour = Math.floor(norm / 60);
    const minute = norm % 60;
    reminders.push({
      id: nextId++,
      title: `${slot.label} · Habit OS`,
      body: `${windowHabits.length} habit${windowHabits.length > 1 ? 's' : ''} starting (${slot.startLabel}).`,
      hour,
      minute,
      hhmm: formatMinutesToHHMM(norm),
    });
  }

  // Per-habit exact custom reminder times.
  for (const habit of habits) {
    if (habit.enabled === false || !habit.reminderTime) continue;
    const mins = parseTimeToMinutes(habit.reminderTime, -1);
    if (mins < 0) continue;
    const hour = Math.floor(mins / 60);
    const minute = mins % 60;
    reminders.push({
      id: nextId++,
      title: habit.title,
      body: habit.normalTarget,
      hour,
      minute,
      hhmm: formatMinutesToHHMM(mins),
    });
  }

  return reminders;
}

/**
 * Syncs repeating local notifications inside Capacitor Android.
 * Safe no-op in regular browsers.
 */
export async function syncDailyReminders(
  habits: Habit[],
  schedule: ScheduleSettings,
): Promise<{ synced: number; mode: 'native' | 'web-noop' | 'disabled' }> {
  const cap = getCapacitor();
  const plugin = cap?.Plugins?.LocalNotifications;

  if (!schedule.notificationsEnabled) {
    if (plugin?.getPending && plugin.cancel) {
      try {
        const pending = await plugin.getPending();
        if (pending.notifications.length > 0) {
          await plugin.cancel({
            notifications: pending.notifications.map((n) => ({ id: n.id })),
          });
        }
      } catch {
        // Ignore native cancellation failures.
      }
    }
    return { synced: 0, mode: 'disabled' };
  }

  const plan = buildReminderPlan(habits, schedule);

  if (!plugin?.schedule) {
    return { synced: 0, mode: 'web-noop' };
  }

  try {
    if (plugin.requestPermissions) {
      const perm = await plugin.requestPermissions();
      if (perm.display !== 'granted') {
        return { synced: 0, mode: 'disabled' };
      }
    }

    if (plugin.getPending && plugin.cancel) {
      const pending = await plugin.getPending();
      if (pending.notifications.length > 0) {
        await plugin.cancel({
          notifications: pending.notifications.map((n) => ({ id: n.id })),
        });
      }
    }

    await plugin.schedule({
      notifications: plan.map((item) => ({
        id: item.id,
        title: item.title,
        body: item.body,
        schedule: {
          on: { hour: item.hour, minute: item.minute },
          repeats: true,
          allowWhileIdle: true,
        },
      })),
    });

    return { synced: plan.length, mode: 'native' };
  } catch {
    return { synced: 0, mode: 'web-noop' };
  }
}
