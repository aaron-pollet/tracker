import { clock, filled, ticked, timeOfDay } from './day-math';
import { Day, MAX_SETS, SetEntry, Workout } from './day.model';

/**
 * The rules for one day's workout session: which workout the day holds, the timer, and set entry.
 * Edits are applied to a draft day (inside `TrackerStore.update`), so they can mutate it freely.
 */

/** Finishing within this long after starting asks whether to cancel instead. */
export const CANCEL_WINDOW_MS = 20_000;

/** Whether the day's workout is this workout of this split. */
export const isWorkout = (w: Workout | null | undefined, split: string, type: string): boolean =>
  !!w && w.split === split && w.type === type;

/** The workout timer as the screen shows it. */
export type WorkoutTimer =
  | { state: 'idle' }
  | { state: 'running' | 'done'; elapsedMs: number; clock: string; from: string; to: string };

/** The timer as shown at time `now` (ms). */
export function workoutTimer(w: Workout | null, now: number): WorkoutTimer {
  if (!w?.startedAt) return { state: 'idle' };
  const start = Date.parse(w.startedAt);
  const end = w.finishedAt ? Date.parse(w.finishedAt) : now;
  const elapsedMs = Math.max(0, end - start);
  return {
    state: w.finishedAt ? 'done' : 'running',
    elapsedMs,
    clock: clock(elapsedMs),
    from: timeOfDay(w.startedAt),
    to: w.finishedAt ? timeOfDay(w.finishedAt) : '',
  };
}

/** Makes the day hold this workout. Replacing another workout drops its sets; `keepTimer` carries its timer over. */
function useWorkout(d: Day, split: string, type: string, keepTimer: boolean): Workout {
  if (!isWorkout(d.workout, split, type)) {
    d.workout = {
      split,
      type,
      sets: {},
      startedAt: keepTimer ? (d.workout?.startedAt ?? null) : null,
      finishedAt: keepTimer ? (d.workout?.finishedAt ?? null) : null,
    };
  }
  return d.workout!;
}

/** Starts (or restarts) the timer on this workout. */
export function startTimer(d: Day, split: string, type: string, now: Date) {
  const w = useWorkout(d, split, type, false);
  w.startedAt = now.toISOString();
  w.finishedAt = null;
}

/** Stops the clock; does nothing if it never started. */
export function finishTimer(d: Day, now: Date) {
  if (d.workout?.startedAt) d.workout.finishedAt = now.toISOString();
}

/** Lets a finished workout's clock run on. */
export function resumeTimer(d: Day) {
  if (d.workout) d.workout.finishedAt = null;
}

/** Throws the day's workout away: its sets and its timer. */
export function clearWorkout(d: Day) {
  d.workout = null;
}

/** Where a set is logged: the workout on screen, the slot's choices and the exercise shown in it. */
export interface SetTarget {
  split: string;
  type: string;
  slotChoices: string[];
  exerciseId: string;
}

/**
 * The exercise's set list on this day, made to hold the workout on screen (typing into a workout other than the
 * day's replaces it; a running timer stays) and with at least `index + 1` rows. A slot logs one exercise per
 * day: logging one of its choices drops the others' sets.
 */
function setsFor(d: Day, at: SetTarget, index: number): SetEntry[] {
  const w = useWorkout(d, at.split, at.type, true);
  for (const id of at.slotChoices) if (id !== at.exerciseId) delete w.sets[id];
  const sets = (w.sets[at.exerciseId] ??= []);
  while (sets.length <= index) sets.push({ kg: null, reps: null });
  return sets;
}

/** An edit to one exercise's sets, applied where the screen says they're logged (a command). */
export type SetEdit = (d: Day, at: SetTarget) => void;

/**
 * Logs one value of one set. A set typed into from empty waits for its tick (pending); fixing a value of a set
 * already ticked off keeps the tick.
 */
export function enterSet(
  d: Day,
  at: SetTarget,
  index: number,
  field: 'kg' | 'reps',
  value: number | null,
) {
  const set = setsFor(d, at, index)[index];
  const wasEmpty = !filled(set);
  set[field] = value;
  if (!filled(set)) delete set.pending;
  else if (wasEmpty) set.pending = true;
}

/** Last time's matching set: shown as the placeholder of an empty row. */
export interface Suggested {
  kg: number | null;
  reps: number | null;
}

/**
 * Ticks a set off (it counts from then on) or un-ticks it. Ticking takes last time's value for each box left
 * empty; what you typed stays as typed. Nothing typed and nothing to take: it can't be ticked.
 */
export function toggleTick(d: Day, at: SetTarget, index: number, suggested?: Suggested) {
  const set = setsFor(d, at, index)[index];
  if (ticked(set)) {
    set.pending = true;
    return;
  }
  set.kg ??= suggested?.kg ?? null;
  set.reps ??= suggested?.reps ?? null;
  if (filled(set)) delete set.pending;
}

/** How many sets have something typed in but aren't ticked off: they won't count. */
export const untickedSets = (w: Workout | null | undefined): number =>
  w
    ? Object.values(w.sets)
        .flat()
        .filter((x) => filled(x) && !ticked(x)).length
    : 0;

/** Marks a set as a warm-up, or back as a working set. */
export function toggleWarmup(d: Day, at: SetTarget, index: number) {
  const set = setsFor(d, at, index)[index];
  if (set.warmup) delete set.warmup;
  else set.warmup = true;
}

/**
 * Puts warm-up sets before the exercise's logged sets (empty rows dropped, at most MAX_SETS in all). They are
 * the plan, not done yet: each waits for its tick.
 */
export function addWarmups(d: Day, at: SetTarget, warmups: SetEntry[]) {
  const w = useWorkout(d, at.split, at.type, true);
  const logged = setsFor(d, at, 0).filter(filled);
  const ramp = warmups.map((x): SetEntry => ({
    kg: x.kg,
    reps: x.reps,
    warmup: true,
    pending: true,
  }));
  w.sets[at.exerciseId] = [...ramp, ...logged].slice(0, MAX_SETS);
}

/** Drops the day's sets for one exercise. */
export function removeExerciseSets(d: Day, exerciseId: string) {
  if (d.workout) delete d.workout.sets[exerciseId];
}
