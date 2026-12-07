import { clock, timeOfDay } from './day-math';
import { Day, SetEntry, Workout } from './day.model';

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

/**
 * Logs one value of one set. Typing into a workout other than the day's replaces it (a running timer stays).
 * A slot logs one exercise per day: entering a value for one of its choices drops the others' sets.
 */
export function enterSet(
  d: Day,
  at: { split: string; type: string; slotChoices: string[]; exerciseId: string },
  index: number,
  field: keyof SetEntry,
  value: number | null,
) {
  const w = useWorkout(d, at.split, at.type, true);
  for (const id of at.slotChoices) if (id !== at.exerciseId) delete w.sets[id];
  const sets = (w.sets[at.exerciseId] ??= []);
  while (sets.length <= index) sets.push({ kg: null, reps: null });
  sets[index][field] = value;
}

/** Drops the day's sets for one exercise. */
export function removeExerciseSets(d: Day, exerciseId: string) {
  if (d.workout) delete d.workout.sets[exerciseId];
}
