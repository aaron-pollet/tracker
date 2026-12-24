import { MAX_SETS } from './day.model';
import { SPLITS, type ExerciseOption, type Slot, type WorkoutDef } from './splits';

/**
 * Similar-exercise groups, used to swap an exercise when the gym doesn't have the equipment.
 * Grouped by movement pattern and main muscles (a press for a press, a pull for a pull, a hinge for a hinge),
 * which is the usual rule for substitutions. An exercise may sit in more than one group.
 *
 * Ids are shared with splits.ts: sets are stored per exercise id, so a swapped-in exercise keeps its own
 * "last time" history. Reuse an id only for the same exercise.
 */
const GROUPS: { label: string; items: [string, string][] }[] = [
  {
    label: 'Back: vertical pull (lats)',
    items: [
      ['wpullup', 'Weighted pull-ups'],
      ['wchinup', 'Weighted chin-ups'],
      ['bwpullup', 'Pull-ups'],
      ['chinup', 'Chin-ups'],
      ['pullup', 'Assisted pull-up'],
      ['negpullup', 'Pull-up negatives'],
      ['pulldown', 'Lat pulldown'],
      ['cgpulldown', 'Close-grip lat pulldown'],
      ['sapulldown', 'Straight-arm pulldown'],
      ['pullover', 'Bar pull-overs'],
    ],
  },
  {
    label: 'Back: rows',
    items: [
      ['row', 'Seated cable row'],
      ['machinerow', 'Machine row'],
      ['dbrow', 'DB rows'],
      ['sacablerow', 'One-arm cable row'],
      ['bbrow', 'Barbell rows'],
      ['pendlay', 'Pendlay rows'],
      ['sealrow', 'Seal rows'],
      ['csrow', 'Chest-supported DB row'],
      ['tbarrow', 'T-bar row'],
      ['revrow', 'Inverted rows'],
    ],
  },
  {
    label: 'Chest: flat press',
    items: [
      ['bench', 'Bench press'],
      ['dbbench', 'Flat DB bench press'],
      ['cgbench', 'Close-grip bench press'],
      ['machinepress', 'Machine chest press'],
      ['smithbench', 'Smith machine bench press'],
      ['dips', 'Dips'],
      ['machinedip', 'Machine dips'],
      ['wpushup', 'Weighted push-ups'],
      ['pushup', 'Push-ups'],
      ['deficitpushup', 'Deficit push-ups'],
    ],
  },
  {
    label: 'Chest: incline press',
    items: [
      ['bbincline', 'Incline barbell press'],
      ['incline', 'Incline DB press'],
      ['smithincline', 'Smith machine incline press'],
      ['inclinemachine', 'Incline machine press'],
    ],
  },
  {
    label: 'Shoulders: overhead press',
    items: [
      ['bbohp', 'Standing BB overhead press'],
      ['ohp', 'Seated DB shoulder press'],
      ['dbohp', 'DB overhead press'],
      ['machineohp', 'Machine shoulder press'],
      ['landminepress', 'Landmine press'],
      ['arnold', 'Arnold press'],
    ],
  },
  {
    label: 'Legs: squat',
    items: [
      ['squat', 'Barbell back squat'],
      ['frontsquat', 'Front squat'],
      ['legpress', 'Leg press'],
      ['hacksquat', 'Hack squat'],
      ['smithsquat', 'Smith machine squat'],
      ['gobletsquat', 'Goblet squat'],
      ['hegoblet', 'Heels-elevated goblet squat (1.5 reps)'],
    ],
  },
  {
    label: 'Legs: single leg',
    items: [
      ['bss', 'Bulgarian split squats'],
      ['lunge', 'Lunges'],
      ['revlunge', 'Reverse lunges'],
      ['splitsquat', 'Split squats'],
      ['stepup', 'Step-ups'],
    ],
  },
  {
    label: 'Legs: hinge (hamstrings, glutes)',
    items: [
      ['deadlift', 'Deadlifts'],
      ['rdl', 'Romanian deadlift'],
      ['dbrdl', 'DB Romanian deadlift'],
      ['trapbardl', 'Trap-bar deadlift'],
      ['rackpull', 'Rack pulls'],
      ['sldbrdl', 'Single-leg DB RDLs'],
      ['goodmorning', 'Good mornings'],
      ['hyperext', 'Hyperextensions'],
      ['pullthrough', 'Cable pull-throughs'],
      ['hipthrust', 'Barbell hip thrusts'],
      ['slhipthrust', 'Single-leg DB hip thrusts'],
    ],
  },
  { label: 'Olympic lifts', items: [['hangclean', 'Power hang cleans']] },
  {
    label: 'Legs: quads',
    items: [
      ['legext', 'Leg extensions'],
      ['sissysquat', 'Sissy squats'],
      ['spanishsquat', 'Spanish squats'],
      ['revnordic', 'Reverse Nordics'],
    ],
  },
  {
    label: 'Legs: hamstring curl',
    items: [
      ['legcurl', 'Leg curl'],
      ['seatedlegcurl', 'Seated leg curl'],
      ['nordic', 'Nordic curls'],
      ['ballcurl', 'Stability-ball leg curl'],
      ['towelcurl', 'Towel slide leg curl'],
    ],
  },
  {
    label: 'Legs: calves',
    items: [
      ['calfraise', 'Standing calf raises'],
      ['seatedcalf', 'Seated calf raises'],
      ['legpresscalf', 'Leg-press calf raises'],
      ['smithcalf', 'Smith machine calf raises'],
      ['slcalf', 'Single-leg DB calf raises'],
    ],
  },
  {
    label: 'Arms: biceps',
    items: [
      ['curl', 'Biceps curl'],
      ['bbcurl', 'BB curls'],
      ['ezcurl', 'EZ-bar curls'],
      ['dbcurl', 'DB curls'],
      ['inclinecurl', 'DB incline curls'],
      ['cablecurl', 'Cable curls'],
      ['preachercurl', 'Preacher curls'],
    ],
  },
  {
    label: 'Arms: hammer curls',
    items: [
      ['hammercurl', 'Hammer curls'],
      ['ropehammer', 'Rope hammer curls'],
      ['inclinehammer', 'Incline hammer curls'],
      ['crosshammer', 'Cross-body hammer curls'],
    ],
  },
  {
    label: 'Arms: triceps',
    items: [
      ['pushdown', 'Triceps rope pushdown'],
      ['tripushdown', 'Triceps push-downs'],
      ['ohtriext', 'Overhead cable triceps extension'],
      ['ohtriext1', 'One-arm overhead triceps extension'],
      ['dbohtriext', 'DB overhead triceps extension'],
      ['frenchpress', 'French press'],
      ['skullcrusher', 'Skull-crushers'],
      ['cgbench', 'Close-grip bench press'],
      ['diamondpushup', 'Diamond push-ups'],
    ],
  },
  {
    label: 'Shoulders: side delts',
    items: [
      ['lateralraise', 'Lateral raises'],
      ['lateral', 'Cable lateral raise'],
      ['machinelateral', 'Machine lateral raise'],
      ['uprightrow', 'Upright rows'],
      ['dbuprightrow', 'DB upright rows'],
    ],
  },
  {
    label: 'Shoulders: rear delts',
    items: [
      ['reardelt', 'Rear-delt (bent-over) flyes'],
      ['facepull', 'Face pulls'],
      ['reversepecdeck', 'Reverse pec deck'],
      ['cablereardelt', 'Cable rear-delt fly'],
    ],
  },
  {
    label: 'Chest: flies',
    items: [
      ['dbfly', 'DB flies'],
      ['inclinefly', 'Incline DB flies'],
      ['cablefly', 'Cable flies'],
      ['pecdeck', 'Pec deck'],
    ],
  },
  {
    label: 'Core: abs',
    items: [
      ['hlr', 'Hanging leg raises'],
      ['kneeraise', 'Hanging knee raises'],
      ['sidekneeup', 'Side-to-side knee ups'],
      ['captainsraise', "Captain's chair knee raises"],
      ['dipbarlegraise', 'Leg raises on dip bars'],
      ['cablecrunch', 'Cable crunches'],
      ['abwheel', 'Ab-wheel rollouts'],
      ['declinecrunch', 'Decline crunches'],
      ['plank', 'Plank (reps = seconds)'],
      ['deadbug', 'Dead bugs'],
    ],
  },
  {
    label: 'Neck',
    items: [
      ['neckcurl', 'Neck curls'],
      ['neckext', 'Neck extensions'],
      ['necklateral', 'Lateral neck raises'],
    ],
  },
  {
    label: 'Traps',
    items: [
      ['shrug', 'Shrugs'],
      ['dbshrug', 'DB shrugs'],
      ['trapbarshrug', 'Trap-bar shrugs'],
    ],
  },
  {
    label: 'Carries',
    items: [
      ['carry', "Farmer's carry (reps = metres)"],
      ['suitcasecarry', 'Suitcase carry (reps = metres)'],
      ['trapbarcarry', 'Trap-bar carry (reps = metres)'],
    ],
  },
];

