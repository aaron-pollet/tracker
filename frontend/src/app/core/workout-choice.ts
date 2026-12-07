import { CUSTOM_SPLIT } from './custom-workouts';
import { Workout } from './day.model';
import { findWorkout, Split, WorkoutDef } from './splits';

/** A workout of a split: what the Train tab shows. */
export interface WorkoutChoice {
  split: string;
  id: string;
}

/** What decides the workout on screen. */
export interface ChoiceInput {
  /** Picked on screen and not typed into yet, if any. */
  pick: WorkoutChoice | null;
  /** The day's logged workout, if any. */
  logged: Workout | null;
  /** The program split (the day's, or the active one) and its next workout in rotation. */
  program: Split;
  suggested: WorkoutDef;
  /** A split by id, your own workouts ("custom") included; `keep` is a workout id it must contain. */
  splitFor: (id: string, keep: string) => Split;
}

/**
 * The split and workout the Train tab shows: what you picked, else what the day logged, else the program's
 * suggestion. Your own workouts are the split "custom".
 */
export function chooseWorkout(c: ChoiceInput): { split: Split; workout: WorkoutDef } {
  const from = c.pick ?? (c.logged && { split: c.logged.split, id: c.logged.type });
  if (!from) return { split: c.program, workout: c.suggested };
  const split = c.splitFor(from.split, from.id);
  const fallback = split.id === CUSTOM_SPLIT ? split.workouts[0] : c.suggested;
  return { split, workout: findWorkout(split, from.id) ?? fallback };
}
