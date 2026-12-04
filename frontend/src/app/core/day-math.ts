import { addDays } from './dates';
import { Days, Food, SetEntry } from './day.model';
import { WorkoutType } from './plan';

export interface Totals {
  kcal: number;
  p: number;
  c: number;
  f: number;
}

export const totals = (foods: Food[]): Totals =>
  foods.reduce((t, f) => ({ kcal: t.kcal + f.kcal, p: t.p + f.p, c: t.c + f.c, f: t.f + f.f }), {
    kcal: 0,
    p: 0,
    c: 0,
    f: 0,
  });

/** Average of the weigh-ins in the 7 days ending on `s`. */
export function avgWeight(days: Days, s: string): number | null {
  const ws: number[] = [];
  for (let i = 0; i < 7; i++) {
    const w = days[addDays(s, -i)]?.weight;
    if (w) ws.push(w);
  }
  return ws.length ? ws.reduce((a, b) => a + b, 0) / ws.length : null;
}

export function latestWeight(days: Days): { date: string; w: number } | null {
  const ks = Object.keys(days)
    .filter((k) => days[k].weight)
    .sort();
  const k = ks.at(-1);
  return k ? { date: k, w: days[k].weight! } : null;
}

/** Alternate A/B based on the last workout logged before `s`. */
export function suggestType(days: Days, s: string): WorkoutType {
  const ks = Object.keys(days)
    .filter((k) => k < s && days[k].workout)
    .sort();
  const k = ks.at(-1);
  return k && days[k].workout!.type === 'A' ? 'B' : 'A';
}

export const filled = (x: SetEntry | undefined) => !!x && (x.kg != null || x.reps != null);

/** The most recent earlier session of this workout that has any sets logged for the exercise. */
export function lastSets(days: Days, s: string, type: WorkoutType, exId: string) {
  const ks = Object.keys(days)
    .filter((k) => k < s && days[k].workout?.type === type)
    .sort()
    .reverse();
  for (const k of ks) {
    const sets = days[k].workout!.sets[exId];
    if (sets?.some(filled)) return { date: k, sets };
  }
  return null;
}

/** Up to 10 distinct foods, most recently logged first. */
export function recentFoods(days: Days): Food[] {
  const out: Food[] = [];
  const seen = new Set<string>();
  for (const k of Object.keys(days).sort().reverse()) {
    for (const f of days[k].foods.slice().reverse()) {
      const key = f.name.trim().toLowerCase();
      if (key && !seen.has(key) && out.length < 10) {
        seen.add(key);
        out.push(f);
      }
    }
  }
  return out;
}

export const r0 = (n: number) => Math.round(n).toLocaleString('en-GB');
