import { workingSets } from './day-math';
import { SetEntry } from './day.model';
import { KIND_STEP, LoadKind, loadKind } from './progression';

/**
 * Warm-up sets and barbell plates. Warm-ups ramp up to the working weight with fewer reps each set, so the
 * last one feels light and you don't tire before the real sets.
 */

/** An Olympic barbell. */
export const BAR_KG = 20;
/** Plates usually found in a gym, heaviest first. */
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

/** Share of the working weight and reps for each warm-up set, by kind of exercise. */
const BARBELL_RAMP: [number, number][] = [
  [0.5, 8],
  [0.7, 5],
  [0.85, 2],
];
const LIGHT_RAMP: [number, number][] = [
  [0.5, 10],
  [0.75, 5],
];
/** Reps with the empty bar, first. */
const BAR_REPS = 10;

/** Kinds where loading is a warm-up's job; body-weight work just starts with an easier set. */
const RAMPS: Partial<Record<LoadKind, [number, number][]>> = {
  barbellLower: BARBELL_RAMP,
  barbellUpper: BARBELL_RAMP,
  dumbbell: LIGHT_RAMP,
  machine: LIGHT_RAMP,
  legMachine: LIGHT_RAMP,
  isolation: LIGHT_RAMP,
};

/** Barbell exercises, which get the empty bar first and a plate breakdown. */
export const isBarbell = (kind: LoadKind) => kind === 'barbellLower' || kind === 'barbellUpper';

/**
 * Plates for each side of the bar to make `total` kg, heaviest first; `leftover` is what the gym's plates
 * can't make (kg per side). Null when `total` is the bar or less.
 */
export function platesPerSide(
  total: number,
  bar = BAR_KG,
): { plates: number[]; leftover: number } | null {
  let side = (total - bar) / 2;
  if (side <= 0) return null;
  const plates: number[] = [];
  for (const p of PLATES) {
    while (side >= p - 1e-9) {
      plates.push(p);
      side -= p;
    }
  }
  return { plates, leftover: Math.round(side * 100) / 100 };
}

/** "25 + 5 per side", "bar only", plus what the plates can't make ("0.5 kg short per side"). */
export function platesText(total: number): string {
  const p = platesPerSide(total);
  if (!p) return 'bar only';
  const load = p.plates.length ? `${p.plates.join(' + ')} per side` : 'bar only';
  return p.leftover > 0 ? `${load} (${p.leftover} kg short per side)` : load;
}

/** Warm-up sets leading up to `work` kg: lighter and fewer reps each set; none for body-weight work. */
export function warmupSets(work: number, kind: LoadKind): SetEntry[] {
  const ramp = RAMPS[kind];
  if (!ramp) return [];
  const step = KIND_STEP[kind];
  const floor = isBarbell(kind) ? BAR_KG : step;
  const out: SetEntry[] = isBarbell(kind) && work > BAR_KG ? [{ kg: BAR_KG, reps: BAR_REPS }] : [];
  for (const [share, reps] of ramp) {
    const kg = Math.floor((work * share) / step) * step;
    const prev = out.at(-1)?.kg ?? 0;
    if (kg > floor - 1e-9 && kg > prev && kg < work) out.push({ kg, reps });
  }
  return out.map((x) => ({ ...x, warmup: true }));
}

/**
 * The weight to warm up for: today's heaviest working set so far, ticked off or only typed in (you type the
 * weight before you lift it), else last time's.
 */
export function workingWeight(today: SetEntry[], last: SetEntry[] | null): number | null {
  const kgs = (sets: SetEntry[]) => sets.flatMap((x) => (x.kg != null ? [x.kg] : []));
  const mine = kgs(today.filter((x) => !x.warmup));
  if (mine.length) return Math.max(...mine);
  const before = kgs(workingSets(last ?? []));
  return before.length ? Math.max(...before) : null;
}

/** What the warm-up panel shows for one exercise. */
export interface WarmupPlan {
  /** The working weight warmed up for. */
  work: number;
  sets: SetEntry[];
  /** A barbell lift: show the plates. */
  barbell: boolean;
  /** Warm-ups are already logged today. */
  logged: boolean;
}

/** The warm-up for an exercise today, or null until there's a working weight to aim for. */
export function warmupPlan(
  exercise: { id: string; name: string },
  today: SetEntry[],
  last: SetEntry[] | null,
): WarmupPlan | null {
  const work = workingWeight(today, last);
  if (work === null) return null;
  const kind = loadKind(exercise.id, exercise.name);
  return {
    work,
    sets: warmupSets(work, kind),
    barbell: isBarbell(kind),
    logged: today.some((x) => x.warmup),
  };
}
