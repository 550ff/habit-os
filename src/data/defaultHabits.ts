import type { Habit, UnlockLevel } from '../types';

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export const WEEKDAYS_MON_FRI = [1, 2, 3, 4, 5];
export const MON_SAT = [1, 2, 3, 4, 5, 6];
export const MON_THU = [1, 4];
export const RECOVERY_DAYS = [0, 2, 3, 5, 6];

export interface LevelMilestone {
  level: UnlockLevel;
  title: string;
  streakRequired: number;
  xpRequired: number;
  summary: string;
}

export const LEVEL_MILESTONES: LevelMilestone[] = [
  {
    level: 1,
    title: 'Foundation',
    streakRequired: 0,
    xpRequired: 0,
    summary: '4 core daily anchors',
  },
  {
    level: 2,
    title: 'Movement',
    streakRequired: 3,
    xpRequired: 150,
    summary: 'Home Workout & Rest Walk',
  },
  {
    level: 3,
    title: 'Control',
    streakRequired: 7,
    xpRequired: 400,
    summary: 'Bounded Free Fire Timer',
  },
  {
    level: 4,
    title: 'Fuel',
    streakRequired: 12,
    xpRequired: 750,
    summary: 'Oats & Hydration Refills',
  },
  {
    level: 5,
    title: 'Mastery',
    streakRequired: 18,
    xpRequired: 1200,
    summary: 'Deep Study & Daily Chart',
  },
];

/**
 * Progressive Level 1–5 Habit Ladder.
 * Day 1 starts strictly with 4 essentials so the mind never hits overload.
 * New habits unlock automatically as streak or XP grows.
 */
