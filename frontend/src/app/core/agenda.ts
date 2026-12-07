import { BuiltWorkouts, CUSTOM_SPLIT, customWorkoutName, OWN_SPLIT } from './custom-workouts';
import { addDays, fmtDay, fromStr, toStr } from './dates';
import { Day, Days, hasData } from './day.model';
import { duration, mean, setsText, timeOfDay, totals, workoutDone } from './day-math';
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

/** What was logged on a day, ready to show. */
export interface DaySummary {
  date: string;
  /** Nothing at all was logged. */
  empty: boolean;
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

/** No workouts of your own. */
const NONE_BUILT: BuiltWorkouts = { free: [], splitDay: [] };

/**
 * A logged workout's title: "Split · Workout", "My workouts · Push day" (free), "My split · Upper" (your
 * own split), or the raw id for an unknown one.
 */
function workoutTitle(split: string, type: string, built: BuiltWorkouts): string {
  if (split === CUSTOM_SPLIT) return `My workouts · ${customWorkoutName(built.free, type)}`;
  if (split === OWN_SPLIT) return `My split · ${customWorkoutName(built.splitDay, type)}`;
  const splitDef = SPLITS.find((s) => s.id === split);
  const name = (splitDef && findWorkout(splitDef, type)?.name) ?? type;
  return splitDef ? `${splitDef.name} · ${name}` : name;
}

/** What was logged on a day, ready to show (an empty day for a date with no entry). */
export function summarize(
  day: Day,
  extras: Record<string, ExtraExercise[]>,
  built: BuiltWorkouts = NONE_BUILT,
): DaySummary {
  const t = totals(day.foods);
  let workout: DaySummary['workout'] = null;
  if (day.workout && workoutDone(day)) {
    const { split, type, sets, startedAt, finishedAt } = day.workout;
    workout = {
      title: workoutTitle(split, type, built),
      time:
        startedAt && finishedAt
          ? `${duration(Date.parse(finishedAt) - Date.parse(startedAt))} (${timeOfDay(startedAt)}–${timeOfDay(finishedAt)})`
          : null,
      exercises: Object.entries(sets)
        .map(([id, list]) => ({
          name: exerciseName(id, split, type, extras),
          sets: setsText(list),
        }))
        .filter((x) => x.sets),
    };
  }
  const food = day.foods.length ? { ...t, items: day.foods.length } : null;
  return {
    date: day.date,
    empty: day.weight == null && !food && !workout && !day.tennis,
    weight: day.weight,
    food,
    workout,
    tennis: day.tennis,
  };
}

/** One date in the month calendar: what to mark on it, and how a screen reader reads it. */
export interface CalendarDay {
  date: string;
  /** Day of the month. */
  n: number;
  workout: boolean;
  food: boolean;
  weight: boolean;
  tennis: boolean;
  any: boolean;
  label: string;
}

/** The calendar cell for a date. */
export function calendarDay(date: string, day: Day | undefined): CalendarDay {
  const marks = {
    workout: workoutDone(day),
    food: !!day?.foods.length,
    weight: day?.weight != null,
    tennis: !!day?.tennis,
  };
  const done = Object.entries(marks)
    .filter(([, on]) => on)
    .map(([what]) => what);
  return {
    date,
    n: Number(date.slice(8)),
    ...marks,
    any: hasData(day),
    label: `${fmtDay(date)}: ${done.length ? done.join(', ') : 'nothing logged'}`,
  };
}

/** Totals for a month (or any set of dates). */
export function monthStats(days: Days, dates: string[]) {
  const logged = dates.map((d) => days[d]).filter((d): d is Day => !!d);
  const weights = logged.map((d) => d.weight).filter((w): w is number => w != null);
  return {
    workouts: logged.filter(workoutDone).length,
    foodDays: logged.filter((d) => d.foods.length).length,
    weighIns: weights.length,
    avgWeight: mean(weights),
  };
}
