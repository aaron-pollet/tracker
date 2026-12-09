import { LoadKind, loadKind } from './progression';

/**
 * Rest between sets: the program's own rest when its tip names one ("Rest 2–3 min"), else a usual rest for
 * the kind of exercise (heavy barbell work longest, small isolation work shortest). Warm-ups rest briefly.
 */

/** Seconds of rest by how the exercise is loaded. */
const REST_BY_KIND: Record<LoadKind, number> = {
  barbellLower: 180,
  barbellUpper: 180,
  legMachine: 150,
  dumbbell: 120,
  machine: 120,
  weighted: 120,
  bodyweight: 120,
  assisted: 120,
  isolation: 90,
  light: 60,
};

/** Rest after a warm-up set. */
export const WARMUP_REST_S = 60;
/** What the −/+ buttons take off or add. */
export const REST_NUDGE_S = 15;

/** "Rest 3 min", "Rest 2–3 min", "rest 90 s": the first number counts (the shorter end of a range). */
const PROGRAM_REST = /\brest\s+(\d+(?:[.,]\d+)?)\s*(?:[–-]\s*\d+(?:[.,]\d+)?\s*)?(min|s)\b/i;

/** The program's rest from an exercise tip, in seconds, or null when it names none. */
export function programRest(tip: string | undefined): number | null {
  const m = tip ? PROGRAM_REST.exec(tip) : null;
  if (!m) return null;
  const n = Number(m[1].replace(',', '.'));
  return Math.round(m[2].toLowerCase() === 'min' ? n * 60 : n);
}

/** Seconds to rest after a working set of this exercise. */
export function restSeconds(exerciseId: string, name: string, tip?: string): number {
  return programRest(tip) ?? REST_BY_KIND[loadKind(exerciseId, name)];
}

/** Seconds left at `now` (ms) of a rest ending at `endsAt` (ms); never below 0. */
export const restLeft = (endsAt: number, now: number): number =>
  Math.max(0, Math.ceil((endsAt - now) / 1000));