export const DEFAULT_HABITS: Habit[] = [
  // ===================== LEVEL 1: FOUNDATION (DAY 1 — 4 ESSENTIALS) =====================
  {
    id: 'wake_water',
    title: 'Wake & Water',
    window: 'morning',
    cadence: ALL_DAYS,
    unlockLevel: 1,
    icon: 'droplet',
    durationMinutes: 10,
    shortHint: 'Water · breath · bed',
    normalTarget: '10s quiet breath before phone, 1 glass water, make bed.',
    lowEnergyTarget: 'Half glass water & straighten blanket.',
    steps: [
      { id: 'ww_1', label: '10s stillness before touching phone', durationMin: 1 },
      { id: 'ww_2', label: 'Drink 1 full glass of water', durationMin: 3 },
      { id: 'ww_3', label: 'Open window & make bed', durationMin: 6 },
    ],
  },
  {
    id: 'am_sunlight_walk',
    title: 'Sunlight Walk',
    window: 'morning',
    cadence: ALL_DAYS,
    unlockLevel: 1,
    icon: 'sun',
    durationMinutes: 20,
    timerMinutes: 15,
    shortHint: 'Sun · walk · 5 breaths',
    normalTarget: '15m morning walk in natural sunlight + 5 slow deep breaths.',
    lowEnergyTarget: '5m outside in daylight + 5 slow breaths.',
    steps: [
      { id: 'as_1', label: 'Step outside in sunlight (no reels)', durationMin: 2 },
      { id: 'as_2', label: '15m brisk walk to clear mind', durationMin: 15 },
      { id: 'as_3', label: '5 slow Anulom Vilom breaths', durationMin: 3 },
    ],
  },
  {
    id: 'core_study',
    title: '30m Focus Block',
    window: 'midday',
    cadence: ALL_DAYS,
    unlockLevel: 1,
    flexible: true,
    icon: 'book',
    durationMinutes: 30,
    timerMinutes: 30,
    scheduledTime: '11:00',
    shortHint: 'Phone away · 1 topic',
    normalTarget: '30m single-topic focus (BSc subject or skill) with phone on DND.',
    lowEnergyTarget: '10m reading or 1 previous-year question.',
    steps: [
      { id: 'cs_1', label: 'Put phone on DND away from desk', durationMin: 2 },
      { id: 'cs_2', label: '25m focused study on 1 exact topic', durationMin: 25 },
      { id: 'cs_3', label: 'Write 1 line where to resume next', durationMin: 3 },
    ],
  },
  {
    id: 'sleep_target',
    title: 'Night Care & Sleep',
    window: 'night',
    cadence: ALL_DAYS,
    unlockLevel: 1,
    icon: 'moon',
    durationMinutes: 20,
    shortHint: 'Wash · phone away · rest',
    normalTarget:
      "Garnier wash + Pond's (2% salicylic serum Mon/Wed/Fri), phone away, 7–8h sleep.",
    lowEnergyTarget: 'Wash face & plug phone away from bed.',
    badges: [
      {
        label: 'SERUM',
        weekdays: [1, 3, 5],
      },
      {
        label: 'HAIR WASH',
        weekdays: [2, 5, 0],
      },
    ],
    steps: [
      { id: 'st_1', label: "Garnier wash + Pond's moisturizer", durationMin: 4 },
      { id: 'st_2', label: '2% salicylic serum (thin layer)', durationMin: 4, weekdays: [1, 3, 5] },
      { id: 'st_3', label: 'Clean pillow towel & phone away from bed', durationMin: 4 },
      { id: 'st_4', label: 'Lights out for 7–8h recovery sleep', durationMin: 8 },
    ],
  },

  // ===================== LEVEL 2: MOVEMENT (3-DAY STREAK / 150 XP) =====================
  {
    id: 'home_workout',
    title: 'Home Workout',
    window: 'afternoon',
    cadence: MON_THU,
    unlockLevel: 2,
    flexible: true,
    icon: 'dumbbell',
    durationMinutes: 40,
    timerMinutes: 40,
    shortHint: 'Mon & Thu strength',
    normalTarget: 'Full home workout: warm-up, push-ups, squats, back/core, stretch.',
    lowEnergyTarget: '5m mobility + 10 push-ups + 15 squats.',
    steps: [
      { id: 'hw_1', label: '5m joint warm-up', durationMin: 5 },
      { id: 'hw_2', label: 'Push-ups & squats (3 sets each)', durationMin: 20 },
      { id: 'hw_3', label: 'Back holds, plank & 5m stretch', durationMin: 15 },
    ],
  },
  {
    id: 'afternoon_walk',
    title: 'Recovery Walk',
    window: 'afternoon',
    cadence: RECOVERY_DAYS,
    unlockLevel: 2,
    flexible: true,
    icon: 'walk',
    durationMinutes: 20,
    timerMinutes: 20,
    shortHint: 'Rest day · clear head',
    normalTarget: '20m easy walk or light shadowboxing + 5m stretch on rest days.',
    lowEnergyTarget: '10m indoor stretch or short stroll.',
    steps: [
      { id: 'aw_1', label: '15m easy walk or shadowboxing', durationMin: 15 },
      { id: 'aw_2', label: '5m hips & shoulder stretch', durationMin: 5 },
    ],
  },

  // ===================== LEVEL 3: CONTROL (7-DAY STREAK / 400 XP) =====================
  {
    id: 'bounded_gaming',
    title: 'Bounded Free Fire',
    window: 'evening',
    cadence: ALL_DAYS,
    unlockLevel: 3,
    icon: 'gamepad',
    durationMinutes: 45,
    timerMinutes: 45,
    shortHint: '45m hard stop rule',
    normalTarget: 'Play guilt-free strictly inside a 45m timer, then close immediately.',
    lowEnergyTarget: '15m music or short unwind.',
    steps: [
      { id: 'bg_1', label: 'Start 45m timer before opening game', durationMin: 1 },
      { id: 'bg_2', label: 'Enjoy planned matches guilt-free', durationMin: 42 },
      { id: 'bg_3', label: 'Close app right when timer ends', durationMin: 2 },
    ],
  },

  // ===================== LEVEL 4: FUEL (12-DAY STREAK / 750 XP) =====================
  {
    id: 'am_oats',
    title: 'Oats Breakfast',
    window: 'morning',
    cadence: ALL_DAYS,
    unlockLevel: 4,
    icon: 'bowl',
    durationMinutes: 20,
    shortHint: 'Warm meal · no phone',
    normalTarget: 'Cook and eat warm oats without scrolling, then fill water bottle.',
    lowEnergyTarget: 'Peanuts/fruit + full glass of water.',
    steps: [
      { id: 'ao_1', label: 'Prepare warm oats', durationMin: 8 },
      { id: 'ao_2', label: 'Eat calmly without screens', durationMin: 12 },
    ],
  },
  {
    id: 'hydration',
    title: 'Hydration Refills',
    window: 'midday',
    cadence: ALL_DAYS,
    unlockLevel: 4,
    icon: 'bottle',
    durationMinutes: 15,
    scheduledTime: '13:00',
    targetCount: 3,
    shortHint: '3 refills · 2.5–3L',
    normalTarget: 'Refill your bottle 3 times across morning, lunch & afternoon.',
    lowEnergyTarget: '1 extra refill before evening.',
    steps: [
      { id: 'hy_1', label: 'Bottle 1 before noon', durationMin: 5 },
      { id: 'hy_2', label: 'Bottle 2 with lunch', durationMin: 5 },
      { id: 'hy_3', label: 'Bottle 3 before evening', durationMin: 5 },
    ],
  },

  // ===================== LEVEL 5: MASTERY (18-DAY STREAK / 1200 XP) =====================
  {
    id: 'holiday_deep_study',
    title: 'Deep Study Sprint',
    window: 'evening',
    cadence: ALL_DAYS,
    unlockLevel: 5,
    modes: ['holiday'],
    flexible: true,
    icon: 'book',
    durationMinutes: 60,
    timerMinutes: 60,
    shortHint: '2nd sprint · PYQs',
    normalTarget: '60m second deep study sprint (PYQs / numericals / coding).',
    lowEnergyTarget: '15m light formula recall.',
    steps: [
      { id: 'hs_1', label: '30m problem solving or code', durationMin: 30 },
      { id: 'hs_2', label: '5m water break (no phone)', durationMin: 5 },
      { id: 'hs_3', label: '25m revision & notes', durationMin: 25 },
    ],
  },
  {
    id: 'college_notes',
    title: 'Class Doubts Review',
    window: 'midday',
    cadence: MON_SAT,
    unlockLevel: 5,
    modes: ['college'],
    icon: 'note',
    durationMinutes: 20,
    scheduledTime: '14:30',
    shortHint: 'Unclear topics + dates',
    normalTarget: 'Write 1–2 unclear class topics and exam/file dates.',
    lowEnergyTarget: 'Quick photo of key board notes.',
    steps: [
      { id: 'cn_1', label: 'Note 1–2 confusing topics', durationMin: 10 },
      { id: 'cn_2', label: 'Check pending assignment dates', durationMin: 10 },
    ],
  },
  {
    id: 'market_check',
    title: 'Daily Chart Check',
    window: 'evening',
    cadence: WEEKDAYS_MON_FRI,
    unlockLevel: 5,
    optional: true,
    icon: 'chart',
    durationMinutes: 15,
    timerMinutes: 15,
    shortHint: '1D swing setups',
    normalTarget: '15m daily timeframe review for swing setups, journal levels, close.',
    lowEnergyTarget: 'Skip cleanly.',
    steps: [
      { id: 'mc_1', label: 'Scan watchlist on Daily (1D) chart only', durationMin: 8 },
      { id: 'mc_2', label: 'Log key level & close app', durationMin: 7 },
    ],
  },
];

export function cloneDefaultHabits(): Habit[] {
  return DEFAULT_HABITS.map((h) => ({
    ...h,
    cadence: [...h.cadence],
    ...(h.modes ? { modes: [...h.modes] } : {}),
    badges: h.badges?.map((b) => ({ ...b, weekdays: [...b.weekdays] })),
    steps: h.steps?.map((s) => ({
      ...s,
      ...(s.weekdays ? { weekdays: [...s.weekdays] } : {}),
    })),
  }));
}