/** Every exercise the app knows, by id. */
export const EXERCISE_NAMES: Record<string, string> = {};
const SIMILAR: Record<string, string[]> = {};
for (const { items } of GROUPS) {
  for (const [id, name] of items) {
    EXERCISE_NAMES[id] ??= name;
    const others = items.map(([o]) => o).filter((o) => o !== id);
    SIMILAR[id] = [...new Set([...(SIMILAR[id] ?? []), ...others])];
  }
}

/** Names of the programs' own exercises that aren't in the catalog (e.g. "Squat (T2)"). */
const PROGRAM_NAMES: Record<string, string> = Object.fromEntries(
  SPLITS.flatMap((s) =>
    s.workouts.flatMap((w) =>
      w.blocks.flat().flatMap((slot) => slot.options.map((o) => [o.id, o.name])),
    ),
  ),
);

/** An exercise's name: the catalog's, else a program's, else the one you gave it when adding it. */
export function exerciseName(id: string, extras: Record<string, ExtraExercise[]>): string {
  return (
    EXERCISE_NAMES[id] ??
    PROGRAM_NAMES[id] ??
    Object.values(extras)
      .flat()
      .find((x) => x.id === id)?.name ??
    id
  );
}

/** The catalog by muscle group, for picking an extra exercise. */
export const EXERCISE_GROUPS: { label: string; items: { id: string; name: string }[] }[] =
  GROUPS.map((g) => ({
    label: g.label,
    items: g.items.map(([id, name]) => ({ id, name })),
  }));

