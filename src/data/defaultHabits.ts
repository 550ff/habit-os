import type { Habit } from '../types';

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export const WEEKDAYS_MON_FRI = [1, 2, 3, 4, 5];
export const MON_SAT = [1, 2, 3, 4, 5, 6];
export const MON_THU = [1, 4];

export const DEFAULT_HABITS: Habit[] = [
  // Morning
  {
    id: 'wake_water',
    title: 'Wake & Water',
    window: 'morning',
    cadence: ALL_DAYS,
    icon: 'droplet',
    shortHint: '1 glass right away',
    normalTarget: '1 full glass right after waking',
    lowEnergyTarget: 'Half a glass',
  },
  {
    id: 'make_bed',
    title: 'Make Bed + Air Room',
    window: 'morning',
    cadence: ALL_DAYS,
    icon: 'bed',
    shortHint: 'Bed & desk · 2m',
    normalTarget: 'Tidy bed & study desk (2 min)',
    lowEnergyTarget: 'Pull blanket straight',
  },
  {
    id: 'am_brush',
    title: 'Brush & Plain Rinse',
    window: 'morning',
    cadence: ALL_DAYS,
    icon: 'brush',
    shortHint: 'Brush + water rinse',
    normalTarget: 'Brush + plain water face rinse',
    lowEnergyTarget: 'Quick rinse',
  },
  {
    id: 'am_oats',
    title: 'Fuel (Oats / Breakfast)',
    window: 'morning',
    cadence: ALL_DAYS,
    icon: 'bowl',
    shortHint: 'Oats or solid meal',
    normalTarget: 'Oats or solid morning meal',
    lowEnergyTarget: 'Simple snack + water',
  },
  {
    id: 'am_groom',
    title: 'Grooming (Check Day)',
    window: 'morning',
    cadence: ALL_DAYS,
    icon: 'sparkle',
    shortHint: "Garnier + Pond's",
    normalTarget:
      "Garnier face wash + Pond's moisturizer (Dove shampoo on hair-wash days)",
    lowEnergyTarget: 'Splash water + moisturizer',
    badges: [
      {
        label: 'HAIR WASH',
        weekdays: [2, 5, 0], // Tue, Fri, Sun
      },
    ],
  },

  // Mid-Day / College
  {
    id: 'hydration',
    title: 'Hydration Check',
    window: 'midday',
    cadence: ALL_DAYS,
    icon: 'bottle',
    shortHint: '3 refills · 2–3L',
    normalTarget: 'Refill bottle (~2–3L/day)',
    lowEnergyTarget: '1 extra refill',
    targetCount: 3,
  },
  {
    id: 'college_reset',
    title: 'Post-College Reset',
    window: 'midday',
    cadence: MON_SAT,
    icon: 'home',
    shortHint: 'Wash up + 10m reset',
    normalTarget: 'Change clothes, wash face/hands, 10m rest',
    lowEnergyTarget: 'Wash face',
  },

  // Late Afternoon
  {
    id: 'home_workout',
    title: 'Home Workout',
    window: 'afternoon',
    cadence: MON_THU,
    icon: 'dumbbell',
    shortHint: 'Full session · 40m',
    normalTarget: 'Full home session',
    lowEnergyTarget: '5m stretch / 10 pushups',
    timerMinutes: 40,
  },
  {
    id: 'post_workout_fuel',
    title: 'Post-Workout Fuel',
    window: 'afternoon',
    cadence: MON_THU,
    icon: 'peanut',
    shortHint: 'Peanuts + water',
    normalTarget: 'Peanuts / protein snack + water',
    lowEnergyTarget: 'Handful of peanuts',
  },

  // Evening
  {
    id: 'core_study',
    title: 'Core Study Block',
    window: 'evening',
    cadence: ALL_DAYS,
    icon: 'book',
    shortHint: '60–90m deep study',
    normalTarget:
      '60–90m focused timer (Real Analysis / CSA / Physics / Algebra / PHP)',
    lowEnergyTarget: '15m revision or 1 PYQ',
    timerMinutes: 60,
  },
  {
    id: 'market_check',
    title: 'Market Check',
    window: 'evening',
    cadence: WEEKDAYS_MON_FRI,
    icon: 'chart',
    shortHint: 'Daily chart · 15m',
    normalTarget: '15m daily chart review (swing setup)',
    lowEnergyTarget: 'Skip (mark Rest)',
    timerMinutes: 15,
    optional: true,
  },
  {
    id: 'bounded_gaming',
    title: 'Bounded Gaming / Chill',
    window: 'evening',
    cadence: ALL_DAYS,
    icon: 'gamepad',
    shortHint: 'Squad block · 45m',
    normalTarget: 'Planned Free Fire / squad block with stop time',
    lowEnergyTarget: '15m unwind',
    timerMinutes: 45,
  },

  // Night
  {
    id: 'pm_skincare',
    title: 'Night Skincare & Hair',
    window: 'night',
    cadence: ALL_DAYS,
    icon: 'sparkle',
    shortHint: "Wash + Pond's + Plix",
    normalTarget:
      "Garnier face wash + 2% salicylic acid serum (rotation) + Pond's + Plix spray",
    lowEnergyTarget: 'Face wash + moisturizer',
    badges: [
      {
        label: 'SERUM',
        weekdays: [1, 3, 5], // Mon, Wed, Fri
      },
    ],
  },
  {
    id: 'pillow_phone',
    title: 'Clean Pillow + Phone Away',
    window: 'night',
    cadence: ALL_DAYS,
    icon: 'shield',
    shortHint: 'Screens off · 30m',
    normalTarget: 'Clean towel on pillow, screens off 30m pre-sleep',
    lowEnergyTarget: 'Phone charging away from bed',
  },
  {
    id: 'sleep_target',
    title: 'Brush & 7–8h Sleep',
    window: 'night',
    cadence: ALL_DAYS,
    icon: 'moon',
    shortHint: 'Lights out · 11:30 PM',
    normalTarget: 'Lights out by 11:30 PM – 12:30 AM',
    lowEnergyTarget: 'In bed before 1:00 AM',
  },
];

export function cloneDefaultHabits(): Habit[] {
  return DEFAULT_HABITS.map((h) => ({
    ...h,
    cadence: [...h.cadence],
    badges: h.badges?.map((b) => ({ ...b, weekdays: [...b.weekdays] })),
  }));
}
