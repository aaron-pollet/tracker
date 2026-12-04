import { addDays, fromStr, toStr } from './dates';
import { Day } from './day.model';
import { duration, filled, timeOfDay, totals, workoutDone } from './day-math';
import { baseId, EXERCISE_NAMES, ExtraExercise, workoutKey } from './exercises';
import { findSplit, findWorkout, SPLITS } from './splits';

/** A month as weeks of 7 dates (Monday first); days outside the month are null. */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const first = toStr(new Date(year, month, 1, 12));
  const lead = (fromStr(first).getDay() + 6) % 7; // Monday = 0
  const days = new Date(year, month + 1, 0, 12).getDate();
  const cells: (string | null)[] = [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length: days }, (_, i) => addDays(first, i)),
  ];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

export interface DaySummary {
  date: string;
  weight: number | null;
  food: { kcal: number; p: number; c: number; f: number; items: number } | null;
  workout: {
    title: string;
    /** e.g. "56 min (17:02–17:58)", when the timer was used. */
    time: string | null;
    exercises: { name: string; sets: string }[];
  } | null;
  tennis: boolean;
}

/** A readable name for a logged exercise id: from the split, your extras, the catalog, or the id itself. */
export function exerciseName(
  id: string,
  split: string,
  type: string,
  extras: Record<string, ExtraExercise[]>,
): string {
  const workout = findWorkout(findSplit(split), type);
  for (const slot of workout?.blocks.flat() ?? []) {
    const o = slot.options.find((x) => x.id === id);
    if (o) return o.name;
  }
  const extra = extras[workoutKey(split, type)]?.find((x) => x.id === id);
  if (extra) return extra.name;
  for (const list of Object.values(extras)) {
    const x = list.find((e) => e.id === id);
    if (x) return x.name;
  }
  const base = EXERCISE_NAMES[baseId(id)];
  if (base) return base + (id !== baseId(id) ? ' (T2)' : '');
  return id
    .replace(/^c-/, '')
    .replace(/-/g, ' ')
    .replace(/^./, (c) => c.toUpperCase());
}

/** What was logged on a day, ready to show. */
export function summarize(day: Day, extras: Record<string, ExtraExercise[]>): DaySummary {
  const t = totals(day.foods);
  let workout: DaySummary['workout'] = null;
  if (day.workout && workoutDone(day)) {
    const { split, type, sets, startedAt, finishedAt } = day.workout;
    const splitDef = SPLITS.find((s) => s.id === split);
    const name = (splitDef && findWorkout(splitDef, type)?.name) ?? type;
    workout = {
      title: splitDef ? `${splitDef.name} · ${name}` : name,
      time:
        startedAt && finishedAt
          ? `${duration(Date.parse(finishedAt) - Date.parse(startedAt))} (${timeOfDay(startedAt)}–${timeOfDay(finishedAt)})`
          : null,
      exercises: Object.entries(sets)
        .filter(([, list]) => list.some(filled))
        .map(([id, list]) => ({
          name: exerciseName(id, split, type, extras),
          sets: list
            .filter(filled)
            .map((x) => `${x.kg != null ? x.kg + 'kg' : 'BW'}×${x.reps ?? '–'}`)
            .join(', '),
        })),
    };
  }
  return {
    date: day.date,
    weight: day.weight,
    food: day.foods.length ? { ...t, items: day.foods.length } : null,
    workout,
    tennis: day.tennis,
  };
}
