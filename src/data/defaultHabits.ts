import type { Habit } from '../types';

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export const WEEKDAYS_MON_FRI = [1, 2, 3, 4, 5];
export const MON_SAT = [1, 2, 3, 4, 5, 6];
export const MON_THU = [1, 4];
export const RECOVERY_DAYS = [0, 2, 3, 5, 6];

/**
 * Calm, psychology-first routine split cleanly for both:
 * - Holiday Mode (Jan 1 – Feb 4, 2027 · 35-day winter break)
 * - College Mode (auto-resumes Feb 5, 2027 or manual toggle)
 *
 * Kept intentionally lean (~11–12 daily anchors) so the brain never hits overload.
 */
export const DEFAULT_HABITS: Habit[] = [
  // ===================== MORNING =====================
  {
    id: 'wake_water',
    title: 'Wake & Water',
    window: 'morning',
    cadence: ALL_DAYS,
    icon: 'droplet',
    durationMinutes: 10,
    shortHint: 'Water + daylight + make bed',
    normalTarget: 'Drink 1 full glass of water, open window for light, straighten bed.',
    lowEnergyTarget: 'Half a glass of water & pull blanket straight.',
    steps: [
      { id: 'ww_1', label: 'Drink 1 full glass of water right away', durationMin: 2 },
      { id: 'ww_2', label: 'Open curtain/window for daylight', durationMin: 2 },
      { id: 'ww_3', label: 'Straighten bed & clear study surface', durationMin: 6 },
    ],
  },
  {
    id: 'am_groom',
    title: 'Brush, Wash & Groom',
    window: 'morning',
    cadence: ALL_DAYS,
    icon: 'sparkle',
    durationMinutes: 20,
    shortHint: "Brush · Garnier · Pond's",
    normalTarget:
      "Brush 2m, Garnier face wash + Pond's moisturizer (Dove shampoo on Tue/Fri/Sun).",
    lowEnergyTarget: "Quick brush, cool water rinse & Pond's moisturizer.",
    badges: [
      {
        label: 'HAIR WASH',
        weekdays: [2, 5, 0], // Tue, Fri, Sun
      },
    ],
    steps: [
      { id: 'ag_1', label: 'Brush teeth gently for 2 minutes & rinse', durationMin: 4 },
      { id: 'ag_2', label: 'Garnier face wash — massage 45s & cool rinse', durationMin: 4 },
      { id: 'ag_3', label: 'Dove shampoo — lather scalp & rinse well', durationMin: 8, weekdays: [2, 5, 0] },
      { id: 'ag_4', label: "Pat dry cleanly & apply Pond's moisturizer", durationMin: 4 },
    ],
  },
  {
    id: 'am_oats',
    title: 'Oats Breakfast',
    window: 'morning',
    cadence: ALL_DAYS,
    icon: 'bowl',
    durationMinutes: 30,
    shortHint: 'Solid fuel · zero scrolling',
    normalTarget: 'Cook and eat oats calmly without reels, then fill your water bottle.',
    lowEnergyTarget: 'Simple snack + full glass of water.',
    steps: [
      { id: 'ao_1', label: 'Prepare oats (milk/water + peanuts or fruit)', durationMin: 10 },
      { id: 'ao_2', label: 'Eat calmly without scrolling phone', durationMin: 15 },
      { id: 'ao_3', label: 'Rinse bowl & fill water bottle', durationMin: 5 },
    ],
  },

  // ===================== MID-DAY / DEEP FOCUS =====================
  {
    id: 'holiday_deep_study',
    title: 'Morning Deep Study',
    window: 'midday',
    cadence: ALL_DAYS,
    modes: ['holiday'],
    flexible: true,
    icon: 'book',
    durationMinutes: 90,
    timerMinutes: 60,
    scheduledTime: '10:00',
    shortHint: 'BSc 2nd Yr · 2 clean sprints',
    normalTarget:
      '90m fresh-brain study (Real Analysis / Physics / CSA / Algebra / PHP) with phone on DND.',
    lowEnergyTarget: '20m light reading or 1 previous-year question.',
    steps: [
      { id: 'hs_1', label: 'Pick 1 exact chapter & put phone on DND', durationMin: 5 },
      { id: 'hs_2', label: 'Sprint 1 (35m): Understand concept & derivations', durationMin: 35 },
      { id: 'hs_3', label: 'Break (10m): Walk around, water, zero reels', durationMin: 10 },
      { id: 'hs_4', label: 'Sprint 2 (40m): Solve numericals / PYQs / code', durationMin: 40 },
    ],
  },
  {
    id: 'hydration',
    title: 'Hydration Refills',
    window: 'midday',
    cadence: ALL_DAYS,
    icon: 'bottle',
    durationMinutes: 15,
    scheduledTime: '12:00',
    targetCount: 3,
    shortHint: '3 refills · 2–3L water',
    normalTarget: 'Finish and refill your bottle 3 times across the day.',
    lowEnergyTarget: '1 full extra refill before evening.',
    steps: [
      { id: 'hy_1', label: 'Bottle 1 finished before noon', durationMin: 5 },
      { id: 'hy_2', label: 'Bottle 2 finished with lunch', durationMin: 5 },
      { id: 'hy_3', label: 'Bottle 3 finished before evening', durationMin: 5 },
    ],
  },
  {
    id: 'midday_lunch',
    title: 'Lunch & Screen Rest',
    window: 'midday',
    cadence: ALL_DAYS,
    icon: 'utensils',
    durationMinutes: 45,
    scheduledTime: '13:15',
    shortHint: 'Eat properly + 10m walk',
    normalTarget: 'Proper lunch, hydrate, and rest your eyes away from screens.',
    lowEnergyTarget: 'Simple meal + water.',
    steps: [
      { id: 'ml_1', label: 'Eat full lunch calmly', durationMin: 30 },
      { id: 'ml_2', label: '10m light walk or stretch off screen', durationMin: 15 },
    ],
  },
  {
    id: 'college_notes',
    title: 'Classes & Key Doubts',
    window: 'midday',
    cadence: MON_SAT,
    modes: ['college'],
    icon: 'note',
    durationMinutes: 20,
    scheduledTime: '14:30',
    shortHint: 'Capture doubts & dates',
    normalTarget: 'Note 1–2 unclear class topics and add assignment deadlines to Tasks.',
    lowEnergyTarget: 'Photo of board notes / homework.',
    steps: [
      { id: 'cn_1', label: 'Jot down 1–2 confusing topics from lectures', durationMin: 10 },
      { id: 'cn_2', label: 'Add any due dates into Tasks tab', durationMin: 10 },
    ],
  },
  {
    id: 'holiday_build',
    title: 'Project / Skill Build',
    window: 'midday',
    cadence: ALL_DAYS,
    modes: ['holiday'],
    flexible: true,
    optional: true,
    icon: 'list',
    durationMinutes: 60,
    timerMinutes: 45,
    scheduledTime: '14:45',
    shortHint: 'Coding · apps · swing study',
    normalTarget: '45–60m focused skill building (code, Habit OS, PHP, or market learning).',
    lowEnergyTarget: '15m small improvement or skip cleanly.',
    steps: [
      { id: 'hb_1', label: 'Pick 1 concrete mini-deliverable for today', durationMin: 5 },
      { id: 'hb_2', label: '45m focused build without switching tabs', durationMin: 45 },
      { id: 'hb_3', label: 'Save progress & note next step', durationMin: 10 },
    ],
  },

  // ===================== LATE AFTERNOON =====================
  {
    id: 'college_reset',
    title: 'Post-College Reset',
    window: 'afternoon',
    cadence: MON_SAT,
    modes: ['college'],
    icon: 'home',
    durationMinutes: 20,
    shortHint: 'Change · wash · breathe',
    normalTarget: 'Change clothes, wash face/hands, 10m calm reset before evening.',
    lowEnergyTarget: 'Wash face & change shirt.',
    steps: [
      { id: 'cr_1', label: 'Change into comfortable home clothes', durationMin: 5 },
      { id: 'cr_2', label: 'Cool water face & hand wash', durationMin: 5 },
      { id: 'cr_3', label: '10m quiet rest off phone', durationMin: 10 },
    ],
  },
  {
    id: 'home_workout',
    title: 'Home Workout',
    window: 'afternoon',
    cadence: MON_THU,
    flexible: true,
    icon: 'dumbbell',
    durationMinutes: 40,
    timerMinutes: 40,
    shortHint: 'Mon & Thu full session',
    normalTarget: 'Full home workout session: warmup, push, legs, back/core, stretch.',
    lowEnergyTarget: '5m mobility + 10 push-ups + 15 squats.',
    steps: [
      { id: 'hw_1', label: '5m warm-up: arm circles, leg swings, jacks', durationMin: 5 },
      { id: 'hw_2', label: 'Push-ups — 3 hard sets (60–90s rest)', durationMin: 10 },
      { id: 'hw_3', label: 'Squats & lunges — 3 sets each', durationMin: 10 },
      { id: 'hw_4', label: 'Superman holds + plank — 3 sets', durationMin: 10 },
      { id: 'hw_5', label: '5m chest, shoulder & hamstring stretch', durationMin: 5 },
    ],
  },
  {
    id: 'afternoon_walk',
    title: 'Walk / Shadowboxing',
    window: 'afternoon',
    cadence: RECOVERY_DAYS,
    flexible: true,
    icon: 'walk',
    durationMinutes: 25,
    timerMinutes: 25,
    shortHint: 'Active recovery · fresh air',
    normalTarget: '20m brisk walk or light boxing rounds + 5m stretch on rest days.',
    lowEnergyTarget: '10m easy walk or indoor stretch.',
    steps: [
      { id: 'aw_1', label: '20m brisk walk or light shadowboxing', durationMin: 20 },
      { id: 'aw_2', label: '5m hips, shoulders & hamstring stretch', durationMin: 5 },
    ],
  },
  {
    id: 'post_workout_fuel',
    title: 'Peanuts & Recovery',
    window: 'afternoon',
    cadence: MON_THU,
    icon: 'peanut',
    durationMinutes: 15,
    shortHint: 'Protein snack + water',
    normalTarget: 'Handful of roasted peanuts, full glass of water, and freshen up.',
    lowEnergyTarget: 'Peanuts + water.',
    steps: [
      { id: 'pf_1', label: 'Eat roasted peanuts / protein snack', durationMin: 8 },
      { id: 'pf_2', label: 'Full glass of water & dry shirt', durationMin: 7 },
    ],
  },

  // ===================== EVENING =====================
  {
    id: 'core_study',
    title: 'Evening Study / Revision',
    window: 'evening',
    cadence: ALL_DAYS,
    flexible: true,
    icon: 'book',
    durationMinutes: 50,
    timerMinutes: 45,
    shortHint: 'Revision · PYQs · recall',
    normalTarget:
      '45–60m focused revision or problem solving (Real Analysis / CSA / Physics / Algebra / PHP).',
    lowEnergyTarget: '15m quick formula recall or 1 PYQ.',
    steps: [
      { id: 'cs_1', label: 'Review today’s weak topic (20m)', durationMin: 20 },
      { id: 'cs_2', label: 'Write & solve 2 exam-style questions (25m)', durationMin: 25 },
      { id: 'cs_3', label: 'Mark exact page to start tomorrow (5m)', durationMin: 5 },
    ],
  },
  {
    id: 'market_check',
    title: 'Daily Chart Check',
    window: 'evening',
    cadence: WEEKDAYS_MON_FRI,
    optional: true,
    icon: 'chart',
    durationMinutes: 15,
    timerMinutes: 15,
    shortHint: '1D swing setups · calm',
    normalTarget: '15m daily timeframe review for swing setups, journal levels, close app.',
    lowEnergyTarget: 'Skip cleanly (rest day).',
    steps: [
      { id: 'mc_1', label: 'Scan watchlist on Daily (1D) chart only', durationMin: 8 },
      { id: 'mc_2', label: 'Log key support/stop-loss level & close', durationMin: 7 },
    ],
  },
  {
    id: 'bounded_gaming',
    title: 'Squad Gaming / Chill',
    window: 'evening',
    cadence: ALL_DAYS,
    icon: 'gamepad',
    durationMinutes: 45,
    timerMinutes: 45,
    shortHint: 'Guilt-free · stop at timer',
    normalTarget: 'Enjoy Free Fire squad matches or unwind cleanly inside a 45m boundary.',
    lowEnergyTarget: '15m music or quiet chill.',
    steps: [
      { id: 'bg_1', label: 'Start 45m timer & enjoy guilt-free', durationMin: 43 },
      { id: 'bg_2', label: 'Close cleanly right when timer finishes', durationMin: 2 },
    ],
  },

  // ===================== NIGHT =====================
  {
    id: 'pm_skincare',
    title: 'Night Skincare & Hair',
    window: 'night',
    cadence: ALL_DAYS,
    icon: 'sparkle',
    durationMinutes: 15,
    shortHint: "Garnier · Pond's · Plix",
    normalTarget:
      "Garnier wash + 2% salicylic acid serum (Mon/Wed/Fri) + Pond's + Plix hair spray.",
    lowEnergyTarget: "Face wash + Pond's moisturizer.",
    badges: [
      {
        label: 'SERUM',
        weekdays: [1, 3, 5], // Mon, Wed, Fri
      },
    ],
    steps: [
      { id: 'ps_1', label: 'Garnier face wash — massage 45s & rinse', durationMin: 3 },
      { id: 'ps_2', label: '2% salicylic acid serum — thin layer, let dry', durationMin: 5, weekdays: [1, 3, 5] },
      { id: 'ps_3', label: "Apply Pond's moisturizer", durationMin: 3 },
      { id: 'ps_4', label: 'Apply Plix hair spray evenly', durationMin: 4 },
    ],
  },
  {
    id: 'sleep_target',
    title: 'Phone Away & Sleep',
    window: 'night',
    cadence: ALL_DAYS,
    icon: 'moon',
    durationMinutes: 25,
    shortHint: 'Clean pillow · 7–8h rest',
    normalTarget: 'Brush teeth, clean towel on pillow, phone charging away, lights out.',
    lowEnergyTarget: 'Phone off bed & lights out before 1:00 AM.',
    steps: [
      { id: 'st_1', label: 'Brush teeth & keep water bedside', durationMin: 5 },
      { id: 'st_2', label: 'Clean towel on pillow & plug phone away', durationMin: 5 },
      { id: 'st_3', label: 'Lights out for 7–8 hours recovery', durationMin: 15 },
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
