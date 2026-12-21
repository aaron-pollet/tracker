import { parseDecimal } from './numbers';
import { DEFAULT_SPLIT } from './splits';

/** Mirrors the backend's DayDto. */
export interface Food {
  name: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  /** The day's totals from Apple Health (Cronometer): read-only here, replaced by the next import. */
  imported?: true;
}

export interface SetEntry {
  kg: number | null;
  reps: number | null;
  /** A warm-up: logged, but left out of "last time" and progression. Absent on working sets. */
  warmup?: true;
  /**
   * Typed in but not ticked off yet: kept, but it doesn't count anywhere. Absent once ticked, and on every set
   * logged before sets had a tick, so those still count.
   */
  pending?: true;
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

/** Body parts you can measure, in the order the form shows them. */
export const BODY_PARTS = [
  { id: 'waist', label: 'Waist', how: 'at the navel, relaxed' },
  { id: 'chest', label: 'Chest', how: 'at the nipples' },
  { id: 'hips', label: 'Hips', how: 'widest point' },
  { id: 'arm', label: 'Arm', how: 'flexed, widest point' },
  { id: 'thigh', label: 'Thigh', how: 'widest point' },
  { id: 'neck', label: 'Neck', how: 'below the Adam’s apple' },
] as const;

export type BodyPart = (typeof BODY_PARTS)[number]['id'];

/** Body measurements in cm; a part not measured that day is absent. */
export type Measurements = Partial<Record<BodyPart, number>>;

/** Measurements (cm) outside this range are typos. Mirrors the API's limits. */
export const MEASURE_MIN = 10;
export const MEASURE_MAX = 300;

export interface Day {
  date: string;
  weight: number | null;
  /** The weight came from Apple Health; typing one in the app replaces it. */
  weightImported?: true;
  tennis: boolean;
  foods: Food[];
  workout: Workout | null;
  measurements: Measurements;
}

export type Days = Record<string, Day>;

/** A day with nothing logged. */
export const emptyDay = (date: string): Day => ({
  date,
  weight: null,
  tennis: false,
  foods: [],
  workout: null,
  measurements: {},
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

/** Untrusted input: any field may be missing or of any type. */
type Loose = Record<string, unknown>;

/** The object's fields, or none when it isn't an object. */
const loose = (v: unknown): Loose => (v && typeof v === 'object' ? (v as Loose) : {});

/** Text that is an id, or null. */
const toId = (v: unknown) => (typeof v === 'string' && ID.test(v) ? v : null);

/** A food from outside data, with a name and numbers (missing ones are 0). */
export function normalizeFood(raw: unknown): Food {
  const f = loose(raw);
  const name = typeof f['name'] === 'string' ? f['name'].trim().slice(0, FOOD_NAME_MAX) : '';
  const food: Food = {
    name: name || UNNAMED_FOOD,
    kcal: toNumber(f['kcal']) ?? 0,
    p: toNumber(f['p']) ?? 0,
    c: toNumber(f['c']) ?? 0,
    f: toNumber(f['f']) ?? 0,
  };
  if (f['imported'] === true) food.imported = true;
  return food;
}

/** Food logged in this app, not imported from Apple Health. */
export const ownFoods = (foods: Food[]) => foods.filter((f) => !f.imported);

/** Sets the day's weight as typed in the app (null clears it). */
export function setWeight(d: Day, weight: number | null) {
  d.weight = weight;
  delete d.weightImported;
}

function toSet(raw: unknown): SetEntry {
  const s = loose(raw);
  const set: SetEntry = { kg: toNumber(s['kg']), reps: toNumber(s['reps']) };
  if (s['warmup'] === true) set.warmup = true;
  if (s['pending'] === true) set.pending = true;
  return set;
}

/** A workout with a valid type, or null; a finish before the start is dropped. */
function toWorkout(raw: unknown): Workout | null {
  const w = loose(raw);
  const type = toId(w['type']);
  if (!type) return null;
  const sets: Record<string, SetEntry[]> = {};
  for (const [id, list] of Object.entries(loose(w['sets']))) {
    if (Array.isArray(list)) sets[id] = list.map(toSet);
  }
  const startedAt = toTime(w['startedAt']);
  const finishedAt = startedAt && toTime(w['finishedAt']);
  return {
    // Days logged before splits existed carry only "A"/"B": those belong to the full-body split.
    split: toId(w['split']) ?? DEFAULT_SPLIT,
    type,
    sets,
    startedAt,
    finishedAt: finishedAt && finishedAt >= startedAt ? finishedAt : null,
  };
}

/** A measurement rounded to 0.1 cm, or null when it's out of range. */
export const toCm = (cm: number | null): number | null =>
  cm != null && cm >= MEASURE_MIN && cm <= MEASURE_MAX ? Math.round(cm * 10) / 10 : null;

/** Known body parts with plausible sizes; anything else is dropped. */
function toMeasurements(raw: unknown): Measurements {
  const m = loose(raw);
  const out: Measurements = {};
  for (const { id } of BODY_PARTS) {
    const cm = toCm(toNumber(m[id]));
    if (cm !== null) out[id] = cm;
  }
  return out;
}

/** Coerces anything day-shaped (server response, localStorage, imported file) into a valid Day. */
export function normalizeDay(raw: unknown, date?: string): Day | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = loose(raw);
  const d = String(r['date'] ?? date ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  const day: Day = {
    date: d,
    weight: toWeight(toNumber(r['weight'])),
    tennis: !!r['tennis'],
    foods: Array.isArray(r['foods']) ? r['foods'].map(normalizeFood) : [],
    workout: toWorkout(r['workout']),
    measurements: toMeasurements(r['measurements']),
  };
  if (r['weightImported'] === true && day.weight !== null) day.weightImported = true;
  return day;
}

/** Whether anything was logged on the day. */
export const hasData = (d: Day | undefined) =>
  !!d &&
  (d.weight != null ||
    d.foods.length > 0 ||
    d.workout != null ||
    d.tennis ||
    Object.keys(d.measurements).length > 0);
