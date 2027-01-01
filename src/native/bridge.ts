import { computeWindowSlots, formatMinutesToHHMM, parseTimeToMinutes } from '../logic/schedule';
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

/** Ensures Android status bar stays pitch OLED black with light icons. */
export function syncStatusBarDark(): void {
  const bar = getCapacitor()?.Plugins?.StatusBar;
  if (!bar) return;
  try {
    void bar.setBackgroundColor?.({ color: '#000000' });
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

/** Builds deterministic daily reminder schedule for active blocks, habits & timed tasks. */
export function buildReminderPlan(
  habits: Habit[],
  schedule: ScheduleSettings,
  tasks: TaskItem[] = [],
): PlannedReminder[] {
  if (!schedule.notificationsEnabled) return [];

  const reminders: PlannedReminder[] = [];
  const slots = computeWindowSlots(schedule);
  let nextId = 1001;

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

  for (const task of tasks) {
    if (task.done || !task.startTime) continue;
    const mins = parseTimeToMinutes(task.startTime, -1);
    if (mins < 0) continue;
    reminders.push({
      id: nextId++,
      title: `Task · ${task.title}`,
      body: `${task.durationMinutes}m scheduled at ${formatMinutesToHHMM(mins)}.`,
      hour: Math.floor(mins / 60),
      minute: mins % 60,
      hhmm: formatMinutesToHHMM(mins),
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
      description: 'Daily schedule block, habit & task alerts',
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
            body: 'Daily reminders are active on this device.',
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
