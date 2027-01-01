import type { Habit } from '../types';

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export const WEEKDAYS_MON_FRI = [1, 2, 3, 4, 5];
export const MON_SAT = [1, 2, 3, 4, 5, 6];
export const MON_THU = [1, 4];
export const RECOVERY_DAYS = [0, 2, 3, 5, 6];

/**
 * Grounded Indian Dinacharya + Modern Lifestyle routine for an 18–19yo student:
 * - Holiday Mode (Jan 1 – Feb 4, 2027 · 35-day break)
 * - College Mode (auto-resumes Feb 5, 2027 or manual toggle)
 *
 * Focuses on real life fundamentals: morning sunlight walk, pranayama/stillness,
 * hygiene & skincare rotations, real home food, movement, calm study, family
 * dinner without screens, bounded unwind, and restorative sleep.
 */
export const DEFAULT_HABITS: Habit[] = [
  // ===================== MORNING RITUAL =====================
  {
    id: 'wake_water',
    title: 'Wake, Gratitude & Warm Water',
    window: 'morning',
    cadence: ALL_DAYS,
    icon: 'droplet',
    durationMinutes: 10,
    shortHint: 'No phone · warm water · make bed',
    normalTarget:
      'Skip phone for 20m, take 10s of quiet gratitude, drink 1 glass warm/room-temp water (Ushapana), and straighten bed.',
    lowEnergyTarget: 'Half a glass of water & straighten blanket.',
    steps: [
      { id: 'ww_1', label: '10s quiet gratitude before picking up phone', durationMin: 1 },
      { id: 'ww_2', label: 'Drink 1 full glass of warm/room-temp water', durationMin: 3 },
      { id: 'ww_3', label: 'Open window for fresh air & make bed cleanly', durationMin: 6 },
    ],
  },
  {
    id: 'am_sunlight_walk',
    title: 'Sunlight Walk & Pranayama',
    window: 'morning',
    cadence: ALL_DAYS,
    icon: 'sun',
    durationMinutes: 25,
    timerMinutes: 20,
    shortHint: 'Morning sun · walk · Anulom Vilom',
    normalTarget:
      '10–15m outdoor morning walk in direct sunlight, 3–5 rounds Surya Namaskar or mobility, and 5m Anulom Vilom + stillness.',
    lowEnergyTarget: '5m standing in morning sunlight + 10 slow deep breaths.',
    steps: [
      { id: 'as_1', label: '12m brisk outdoor walk in morning sunlight (no reels)', durationMin: 12 },
      { id: 'as_2', label: '3–5 slow rounds of Surya Namaskar / spine stretch', durationMin: 6 },
      { id: 'as_3', label: '5m Anulom Vilom (alternate nostril breathing)', durationMin: 5 },
      { id: 'as_4', label: '2m quiet eyes-closed stillness or prayer', durationMin: 2 },
    ],
  },
  {
    id: 'am_groom',
    title: 'Brush, Tongue Clean & Groom',
    window: 'morning',
    cadence: ALL_DAYS,
    icon: 'sparkle',
    durationMinutes: 20,
    shortHint: "Tongue · Garnier · Pond's",
    normalTarget:
      "Brush 2m + scrape tongue, Garnier face wash + Pond's moisturizer (Dove shampoo on Tue/Fri/Sun).",
    lowEnergyTarget: "Brush, cool water splash & Pond's moisturizer.",
    badges: [
      {
        label: 'HAIR WASH',
        weekdays: [2, 5, 0], // Tue, Fri, Sun
      },
    ],
    steps: [
      { id: 'ag_1', label: 'Brush gently 2m & clean tongue (Jihwa Nirlekhana)', durationMin: 4 },
      { id: 'ag_2', label: 'Garnier face wash — massage 45s & cool rinse', durationMin: 4 },
      { id: 'ag_3', label: 'Dove shampoo — gently wash scalp & rinse well', durationMin: 8, weekdays: [2, 5, 0] },
      { id: 'ag_4', label: "Pat dry with clean towel & apply Pond's moisturizer", durationMin: 4 },
    ],
  },
  {
    id: 'am_oats',
    title: 'Oats Breakfast (No Phone)',
    window: 'morning',
    cadence: ALL_DAYS,
    icon: 'bowl',
    durationMinutes: 25,
    shortHint: 'Warm meal · zero scrolling',
    normalTarget: 'Cook and eat warm oats calmly without screens, then fill your water bottle.',
    lowEnergyTarget: 'Simple fruit/peanuts + glass of water.',
    steps: [
      { id: 'ao_1', label: 'Make warm oats (milk/water + peanuts or fruit)', durationMin: 10 },
      { id: 'ao_2', label: 'Eat slowly without phone or YouTube', durationMin: 12 },
      { id: 'ao_3', label: 'Rinse bowl & fill water bottle for the day', durationMin: 3 },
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
    durationMinutes: 75,
    timerMinutes: 60,
    scheduledTime: '10:00',
    shortHint: 'Fresh mind · BSc 2nd Yr sprints',
    normalTarget:
      '75m deep study (Real Analysis / Physics / CSA / Algebra / PHP) in two clean focus sprints.',
    lowEnergyTarget: '20m light reading or 1 previous-year question.',
    steps: [
      { id: 'hs_1', label: 'Clear desk, pick 1 exact topic & turn on DND', durationMin: 5 },
      { id: 'hs_2', label: 'Sprint 1 (30m): Understand concepts & notes', durationMin: 30 },
      { id: 'hs_3', label: 'Break (10m): Walk around, sip water, zero phone', durationMin: 10 },
      { id: 'hs_4', label: 'Sprint 2 (30m): Solve PYQs / problems / code', durationMin: 30 },
    ],
  },
  {
    id: 'hydration',
    title: 'Hydration Bottle Refills',
    window: 'midday',
    cadence: ALL_DAYS,
    icon: 'bottle',
    durationMinutes: 15,
    scheduledTime: '12:00',
    targetCount: 3,
    shortHint: '3 refills · 2.5–3L water',
    normalTarget: 'Finish and refill your bottle 3 times across morning, lunch & afternoon.',
    lowEnergyTarget: '1 full extra refill before evening.',
    steps: [
      { id: 'hy_1', label: 'Bottle 1 finished before noon', durationMin: 5 },
      { id: 'hy_2', label: 'Bottle 2 finished with lunch', durationMin: 5 },
      { id: 'hy_3', label: 'Bottle 3 finished before evening', durationMin: 5 },
    ],
  },
  {
    id: 'midday_lunch',
    title: 'Home Lunch & Eye Rest',
    window: 'midday',
    cadence: ALL_DAYS,
    icon: 'utensils',
    durationMinutes: 40,
    scheduledTime: '13:15',
    shortHint: 'Balanced food · 10m walk',
    normalTarget: 'Eat proper home-cooked lunch calmly, hydrate, and give eyes a 10m break off screens.',
    lowEnergyTarget: 'Simple meal + glass of water.',
    steps: [
      { id: 'ml_1', label: 'Wash hands & eat home lunch slowly (no phone)', durationMin: 25 },
      { id: 'ml_2', label: '10–15m easy walk or rest eyes looking outdoors', durationMin: 15 },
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
    normalTarget: 'Write down 1–2 unclear class topics and add assignment deadlines into Tasks.',
    lowEnergyTarget: 'Photo of board notes / homework.',
    steps: [
      { id: 'cn_1', label: 'Jot down 1–2 confusing topics from lectures', durationMin: 10 },
      { id: 'cn_2', label: 'Add due dates & files into Tasks tab', durationMin: 10 },
    ],
  },
  {
    id: 'holiday_build',
    title: 'Skill / Project Hour',
    window: 'midday',
    cadence: ALL_DAYS,
    modes: ['holiday'],
    flexible: true,
    optional: true,
    icon: 'list',
    durationMinutes: 45,
    timerMinutes: 45,
    scheduledTime: '14:45',
    shortHint: 'Coding · reading · real craft',
    normalTarget: '45m building real skills — coding, apps, reading a book, or swing study.',
    lowEnergyTarget: '15m reading or small cleanup (or skip cleanly).',
    steps: [
      { id: 'hb_1', label: 'Pick 1 concrete mini-goal for this session', durationMin: 5 },
      { id: 'hb_2', label: '35m uninterrupted build or reading', durationMin: 35 },
      { id: 'hb_3', label: 'Save work & note where to resume next', durationMin: 5 },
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
    normalTarget: 'Change into home clothes, wash face & hands with cool water, take 10m calm reset.',
    lowEnergyTarget: 'Wash face & change shirt.',
    steps: [
      { id: 'cr_1', label: 'Change into comfortable home clothes', durationMin: 5 },
      { id: 'cr_2', label: 'Cool water face & hand wash', durationMin: 5 },
      { id: 'cr_3', label: '10m quiet sit off phone to decompress', durationMin: 10 },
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
    shortHint: 'Mon & Thu strength session',
    normalTarget: 'Full home workout session: warmup, push, legs, back/core, cool-down stretch.',
    lowEnergyTarget: '5m mobility + 10 push-ups + 15 squats.',
    steps: [
      { id: 'hw_1', label: '5m warm-up: arm circles, leg swings, jumping jacks', durationMin: 5 },
      { id: 'hw_2', label: 'Push-ups — 3 hard sets (60–90s rest)', durationMin: 10 },
      { id: 'hw_3', label: 'Squats & lunges — 3 sets each', durationMin: 10 },
      { id: 'hw_4', label: 'Superman holds + plank — 3 sets', durationMin: 10 },
      { id: 'hw_5', label: '5m chest, shoulder & hamstring stretch', durationMin: 5 },
    ],
  },
  {
    id: 'afternoon_walk',
    title: 'Evening Walk / Shadowboxing',
    window: 'afternoon',
    cadence: RECOVERY_DAYS,
    flexible: true,
    icon: 'walk',
    durationMinutes: 25,
    timerMinutes: 25,
    shortHint: 'Active rest · clear head',
    normalTarget: '20m brisk outdoor walk or light boxing rounds + 5m stretch on rest days.',
    lowEnergyTarget: '10m easy walk or indoor stretch.',
    steps: [
      { id: 'aw_1', label: '20m brisk outdoor walk or light shadowboxing', durationMin: 20 },
      { id: 'aw_2', label: '5m hip, shoulder & hamstring stretch', durationMin: 5 },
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
      { id: 'pf_1', label: 'Eat handful of roasted peanuts / snack', durationMin: 8 },
      { id: 'pf_2', label: 'Drink 1 full glass of water & dry shirt', durationMin: 7 },
    ],
  },

  // ===================== EVENING =====================
  {
    id: 'core_study',
    title: 'Evening Study & Recall',
    window: 'evening',
    cadence: ALL_DAYS,
    flexible: true,
    icon: 'book',
    durationMinutes: 45,
    timerMinutes: 45,
    shortHint: 'Revision · PYQs · clarity',
    normalTarget:
      '45m focused revision or problem solving (Real Analysis / CSA / Physics / Algebra / PHP).',
    lowEnergyTarget: '15m quick formula recall or 1 PYQ.',
    steps: [
      { id: 'cs_1', label: 'Review 1 weak topic or formula sheet (20m)', durationMin: 20 },
      { id: 'cs_2', label: 'Solve 2 exam-style questions on paper (20m)', durationMin: 20 },
      { id: 'cs_3', label: 'Mark exact page to start tomorrow (5m)', durationMin: 5 },
    ],
  },
  {
    id: 'market_check',
    title: 'Daily Chart Review',
    window: 'evening',
    cadence: WEEKDAYS_MON_FRI,
    optional: true,
    icon: 'chart',
    durationMinutes: 15,
    timerMinutes: 15,
    shortHint: '1D swing setups · calm',
    normalTarget: '15m daily timeframe review for swing setups, journal levels, close app.',
    lowEnergyTarget: 'Skip cleanly (market rest).',
    steps: [
      { id: 'mc_1', label: 'Scan watchlist on Daily (1D) chart only', durationMin: 8 },
      { id: 'mc_2', label: 'Log support/stop-loss note & close app', durationMin: 7 },
    ],
  },
  {
    id: 'family_dinner',
    title: 'Family Dinner & Stroll',
    window: 'evening',
    cadence: ALL_DAYS,
    icon: 'utensils',
    durationMinutes: 35,
    shortHint: 'Phone away · real presence',
    normalTarget:
      'Eat dinner calmly with family without screens, talk genuinely, then walk 5–10m for digestion.',
    lowEnergyTarget: 'Eat dinner off phone & drink warm water.',
    steps: [
      { id: 'fd_1', label: 'Keep phone in another room during dinner', durationMin: 2 },
      { id: 'fd_2', label: 'Eat home dinner calmly & talk with family', durationMin: 23 },
      { id: 'fd_3', label: '5–10m light post-meal walk or Vajrasana', durationMin: 10 },
    ],
  },
  {
    id: 'bounded_gaming',
    title: 'Bounded Gaming / Unwind',
    window: 'evening',
    cadence: ALL_DAYS,
    icon: 'gamepad',
    durationMinutes: 45,
    timerMinutes: 45,
    shortHint: 'Guilt-free · stop at timer',
    normalTarget: 'Enjoy Free Fire squad matches or music cleanly inside a 45m stop boundary.',
    lowEnergyTarget: '15m music or quiet chill.',
    steps: [
      { id: 'bg_1', label: 'Start 45m timer & enjoy guilt-free', durationMin: 43 },
      { id: 'bg_2', label: 'Close cleanly right when timer ends', durationMin: 2 },
    ],
  },

  // ===================== NIGHT WIND-DOWN =====================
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
      { id: 'ps_1', label: 'Garnier face wash — massage 45s & cool rinse', durationMin: 3 },
      { id: 'ps_2', label: '2% salicylic acid serum — thin layer, let dry', durationMin: 5, weekdays: [1, 3, 5] },
      { id: 'ps_3', label: "Apply thin layer of Pond's moisturizer", durationMin: 3 },
      { id: 'ps_4', label: 'Apply Plix hair spray evenly on scalp', durationMin: 4 },
    ],
  },
  {
    id: 'sleep_target',
    title: 'Reflect, Phone Away & Sleep',
    window: 'night',
    cadence: ALL_DAYS,
    icon: 'moon',
    durationMinutes: 25,
    shortHint: '1 win · clean pillow · 7–8h rest',
    normalTarget:
      'Brush teeth, note 1 good thing from today, clean towel on pillow, phone charging away, lights out.',
    lowEnergyTarget: 'Phone off bed & lights out before 1:00 AM.',
    steps: [
      { id: 'st_1', label: 'Brush teeth & keep water glass bedside', durationMin: 4 },
      { id: 'st_2', label: 'Quietly note 1 win & 1 thing you’re grateful for', durationMin: 3 },
      { id: 'st_3', label: 'Clean towel on pillow & plug phone away from bed', durationMin: 3 },
      { id: 'st_4', label: 'Lights out — deep 7–8h recovery sleep', durationMin: 15 },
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
