import { foldText } from './exercises';
import { Split, WorkoutDef } from './splits';

/**
 * Workouts you build yourself, from an empty workout. They act as one extra split, "custom": a day that logs
 * one stores split "custom" and the workout's id, and its exercises are extras keyed "custom/<id>", so sets,
 * notes, "Last time" and progression work as in any program. Deleting one only archives it, so old days
 * keep its name.
 */

export const CUSTOM_SPLIT = 'custom';

/** A workout you built. */
export interface CustomWorkout {
  id: string;
  name: string;
  archived?: true;
}

/** Most workouts you can keep (archived ones included), and the longest name (the API's limits). */
export const CUSTOM_MAX = 100;
export const CUSTOM_NAME_MAX = 40;
const ID = /^[A-Za-z0-9-]{1,40}$/;
/** Ids are "w-" plus at most this much of the name, leaving room for a "-2" suffix. */
const ID_SLUG_MAX = 32;

/** Keeps only well-formed workouts: valid ids, a name, no duplicates. */
export function cleanCustomWorkouts(raw: unknown): CustomWorkout[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: CustomWorkout[] = [];
  for (const x of raw) {
    const w = x && typeof x === 'object' ? (x as Record<string, unknown>) : {};
    const id = typeof w['id'] === 'string' ? w['id'] : '';
    const name = typeof w['name'] === 'string' ? w['name'].trim().slice(0, CUSTOM_NAME_MAX) : '';
    if (!ID.test(id) || !name || seen.has(id)) continue;
    seen.add(id);
    out.push(w['archived'] === true ? { id, name, archived: true } : { id, name });
  }
  return out.slice(0, CUSTOM_MAX);
}

/** A new id from the name ("Push day" → "w-push-day"), with a number added when it's taken. */
export function customWorkoutId(name: string, taken: ReadonlySet<string>): string {
  const slug = foldText(name).trim().replace(/\s+/g, '-').slice(0, ID_SLUG_MAX).replace(/-+$/, '');
  const base = `w-${slug || 'workout'}`;
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  return id;
}

/** The workouts you can pick: not archived. */
export const activeCustomWorkouts = (list: CustomWorkout[]) => list.filter((w) => !w.archived);

/**
 * Your workouts as a split, so the Train tab can treat them like a program. `keep` is a workout id that must be
 * in it even when archived or unknown (the one a day logged).
 */
export function customSplit(list: CustomWorkout[], keep?: string): Split {
  const workouts: WorkoutDef[] = list
    .filter((w) => !w.archived || w.id === keep)
    .map((w) => ({ id: w.id, name: w.name, blocks: [] }));
  if (keep && !workouts.some((w) => w.id === keep)) {
    workouts.push({ id: keep, name: 'Deleted workout', blocks: [] });
  }
  return {
    id: CUSTOM_SPLIT,
    name: 'My workouts',
    description: 'Workouts you built yourself.',
    workouts,
  };
}

/** A logged custom workout's name, for history; "My workout" once it's gone completely. */
export const customWorkoutName = (list: CustomWorkout[], id: string) =>
  list.find((w) => w.id === id)?.name ?? 'My workout';
