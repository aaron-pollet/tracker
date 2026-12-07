import { parseDecimal } from './numbers';
import { DEFAULT_SPLIT } from './splits';

/** Mirrors the backend's DayDto. */
export interface Food {
  name: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
}

export interface SetEntry {
  kg: number | null;
  reps: number | null;
}

export interface Workout {
  /** Split id from splits.ts. */
  split: string;
  /** Workout id within the split. */
  type: string;
  sets: Record<string, SetEntry[]>;
  /** Workout timer (ISO times); null until started / finished. */
  startedAt?: string | null;
  finishedAt?: string | null;
}

export interface Day {
  date: string;
  weight: number | null;
  tennis: boolean;
  foods: Food[];
  workout: Workout | null;
}

export type Days = Record<string, Day>;

/** A day with nothing logged. */
export const emptyDay = (date: string): Day => ({
  date,
  weight: null,
  tennis: false,
  foods: [],
  workout: null,
});

/** Name used for a food logged without one. */
export const UNNAMED_FOOD = 'Food';
/** Longest food name (the API's limit). */
export const FOOD_NAME_MAX = 80;

/** Set rows per exercise per day, and the most sets an added exercise can have (the API allows 20). */
export const MAX_SETS = 20;

/** Body weights outside this range (kg) are typos, not weigh-ins. */
export const WEIGHT_MIN = 30;
export const WEIGHT_MAX = 300;

/** A weigh-in rounded to 0.1 kg, or null when it's out of range. */
export const toWeight = (kg: number | null): number | null =>
  kg != null && kg > WEIGHT_MIN && kg < WEIGHT_MAX ? Math.round(kg * 10) / 10 : null;

const ID = /^[A-Za-z0-9-]{1,40}$/;

/** A number from a number or numeric text ("104,6"); null for anything else ("abc", "12kg", NaN). */
function toNumber(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') return parseDecimal(v);
  return null;
}

/** ISO time, or null when it isn't one. */
const toTime = (v: unknown) =>
  typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null;

/** Coerces anything day-shaped (server response, localStorage, imported file) into a valid Day. */
export function normalizeDay(raw: unknown, date?: string): Day | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, any>;
  const d = String(r['date'] ?? date ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  const foods: Food[] = Array.isArray(r['foods'])
    ? r['foods'].map((f: any) => ({
        name:
          String(f?.name ?? '')
            .trim()
            .slice(0, FOOD_NAME_MAX) || UNNAMED_FOOD,
        kcal: toNumber(f?.kcal) ?? 0,
        p: toNumber(f?.p) ?? 0,
        c: toNumber(f?.c) ?? 0,
        f: toNumber(f?.f) ?? 0,
      }))
    : [];
  let workout: Workout | null = null;
  const w = r['workout'];
  if (w && ID.test(String(w.type ?? ''))) {
    const sets: Record<string, SetEntry[]> = {};
    for (const [id, list] of Object.entries(w.sets ?? {})) {
      if (Array.isArray(list))
        sets[id] = list.map((s: any) => ({ kg: toNumber(s?.kg), reps: toNumber(s?.reps) }));
    }
    // Days logged before splits existed carry only "A"/"B": those belong to the full-body split.
    const split = ID.test(String(w.split ?? '')) ? String(w.split) : DEFAULT_SPLIT;
    const startedAt = toTime(w.startedAt);
    const finishedAt = startedAt && toTime(w.finishedAt);
    workout = {
      split,
      type: String(w.type),
      sets,
      startedAt,
      finishedAt: finishedAt && finishedAt >= startedAt ? finishedAt : null,
    };
  }
  return {
    date: d,
    weight: toWeight(toNumber(r['weight'])),
    tennis: !!r['tennis'],
    foods,
    workout,
  };
}

/** Whether anything was logged on the day. */
export const hasData = (d: Day | undefined) =>
  !!d && (d.weight != null || d.foods.length > 0 || d.workout != null || d.tennis);
