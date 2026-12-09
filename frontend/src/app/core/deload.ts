import { addDays, diffDays } from './dates';
import { Days } from './day.model';
import { ExerciseSession, exerciseSessions, loggedExercises } from './exercise-history';

/**
 * When to take a deload week: several lifts have stopped going up. Each exercise is compared on its best
 * estimated max (reps for body-weight work): no better in its last few sessions than it ever was before
 * means it has stalled.
 */

/** Sessions in a row without beating the earlier best before an exercise counts as stalled. */
export const STALL_SESSIONS = 3;
/** Only exercises done this recently count. */
const RECENT_DAYS = 21;
/** Stalled exercises needed before suggesting a deload. */
export const MIN_STALLED = 3;
/** After "Done" or "Not now", the hint stays away this long. */
export const DELOAD_QUIET_DAYS = 28;

const score = (s: ExerciseSession) => s.e1rm ?? s.reps;

/** Exercises (ids) done recently whose last STALL_SESSIONS sessions didn't beat their earlier best. */
export function stalledExercises(days: Days, today: string): string[] {
  const since = addDays(today, -RECENT_DAYS);
  return loggedExercises(days).filter((id) => {
    const sessions = exerciseSessions(days, id).filter((s) => s.date <= today);
    if (sessions.length <= STALL_SESSIONS || sessions.at(-1)!.date < since) return false;
    const recent = sessions.slice(-STALL_SESSIONS).map(score);
    const before = sessions.slice(0, -STALL_SESSIONS).map(score);
    return Math.max(...recent) <= Math.max(...before);
  });
}

/** The stalled exercises when it's time to suggest a deload, else null (also while dismissed). */
export function deloadDue(days: Days, today: string, dismissedOn: string | null): string[] | null {
  if (dismissedOn && diffDays(today, dismissedOn) < DELOAD_QUIET_DAYS) return null;
  const stalled = stalledExercises(days, today);
  return stalled.length >= MIN_STALLED ? stalled : null;
}
