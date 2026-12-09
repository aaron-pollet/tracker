import { workingSets, workoutDates } from './day-math';
import { Days, SetEntry } from './day.model';
import { fmtKg } from './progression';

/**
 * An exercise over time: each session's numbers (heaviest set, estimated max, volume), what to chart, and
 * personal records. Only working sets count; warm-ups never do.
 */

/** One day's working sets of an exercise, with its numbers. */
export interface ExerciseSession {
  date: string;
  sets: SetEntry[];
  /** Heaviest weight lifted for at least one rep; null when no weight was entered (body weight). */
  top: number | null;
  /** Best estimated one-rep max of the day (Epley); null without weights. */
  e1rm: number | null;
  /** Total kg moved: weight × reps over the working sets. */
  volume: number;
  /** Most reps in one set. */
  reps: number;
}

/** Estimated one-rep max (Epley): what `kg` for `reps` suggests you could lift once. */
export const e1rm = (kg: number, reps: number): number =>
  reps <= 1 ? kg : Math.round(kg * (1 + reps / 30) * 10) / 10;

/** Sets with reps actually done. */
const doneSets = (sets: SetEntry[]) => workingSets(sets).filter((x) => (x.reps ?? 0) > 0);

/** The numbers for one day's sets, or null when no working set has reps. */
export function sessionOf(date: string, sets: SetEntry[]): ExerciseSession | null {
  const done = doneSets(sets);
  if (!done.length) return null;
  const weighted = done.filter((x) => x.kg != null);
  return {
    date,
    sets: done,
    top: weighted.length ? Math.max(...weighted.map((x) => x.kg!)) : null,
    e1rm: weighted.length ? Math.max(...weighted.map((x) => e1rm(x.kg!, x.reps!))) : null,
    volume: done.reduce((t, x) => t + (x.kg ?? 0) * x.reps!, 0),
    reps: Math.max(...done.map((x) => x.reps!)),
  };
}

/** Every session of this exercise, oldest first. */
export function exerciseSessions(days: Days, exerciseId: string): ExerciseSession[] {
  const out: ExerciseSession[] = [];
  for (const date of workoutDates(days)) {
    const sets = days[date].workout!.sets[exerciseId];
    const s = sets && sessionOf(date, sets);
    if (s) out.push(s);
  }
  return out.reverse();
}

/** What an exercise chart can show. */
export type Metric = 'e1rm' | 'top' | 'volume' | 'reps';

export const METRICS: { id: Metric; label: string; unit: string }[] = [
  { id: 'e1rm', label: 'Est. max', unit: 'kg' },
  { id: 'top', label: 'Heaviest', unit: 'kg' },
  { id: 'volume', label: 'Volume', unit: 'kg' },
  { id: 'reps', label: 'Best set', unit: 'reps' },
];

/** The session's value for `metric`, or null (no weight for a weight metric). */
export const metricValue = (s: ExerciseSession, metric: Metric): number | null =>
  metric === 'volume' && s.top === null ? null : s[metric];

/** The metrics worth charting: body-weight work has only reps. */
export const metricsFor = (sessions: ExerciseSession[]): Metric[] =>
  sessions.some((s) => s.top !== null) ? ['e1rm', 'top', 'volume', 'reps'] : ['reps'];

/** Ids of every exercise with sets logged, most recently done first. */
export function loggedExercises(days: Days): string[] {
  const seen = new Set<string>();
  for (const date of workoutDates(days)) {
    for (const [id, sets] of Object.entries(days[date].workout!.sets)) {
      if (doneSets(sets).length) seen.add(id);
    }
  }
  return [...seen];
}

const best = (xs: (number | null)[]) =>
  xs.reduce<number | null>((m, x) => (x !== null && (m === null || x > m) ? x : m), null);

/**
 * The personal record set on `date`, in words, or null. Needs an earlier session to beat. In order: a
 * heavier weight than ever, a higher estimated max, more reps at a weight than ever at that weight or more,
 * and for body-weight work more reps in a set.
 */
export function recordOn(days: Days, date: string, exerciseId: string): string | null {
  const sets = days[date]?.workout?.sets[exerciseId];
  const today = sets && sessionOf(date, sets);
  if (!today) return null;
  const before = exerciseSessions(days, exerciseId).filter((s) => s.date < date);
  if (!before.length) return null;

  const top = best(before.map((s) => s.top));
  if (today.top !== null && top !== null && today.top > top) {
    return `Heaviest ever: ${fmtKg(today.top)} kg (was ${fmtKg(top)})`;
  }
  const max = best(before.map((s) => s.e1rm));
  if (today.e1rm !== null && max !== null && today.e1rm > max) {
    return `Best estimated max: ${fmtKg(today.e1rm)} kg (was ${fmtKg(max)})`;
  }
  if (today.top === null) {
    const reps = Math.max(...before.map((s) => s.reps));
    return today.reps > reps ? `Most reps: ${today.reps} (was ${reps})` : null;
  }
  return repsRecord(today, before);
}

/** More reps at some weight than ever at that weight or heavier; the heaviest such set counts. */
function repsRecord(today: ExerciseSession, before: ExerciseSession[]): string | null {
  const earlier = before.flatMap((s) => s.sets).filter((x) => x.kg != null);
  const weighted = today.sets.filter((x) => x.kg != null).sort((a, b) => b.kg! - a.kg!);
  for (const x of weighted) {
    const atLeast = earlier.filter((e) => e.kg! >= x.kg!);
    if (!atLeast.length) continue;
    const was = Math.max(...atLeast.map((e) => e.reps!));
    if (x.reps! > was) return `Most reps at ${fmtKg(x.kg!)} kg: ${x.reps} (was ${was})`;
  }
  return null;
}

/** What a finished workout adds up to. */
export interface WorkoutSummary {
  sets: number;
  /** Total kg moved. */
  volume: number;
  records: { name: string; text: string }[];
}

/** The day's workout in numbers: working sets, kg moved and personal records (named by `nameOf`). */
export function workoutSummary(
  days: Days,
  date: string,
  nameOf: (exerciseId: string) => string,
): WorkoutSummary {
  const sets = days[date]?.workout?.sets ?? {};
  const sessions = Object.entries(sets).flatMap(([id, xs]) => {
    const s = sessionOf(date, xs);
    return s ? [{ id, s }] : [];
  });
  return {
    sets: sessions.reduce((t, x) => t + x.s.sets.length, 0),
    volume: sessions.reduce((t, x) => t + x.s.volume, 0),
    records: sessions.flatMap(({ id }) => {
      const text = recordOn(days, date, id);
      return text ? [{ name: nameOf(id), text }] : [];
    }),
  };
}
