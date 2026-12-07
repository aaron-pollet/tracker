import { foldText } from './exercises';
import { isSplitId, Split, WorkoutDef } from './splits';

/**
 * Workouts you build yourself. Free workouts (the Train tab's "Start empty workout") act as one extra split,
 * "custom"; the days of your own split (built in Settings) are the split "mysplit". A day that logs one stores
 * that split and the workout's id, and its exercises are extras keyed "<split>/<id>", so sets, notes,
 * "Last time" and progression work as in any program. Deleting one only archives it, so old days keep its
 * name.
 */

export const CUSTOM_SPLIT = 'custom';
export const OWN_SPLIT = 'mysplit';

/** Which list a workout you built is in: free workouts, or the days of your own split. */
export type BuiltKind = 'free' | 'splitDay';

/** Both lists, by kind. */
export type BuiltWorkouts = Record<BuiltKind, CustomWorkout[]>;

/** Id prefixes, so the two lists never share an id: "w-push-day", "d-upper". */
export const ID_PREFIX: Record<BuiltKind, string> = { free: 'w', splitDay: 'd' };

/** The day a new split of your own starts with. */
export const FIRST_DAY = 'Day 1';

/** A split you can make active: a program, or your own. */
export const isActiveSplitId = (id: unknown): id is string => isSplitId(id) || id === OWN_SPLIT;

/** Whether a split's workouts are ones you built (they start empty and are all extras). */
export const isBuiltSplit = (id: string) => id === CUSTOM_SPLIT || id === OWN_SPLIT;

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
export function customWorkoutId(name: string, taken: ReadonlySet<string>, prefix = 'w'): string {
  const slug = foldText(name).trim().replace(/\s+/g, '-').slice(0, ID_SLUG_MAX).replace(/-+$/, '');
  const base = `${prefix}-${slug || 'workout'}`;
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
  return {
    id: CUSTOM_SPLIT,
    name: 'My workouts',
    description: 'Workouts you built yourself.',
    workouts: asWorkouts(list, keep),
  };
}

/**
 * The split you built in Settings. Never without a day: with none (yet) it has an empty "Day 1", the same
 * id the first day you add gets, so exercises added to it before it's saved still belong to it.
 */
export function ownSplit(days: CustomWorkout[], keep?: string): Split {
  const workouts = asWorkouts(days, keep);
  const first = { id: customWorkoutId(FIRST_DAY, new Set(), ID_PREFIX.splitDay), name: FIRST_DAY };
  return {
    id: OWN_SPLIT,
    name: 'My split',
    description: 'Build your own split from scratch: add days, then their exercises.',
    workouts: workouts.length ? workouts : [{ ...first, blocks: [] }],
  };
}

function asWorkouts(list: CustomWorkout[], keep?: string): WorkoutDef[] {
  const workouts: WorkoutDef[] = list
    .filter((w) => !w.archived || w.id === keep)
    .map((w) => ({ id: w.id, name: w.name, blocks: [] }));
  if (keep && !workouts.some((w) => w.id === keep)) {
    workouts.push({ id: keep, name: 'Deleted workout', blocks: [] });
  }
  return workouts;
}

/** A logged custom workout's name, for history; "My workout" once it's gone completely. */
export const customWorkoutName = (list: CustomWorkout[], id: string) =>
  list.find((w) => w.id === id)?.name ?? 'My workout';
