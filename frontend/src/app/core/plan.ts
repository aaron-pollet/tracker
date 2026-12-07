import { diffDays } from './dates';

/** The 29-week cut from the "Fat Loss Plan: 33% to 15% Body Fat" doc. */
export const START = '2026-12-07';

/** kcal target -> [protein, fat, carbs] in grams. Every weekly target below must have an entry. */
export const MACROS = {
  1800: [180, 65, 124],
  1850: [180, 65, 136],
  1900: [180, 65, 149],
  1950: [180, 70, 150],
  2050: [180, 70, 175],
  2100: [180, 70, 188],
  2600: [180, 80, 290],
} as const satisfies Record<number, readonly [number, number, number]>;

/** A daily kcal target the plan has macros for. */
export type Kcal = keyof typeof MACROS;

/** Daily kcal target per week of the plan. */
export const KCAL: readonly Kcal[] = [
  1950, 1950, 1950, 1950, 1850, 1850, 1850, 1850, 1800, 1800, 1800, 1800, 1800, 1800, 1800, 1800,
  1800, 1800, 1800, 1800, 1900, 1900, 1900, 1900, 2100, 2100, 2100, 2100, 2050,
];

/** Expected 7-day average weight (kg) per week of the plan. */
export const EXPECTED = [
  105.0, 104.1, 103.2, 102.4, 101.5, 100.6, 99.7, 98.8, 97.9, 96.9, 96.0, 95.1, 94.2, 93.3, 92.5,
  91.6, 90.8, 89.9, 89.1, 88.3, 87.5, 86.8, 86.1, 85.4, 84.7, 84.3, 83.8, 83.3, 82.8,
];
export const GOAL_W = 82.8;
export const START_W = 105.0;
export const MAINT_AFTER: Kcal = 2600;
export const PROTEIN_FLOOR = 145;
export const WEEKS = KCAL.length;

/** The plan's numbers for one date. */
export interface Target {
  week: number;
  kcal: Kcal;
  expected: number;
  pre?: boolean;
  done?: boolean;
}

/** Plan week of a date, from 0; negative before the start. */
export const weekIdx = (s: string) => Math.floor(diffDays(s, START) / 7);

/** The plan's targets on a date: week 1 before the start, maintenance after the end. */
export function targetFor(s: string): Target {
  const w = weekIdx(s);
  if (w < 0) return { week: 0, kcal: KCAL[0], pre: true, expected: EXPECTED[0] };
  if (w >= WEEKS) return { week: w + 1, kcal: MAINT_AFTER, done: true, expected: GOAL_W };
  return { week: w + 1, kcal: KCAL[w], expected: EXPECTED[w] };
}

/** Grams of protein, fat and carbs for a kcal target. */
export const macrosFor = (kcal: Kcal) => {
  const [protein, fat, carbs] = MACROS[kcal];
  return { protein, fat, carbs };
};

/** How a number compares with the plan, as a colour: good, warn or bad. */
export type PlanStatus = 'good' | 'warn' | 'bad';

/** Up to this far above the plan's weight (kg) still counts as on track; up to WARN_KG is a warning. */
const ON_TRACK_KG = 0.5;
const WARN_KG = 1.5;

/** A 7-day average against the plan's expected weight. */
export function weightStatus(avg: number, expected: number): PlanStatus {
  const over = avg - expected;
  if (over <= ON_TRACK_KG) return 'good';
  if (over <= WARN_KG) return 'warn';
  return 'bad';
}

/** Daily protein against the floor. */
export const proteinStatus = (grams: number): PlanStatus =>
  grams >= PROTEIN_FLOOR ? 'good' : 'warn';

/** Past this share of the day's kcal, low protein is worth a nudge (earlier it's just the morning). */
const PROTEIN_NUDGE_AFTER = 0.7;

/** Most of the day's food is in but protein is still under the floor. */
export const proteinLow = (eaten: { kcal: number; p: number }, kcalTarget: number) =>
  eaten.p < PROTEIN_FLOOR && eaten.kcal > kcalTarget * PROTEIN_NUDGE_AFTER;
