import type {
  ComebackEvent,
  DriftReason,
  Habit,
  LogsByDate,
  ScheduledItem,
} from '../types';
import { setEntrySkipped } from './habits';

export interface DriftProtocol {
  reason: DriftReason;
  label: string;
  sub: string;
  cue: string;
  bridgeSteps: string[];
}

export const COMEBACK_XP = 25;

export const DRIFT_PROTOCOLS: DriftProtocol[] = [
  {
    reason: 'gaming',
    label: 'Stuck in Game',
    sub: 'Free Fire loop or one-more-match pull',
    cue: 'One more match steals tomorrow’s peace. Lock the game right now.',
    bridgeSteps: [
      'Close the game completely (do not check lobby)',
      'Drink 1 full glass of cold water',
      'Splash water on your face & stand up',
    ],
  },
  {
    reason: 'scrolling',
    label: 'Scrolling',
    sub: 'Reels, Shorts, or mindless feed',
    cue: 'An endless feed gives zero real rest. Break the loop with one breath.',
    bridgeSteps: [
      'Exit the feed & place phone face-down',
      'Stand up and stretch arms overhead for 20s',
      'Look out a window at something far away',
    ],
  },
  {
    reason: 'lost_cool',
    label: 'Lost Cool',
    sub: 'Frustrated, tense, or overwhelmed',
    cue: 'Silence is control. Never act or reply while your pulse is high.',
    bridgeSteps: [
      'Step away from the screen or situation',
      'Exhale slower than you inhale — 3 times',
      'Wash hands and face with cool water',
    ],
  },
  {
    reason: 'low_energy',
    label: 'Low Energy',
    sub: 'Heavy head, lazy, or brain fog',
    cue: 'You don’t need motivation — just one tiny physical win.',
    bridgeSteps: [
      'Drink 1 full glass of water',
      'Open a window or step outside for 60s',
      'Use the Low-Energy version for your next step',
    ],
  },
];

export function getDriftProtocol(reason: DriftReason): DriftProtocol {
  return DRIFT_PROTOCOLS.find((p) => p.reason === reason) ?? DRIFT_PROTOCOLS[0];
}

/**
 * Silent Day Recalibration:
 * Clears expired earlier overdue clutter so the user returns to a calm,
 * clutter-free screen with ONLY ONE realistic next step, and logs Comeback XP.
 */
export function applyDriftComeback(
  logs: LogsByDate,
  comebacks: ComebackEvent[],
  overdueItems: ScheduledItem[],
  todayKey: string,
  reason: DriftReason,
  nowIso: string,
): {
  logs: LogsByDate;
  comebacks: ComebackEvent[];
  clearedCount: number;
  keptHabit: Habit | null;
} {
  let nextLogs = logs;
  let clearedCount = 0;

  // Keep at most 1 flexible overdue item (e.g. Focus Block or Workout); silently clear the rest
  let keptHabit: Habit | null = null;
  for (const item of overdueItems) {
    if (!keptHabit && item.habit.flexible && !item.habit.optional) {
      keptHabit = item.habit;
      continue;
    }
    nextLogs = setEntrySkipped(nextLogs, todayKey, item.habit.id, true, nowIso);
    clearedCount += 1;
  }

  const event: ComebackEvent = {
    id: `cb_${Date.now()}_${comebacks.length}`,
    dateKey: todayKey,
    reason,
    timestamp: nowIso,
    xpAwarded: COMEBACK_XP,
  };

  return {
    logs: nextLogs,
    comebacks: [event, ...comebacks],
    clearedCount,
    keptHabit,
  };
}