/** One catalog entry in search results; `used` marks one already in the workout (shown, not pickable). */
export interface CatalogItem {
  id: string;
  name: string;
  used: boolean;
}

/** Lower-case, without accents or punctuation, for matching search words. */
export const foldText = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ');

/**
 * The catalog filtered by a search: every word must appear in the exercise's name or its group's label.
 * Groups with no match are left out; an empty search returns the whole catalog.
 */
export function searchCatalog(
  query: string,
  used: ReadonlySet<string>,
): { label: string; items: CatalogItem[] }[] {
  const words = foldText(query).split(/\s+/).filter(Boolean);
  return EXERCISE_GROUPS.map((g) => ({
    label: g.label,
    items: g.items
      .filter((x) => words.every((w) => foldText(`${x.name} ${g.label}`).includes(w)))
      .map((x) => ({ ...x, used: used.has(x.id) })),
  })).filter((g) => g.items.length);
}

/** Exercises similar to `id` (same movement pattern), in catalog order. */
export const similarTo = (id: string): string[] => SIMILAR[id] ?? [];

/**
 * A tier suffix ("-t2") keeps GZCLP's lighter T2 work on a lift apart from its heavy T1 history.
 * Swapping a T2 lift gives the T2 version of the substitute.
 */
const TIER = /-(t2)$/;
export const baseId = (id: string) => id.replace(TIER, '');

/**
 * What you can do in a slot: the program's own options, then similar exercises to swap in.
 * Suggested rotations from the program (`swaps`) come first. A substitute takes the sets and reps of the
 * option it replaces. Exercises that already have their own slot in this workout are left out, so one
 * exercise is never logged twice in a session.
 */
