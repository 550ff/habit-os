import { toLocalDateKey } from '../logic/habits';
import {
  computeScheduledTimeline,
  formatMinutesToHHMM,
  parseTimeToMinutes,
} from '../logic/schedule';
import type { Habit, HapticStyle, ScheduleSettings } from '../types';

const CHANNEL_ID = 'habitos_reminders';

interface CapacitorHapticsPlugin {
  impact?: (opts: { style: 'LIGHT' | 'MEDIUM' | 'HEAVY' }) => Promise<void>;
  notification?: (opts: { type: 'SUCCESS' | 'WARNING' | 'ERROR' }) => Promise<void>;
}

interface CapacitorLocalNotification {
  id: number;
  title: string;
  body: string;
  channelId?: string;
  schedule:
    | {
        on: { hour: number; minute: number };
        repeats: true;
        allowWhileIdle?: boolean;
      }
    | {
        at: Date;
        allowWhileIdle?: boolean;
      };
}

interface CapacitorLocalNotificationsPlugin {
  requestPermissions?: () => Promise<{ display: string }>;
  createChannel?: (opts: {
    id: string;
    name: string;
    description?: string;
    importance?: number;
    vibration?: boolean;
  }) => Promise<void>;
  getPending?: () => Promise<{ notifications: { id: number }[] }>;
  cancel?: (opts: { notifications: { id: number }[] }) => Promise<void>;
  schedule?: (opts: { notifications: CapacitorLocalNotification[] }) => Promise<void>;
}

interface CapacitorStatusBarPlugin {
  setBackgroundColor?: (opts: { color: string }) => Promise<void>;
  setStyle?: (opts: { style: 'DARK' | 'LIGHT' | 'DEFAULT' }) => Promise<void>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: {
    Haptics?: CapacitorHapticsPlugin;
    LocalNotifications?: CapacitorLocalNotificationsPlugin;
    StatusBar?: CapacitorStatusBarPlugin;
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
  return (window as WindowWithCapacitor).Capacitor ?? null;
}

export function isNativeCapacitor(): boolean {
  return Boolean(getCapacitor()?.isNativePlatform?.());
}

export function syncStatusBarDark(): void {
  const bar = getCapacitor()?.Plugins?.StatusBar;
  if (!bar) return;
  try {
    void bar.setBackgroundColor?.({ color: '#000000' });
    void bar.setStyle?.({ style: 'DARK' });
  } catch {
    // Safe no-op.
  }
}

export function triggerHaptic(style: HapticStyle): void {
  const haptics = getCapacitor()?.Plugins?.Haptics;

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
      if (style === 'success') navigator.vibrate([10, 28, 14]);
      else if (style === 'medium') navigator.vibrate(14);
      else navigator.vibrate(7);
    }
  } catch {
    // Safe no-op.
  }
}

/** Schedules exact calm local reminders ONLY for currently unlocked habits. */
export function buildReminderPlan(
  unlockedHabits: Habit[],
  schedule: ScheduleSettings,
  referenceDate: Date = new Date(),
): PlannedReminder[] {
  if (!schedule.notificationsEnabled) return [];

  const todayKey = toLocalDateKey(referenceDate);
  const timeline = computeScheduledTimeline(unlockedHabits, schedule, todayKey, 0);

  const reminders: PlannedReminder[] = [];
  const seen = new Set<string>();
  let nextId = 1001;

  for (const item of timeline.items) {
    const habit = item.habit;
    const targetMins = habit.reminderTime
      ? parseTimeToMinutes(habit.reminderTime, item.startMinutes)
      : item.startMinutes;
    const norm = ((targetMins % 1440) + 1440) % 1440;
    const hhmm = formatMinutesToHHMM(norm);
    const key = `${habit.id}:${hhmm}`;
    if (seen.has(key)) continue;
    seen.add(key);

    reminders.push({
      id: nextId++,
      title: habit.title,
      body: habit.shortHint ?? habit.normalTarget,
      hour: Math.floor(norm / 60),
      minute: norm % 60,
      hhmm,
    });
  }

  return reminders;
}

async function ensureReminderChannel(plugin: CapacitorLocalNotificationsPlugin): Promise<void> {
  if (!plugin.createChannel) return;
  try {
    await plugin.createChannel({
      id: CHANNEL_ID,
      name: 'Habit OS',
      description: 'Calm single-focus reminders',
      importance: 4,
      vibration: true,
    });
  } catch {
    // Ignore on non-Android platforms.
  }
}

export async function syncDailyReminders(
  unlockedHabits: Habit[],
  schedule: ScheduleSettings,
): Promise<{ synced: number; mode: 'native' | 'web-noop' | 'disabled' }> {
  const plugin = getCapacitor()?.Plugins?.LocalNotifications;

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
        // Ignore.
      }
    }
    return { synced: 0, mode: 'disabled' };
  }

  const plan = buildReminderPlan(unlockedHabits, schedule);
  if (!plugin?.schedule) return { synced: 0, mode: 'web-noop' };

  try {
    if (plugin.requestPermissions) {
      const perm = await plugin.requestPermissions();
      if (perm.display !== 'granted') return { synced: 0, mode: 'disabled' };
    }

    await ensureReminderChannel(plugin);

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
        channelId: CHANNEL_ID,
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

export async function sendTestNotification(): Promise<{
  ok: boolean;
  mode: 'native' | 'web' | 'denied' | 'unsupported';
}> {
  const plugin = getCapacitor()?.Plugins?.LocalNotifications;
  if (plugin?.schedule) {
    try {
      if (plugin.requestPermissions) {
        const perm = await plugin.requestPermissions();
        if (perm.display !== 'granted') return { ok: false, mode: 'denied' };
      }
      await ensureReminderChannel(plugin);
      await plugin.schedule({
        notifications: [
          {
            id: 9999,
            title: 'Habit OS Ready',
            body: 'Your calm daily reminders are live.',
            channelId: CHANNEL_ID,
            schedule: { at: new Date(Date.now() + 2000), allowWhileIdle: true },
          },
        ],
      });
      return { ok: true, mode: 'native' };
    } catch {
      return { ok: false, mode: 'unsupported' };
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      const perm =
        Notification.permission === 'granted'
          ? 'granted'
          : await Notification.requestPermission();
      if (perm !== 'granted') return { ok: false, mode: 'denied' };
      new Notification('Habit OS Ready', { body: 'Browser alerts active.' });
      return { ok: true, mode: 'web' };
    } catch {
      return { ok: false, mode: 'unsupported' };
    }
  }

  return { ok: false, mode: 'unsupported' };
}
