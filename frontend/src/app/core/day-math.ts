import { addDays, fmtShort } from './dates';
import { Day, Days, Food, SetEntry } from './day.model';
import { ExerciseOption, Split, WorkoutDef } from './splits';

export interface Totals {
  kcal: number;
  p: number;
  c: number;
  f: number;
}

/** Total energy and macros of a list of foods. */
export const totals = (foods: Food[]): Totals =>
  foods.reduce((t, f) => ({ kcal: t.kcal + f.kcal, p: t.p + f.p, c: t.c + f.c, f: t.f + f.f }), {
    kcal: 0,
    p: 0,
    c: 0,
    f: 0,
  });

/** The average, or null for an empty list. */
export const mean = (xs: number[]): number | null =>
  xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;

/** Weigh-ins are averaged over this many days: daily weight swings with water and food. */
export const AVG_DAYS = 7;

/** Average of the weigh-ins in the AVG_DAYS days ending on `s`. */
export function avgWeight(days: Days, s: string): number | null {
  const ws: number[] = [];
  for (let i = 0; i < AVG_DAYS; i++) {
    const w = days[addDays(s, -i)]?.weight;
    if (w != null) ws.push(w);
  }
  return mean(ws);
}

/** The most recent weigh-in. */
export function latestWeight(days: Days): { date: string; w: number } | null {
  const ks = Object.keys(days)
    .filter((k) => days[k].weight != null)
    .sort();
  const k = ks.at(-1);
  return k ? { date: k, w: days[k].weight! } : null;
}

/**
 * Next workout in the split's rotation, after the last completed workout of that split before `s`
 * (A → B → A, or Upper → Upper/Lower → Arms/Upper → Lower → Upper).
 */
export function suggestWorkout(days: Days, s: string, split: Split): WorkoutDef {
  const k = Object.keys(days)
    .filter((k) => k < s && days[k].workout?.split === split.id && workoutDone(days[k]))
    .sort()
    .at(-1);
  const i = k ? split.workouts.findIndex((w) => w.id === days[k].workout!.type) : -1;
  return split.workouts[(i + 1) % split.workouts.length];
}

/** Whether a set has anything typed in. */
export const filled = (x: SetEntry | undefined) => !!x && (x.kg != null || x.reps != null);

/** There's no fixed schedule: a day is a workout day once at least one set is logged. */
export const workoutDone = (d: Day | undefined) =>
  !!d?.workout && Object.values(d.workout.sets).some((sets) => sets.some(filled));

/**
 * Dates with a workout, newest first. Cached per `days` object: the store replaces the object on every
 * change, so the cache can't go stale, and lookups for many exercises share one sort.
 */
const workoutDatesCache = new WeakMap<Days, string[]>();
function workoutDates(days: Days): string[] {
  let ks = workoutDatesCache.get(days);
  if (!ks) {
    ks = Object.keys(days)
      .filter((k) => days[k].workout)
      .sort()
      .reverse();
    workoutDatesCache.set(days, ks);
  }
  return ks;
}

/** The most recent earlier day with any sets logged for this exercise, whatever workout or split it was in. */
export function lastSets(days: Days, s: string, exId: string) {
  for (const k of workoutDates(days)) {
    if (k >= s) continue;
    const sets = days[k].workout!.sets[exId];
    if (sets?.some(filled)) return { date: k, sets };
  }
  return null;
}

/**
 * Which exercise of a slot to show, out of its choices (the program's options and any swaps): the one with
 * sets logged on `s`, else the one used most recently before `s` (so a swap sticks), else the first.
 */
export function defaultOption(days: Days, s: string, options: ExerciseOption[]): string {
  const today = days[s]?.workout?.sets ?? {};
  const logged = options.find((o) => today[o.id]?.some(filled));
  if (logged) return logged.id;
  let best: { id: string; date: string } | null = null;
  for (const o of options) {
    const last = lastSets(days, s, o.id);
    if (last && (!best || last.date > best.date)) best = { id: o.id, date: last.date };
  }
  return best?.id ?? options[0].id;
}

/** How many foods the "tap to add again" list offers. */
export const RECENT_FOODS = 10;

/** Up to RECENT_FOODS distinct foods, most recently logged first. */
export function recentFoods(days: Days): Food[] {
  const out: Food[] = [];
  const seen = new Set<string>();
  for (const k of Object.keys(days).sort().reverse()) {
    for (const f of days[k].foods.slice().reverse()) {
      const key = f.name.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(f);
      if (out.length === RECENT_FOODS) return out;
    }
  }
  return out;
}

/** The filled sets in short form: "50kg×7, BW×10" (BW: body weight, no kg entered). */
export const setsText = (sets: SetEntry[]) =>
  sets
    .filter(filled)
    .map((x) => `${x.kg != null ? x.kg + 'kg' : 'BW'}×${x.reps ?? '–'}`)
    .join(', ');

/** "Last (1 Dec): 50kg×7, BW×10", or a first-time hint. */
export function lastSetsLabel(last: { date: string; sets: SetEntry[] } | null): string {
  if (!last) return 'First time: start light, 3–4 reps in reserve.';
  return `Last (${fmtShort(last.date)}): ${setsText(last.sets)}`;
}

/** Rounded, with thousands separators: "1,950". */
export const r0 = (n: number) => Math.round(n).toLocaleString('en-GB');

/** Elapsed time as m:ss, or h:mm:ss from an hour. */
export function clock(ms: number): string {
  const t = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** A length of time in words: "45 min", "1 h 05 min". */
export function duration(ms: number): string {
  const min = Math.max(0, Math.round(ms / 60000));
  return min < 60
    ? `${min} min`
    : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
}

/** "17:02" in local time. */
export const timeOfDay = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