export function slotChoices(
  workout: WorkoutDef,
  slot: Slot,
  extraIds: string[] = [],
): { program: ExerciseOption[]; similar: ExerciseOption[] } {
  const taken = new Set([
    ...workout.blocks.flat().flatMap((s) => (s.id === slot.id ? [] : s.options.map((o) => o.id))),
    ...extraIds,
  ]);
  const seen = new Set(slot.options.map((o) => o.id));
  const similar: ExerciseOption[] = [];
  for (const o of slot.options) {
    const tier = TIER.exec(o.id)?.[0] ?? '';
    for (const base of [...(o.swaps ?? []), ...similarTo(baseId(o.id))]) {
      const id = base + tier;
      if (seen.has(id) || taken.has(id) || !EXERCISE_NAMES[base]) continue;
      seen.add(id);
      similar.push({
        id,
        name: EXERCISE_NAMES[base] + (tier ? ' (T2)' : ''),
        sets: o.sets,
        reps: o.reps,
      });
    }
  }
  return { program: slot.options, similar };
}

/* ---------- standing notes ---------- */

/** Longest note on an exercise (the API's limit). */
export const NOTE_MAX = 300;
const NOTE_KEY = /^[A-Za-z0-9-]{1,40}\/[A-Za-z0-9-]{1,40}\/[A-Za-z0-9-]{1,40}$/;

/** Key for a standing note on one exercise slot of a split: "split/workout/slot". */
export const noteKey = (split: string, workout: string, slot: string) =>
  `${split}/${workout}/${slot}`;

export const isNoteKey = (key: string) => NOTE_KEY.test(key);

/** A note as stored: trimmed and cut to NOTE_MAX; empty means "no note". */
export const cleanNote = (text: unknown) =>
  typeof text === 'string' ? text.trim().slice(0, NOTE_MAX) : '';

/** Keeps only well-formed, non-empty notes. */
export function cleanNotes(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw)) {
    const text = cleanNote(v);
    if (isNoteKey(k) && text) out[k] = text;
  }
  return out;
}

/* ---------- extra exercises ---------- */

/** An exercise you added to a split's workout, on top of the program. */
export interface ExtraExercise {
  id: string;
  name: string;
  sets: number;
  reps: string;
}

/** Most exercises you can add to one workout. */
export const EXTRA_MAX = 15;
/** Longest name and reps text of an added exercise (the API's limits). */
export const EXTRA_NAME_MAX = 80;
export const EXTRA_REPS_MAX = 20;
const ID = /^[A-Za-z0-9-]{1,38}$/;
const WORKOUT_KEY = /^[A-Za-z0-9-]{1,40}\/[A-Za-z0-9-]{1,40}$/;

/** Key for one workout of a split: "split/workout". */
export const workoutKey = (split: string, workout: string) => `${split}/${workout}`;

/** Slot id of an extra (for its note key); kept apart from the program's slot ids by the "x-" prefix. */
export const extraSlotId = (exerciseId: string) => `x-${exerciseId}`;

/** Custom ids are "c-" plus at most this much slug, which keeps them within the 38-character id limit. */
const CUSTOM_SLUG_MAX = 30;

/**
 * Id for an exercise you name yourself: "c-" plus a slug of the name, so the same name always gets the same
 * id and keeps one history.
 */
export function customExerciseId(name: string): string {
  const slug = foldText(name)
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, CUSTOM_SLUG_MAX)
    .replace(/-+$/, '');
  return slug ? `c-${slug}` : '';
}

/** Keeps only well-formed extras: valid ids, 1–MAX_SETS sets, no duplicates, at most EXTRA_MAX per workout. */
export function cleanExtras(raw: unknown): Record<string, ExtraExercise[]> {
  const out: Record<string, ExtraExercise[]> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, list] of Object.entries(raw)) {
    if (!WORKOUT_KEY.test(k) || !Array.isArray(list)) continue;
    const seen = new Set<string>();
    const clean: ExtraExercise[] = [];
    for (const x of list) {
      const id = String(x?.id ?? '');
      const name = String(x?.name ?? '')
        .trim()
        .slice(0, EXTRA_NAME_MAX);
      const sets = Math.round(Number(x?.sets));
      const reps = String(x?.reps ?? '')
        .trim()
        .slice(0, EXTRA_REPS_MAX);
      if (!ID.test(id) || seen.has(id) || !name || !(sets >= 1 && sets <= MAX_SETS)) continue;
      seen.add(id);
      clean.push({ id, name, sets, reps });
    }
    if (clean.length) out[k] = clean.slice(0, EXTRA_MAX);
  }
  return out;
}
