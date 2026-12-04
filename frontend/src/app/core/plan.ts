import { diffDays } from './dates';

/** The 29-week cut from the "Fat Loss Plan: 33% to 15% Body Fat" doc. */
export const START = '2026-12-07';
export const KCAL = [
  1950, 1950, 1950, 1950, 1850, 1850, 1850, 1850, 1800, 1800, 1800, 1800, 1800, 1800, 1800, 1800, 1800, 1800, 1800, 1800,
  1900, 1900, 1900, 1900, 2100, 2100, 2100, 2100, 2050,
];
export const EXPECTED = [
  105.0, 104.1, 103.2, 102.4, 101.5, 100.6, 99.7, 98.8, 97.9, 96.9, 96.0, 95.1, 94.2, 93.3, 92.5, 91.6, 90.8, 89.9, 89.1,
  88.3, 87.5, 86.8, 86.1, 85.4, 84.7, 84.3, 83.8, 83.3, 82.8,
];
export const GOAL_W = 82.8;
export const START_W = 105.0;
export const MAINT_AFTER = 2600;
export const PROTEIN_FLOOR = 145;
export const WEEKS = KCAL.length;

/** kcal target -> [protein, fat, carbs] in grams. */
export const MACROS: Record<number, [number, number, number]> = {
  1950: [180, 70, 150],
  1850: [180, 65, 136],
  1800: [180, 65, 124],
  1900: [180, 65, 149],
  2100: [180, 70, 188],
  2050: [180, 70, 175],
  2600: [180, 80, 290],
};

export type WorkoutType = 'A' | 'B';
export interface Exercise {
  id: string;
  name: string;
  sets: number;
  reps: string;
}

const ex = (id: string, name: string, sets: number, reps: string): Exercise => ({ id, name, sets, reps });

export const WORKOUTS: Record<WorkoutType, Exercise[]> = {
  A: [
    ex('squat', 'Barbell back squat', 3, '6–8'),
    ex('dbbench', 'Flat dumbbell bench press', 3, '8–10'),
    ex('pulldown', 'Lat pulldown', 3, '8–12'),
    ex('rdl', 'Romanian deadlift', 3, '8–10'),
    ex('ohp', 'Seated DB shoulder press', 2, '10–12'),
    ex('curl', 'Biceps curl', 2, '10–15'),
    ex('plank', 'Plank (reps = seconds)', 3, '30–60 s'),
  ],
  B: [
    ex('legpress', 'Leg press', 3, '8–12'),
    ex('incline', 'Incline dumbbell press', 3, '8–10'),
    ex('row', 'Seated cable row', 3, '8–12'),
    ex('legcurl', 'Leg curl', 3, '10–12'),
    ex('pullup', 'Assisted pull-up', 3, '6–10'),
    ex('lateral', 'Cable lateral raise', 2, '12–15'),
    ex('pushdown', 'Triceps rope pushdown', 2, '10–15'),
    ex('carry', "Farmer's carry (reps = metres)", 3, '30–40 m'),
  ],
};

export type DayPlan = 'rest' | 'tennis' | 'lift';
/** Indexed by Date.getDay(): Sunday..Saturday. */
export const DOW_PLAN: DayPlan[] = ['rest', 'tennis', 'lift', 'rest', 'lift', 'rest', 'lift'];

export interface Target {
  week: number;
  kcal: number;
  expected: number;
  pre?: boolean;
  done?: boolean;
}

export const weekIdx = (s: string) => Math.floor(diffDays(s, START) / 7);

export function targetFor(s: string): Target {
  const w = weekIdx(s);
  if (w < 0) return { week: 0, kcal: KCAL[0], pre: true, expected: EXPECTED[0] };
  if (w >= WEEKS) return { week: w + 1, kcal: MAINT_AFTER, done: true, expected: GOAL_W };
  return { week: w + 1, kcal: KCAL[w], expected: EXPECTED[w] };
}
