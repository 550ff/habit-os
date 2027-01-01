import { toLocalDateKey } from '../logic/habits';
import {
  computeScheduledTimeline,
  formatMinutesToHHMM,
  parseTimeToMinutes,
} from '../logic/schedule';
import type { Habit, HapticStyle, ScheduleSettings, TaskItem } from '../types';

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
  const cap = (window as WindowWithCapacitor).Capacitor;
  return cap ?? null;
}

export function isNativeCapacitor(): boolean {
  const cap = getCapacitor();
  return Boolean(cap?.isNativePlatform?.());
}

export function syncStatusBarDark(): void {
  const bar = getCapacitor()?.Plugins?.StatusBar;
  if (!bar) return;
  try {
    void bar.setBackgroundColor?.({ color: '#050507' });
    void bar.setStyle?.({ style: 'DARK' });
  } catch {
    // Safe no-op outside native StatusBar plugin.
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
      if (style === 'success') navigator.vibrate([10, 30, 14]);
      else if (style === 'medium') navigator.vibrate(14);
      else navigator.vibrate(7);
    }
  } catch {
    // Safe no-op in unsupported browsers.
  }
}

/**
 * Builds exact, calm Android local notification reminders for every active habit
 * at its real scheduled clock time (or custom reminder override) + timed tasks.
 */
export function buildReminderPlan(
  habits: Habit[],
  schedule: ScheduleSettings,
  tasks: TaskItem[] = [],
  referenceDate: Date = new Date(),
): PlannedReminder[] {
  if (!schedule.notificationsEnabled) return [];

  const todayKey = toLocalDateKey(referenceDate);
  const timeline = computeScheduledTimeline(
    habits,
    [],
    schedule,
    todayKey,
    referenceDate,
    0,
  );

  const reminders: PlannedReminder[] = [];
  const seenKeys = new Set<string>();
  let nextId = 1001;

  for (const item of timeline.items) {
    if (item.kind !== 'habit' || !item.habit) continue;
    const habit = item.habit;
    const targetMins = habit.reminderTime
      ? parseTimeToMinutes(habit.reminderTime, item.startMinutes)
      : item.startMinutes;
    const norm = ((targetMins % 1440) + 1440) % 1440;
    const hhmm = formatMinutesToHHMM(norm);
    const dedupeKey = `h:${habit.id}:${hhmm}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    reminders.push({
      id: nextId++,
      title: habit.title,
      body: habit.shortHint ?? habit.normalTarget,
      hour: Math.floor(norm / 60),
      minute: norm % 60,
      hhmm,
    });
  }

  for (const task of tasks) {
    if (task.done || !task.startTime) continue;
    const mins = parseTimeToMinutes(task.startTime, -1);
    if (mins < 0) continue;
    const hhmm = formatMinutesToHHMM(mins);
    reminders.push({
      id: nextId++,
      title: `Task · ${task.title}`,
      body: `${task.durationMinutes}m scheduled at ${hhmm}.`,
      hour: Math.floor(mins / 60),
      minute: mins % 60,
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
      name: 'Habit OS Reminders',
      description: 'Calm daily reminders for your lifestyle routine & tasks',
      importance: 4,
      vibration: true,
    });
  } catch {
    // Ignore channel creation error on non-Android platforms.
  }
}

export async function syncDailyReminders(
  habits: Habit[],
  schedule: ScheduleSettings,
  tasks: TaskItem[] = [],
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
        // Ignore native cancellation failures.
      }
    }
    return { synced: 0, mode: 'disabled' };
  }

  const plan = buildReminderPlan(habits, schedule, tasks);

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
        if (perm.display !== 'granted') {
          return { ok: false, mode: 'denied' };
        }
      }
      await ensureReminderChannel(plugin);
      await plugin.schedule({
        notifications: [
          {
            id: 9999,
            title: 'Habit OS Ready',
            body: 'Your daily lifestyle reminders are active.',
            channelId: CHANNEL_ID,
            schedule: {
              at: new Date(Date.now() + 2000),
              allowWhileIdle: true,
            },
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
      new Notification('Habit OS Ready', {
        body: 'Preview alerts enabled in browser.',
      });
      return { ok: true, mode: 'web' };
    } catch {
      return { ok: false, mode: 'unsupported' };
    }
  }

  return { ok: false, mode: 'unsupported' };
}
