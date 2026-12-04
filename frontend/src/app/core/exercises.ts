import type { ExerciseOption, Slot, WorkoutDef } from './splits';

/**
 * Similar-exercise groups, used to swap an exercise when the gym doesn't have the equipment.
 * Grouped by movement pattern and main muscles (a press for a press, a pull for a pull, a hinge for a hinge),
 * which is the usual rule for substitutions. An exercise may sit in more than one group.
 *
 * Ids are shared with splits.ts: sets are stored per exercise id, so a swapped-in exercise keeps its own
 * "last time" history. Reuse an id only for the same exercise.
 */
const GROUPS: [string, string][][] = [
  // Vertical pull (lats)
  [
    ['wpullup', 'Weighted pull-ups'],
    ['wchinup', 'Weighted chin-ups'],
    ['bwpullup', 'Pull-ups'],
    ['chinup', 'Chin-ups'],
    ['pullup', 'Assisted pull-up'],
    ['negpullup', 'Pull-up negatives'],
    ['pulldown', 'Lat pulldown'],
    ['cgpulldown', 'Close-grip lat pulldown'],
    ['sapulldown', 'Straight-arm pulldown'],
  ],
  // Horizontal pull (upper back)
  [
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
  // Flat / horizontal press (chest, triceps)
  [
    ['bench', 'Bench press'],
    ['dbbench', 'Flat DB bench press'],
    ['cgbench', 'Close-grip bench press'],
    ['machinepress', 'Machine chest press'],
    ['smithbench', 'Smith machine bench press'],
    ['dips', 'Dips'],
    ['wpushup', 'Weighted push-ups'],
    ['pushup', 'Push-ups'],
  ],
  // Incline press (upper chest)
  [
    ['bbincline', 'Incline barbell press'],
    ['incline', 'Incline DB press'],
    ['smithincline', 'Smith machine incline press'],
    ['inclinemachine', 'Incline machine press'],
  ],
  // Overhead press (shoulders)
  [
    ['bbohp', 'Standing BB overhead press'],
    ['ohp', 'Seated DB shoulder press'],
    ['dbohp', 'DB overhead press'],
    ['machineohp', 'Machine shoulder press'],
    ['landminepress', 'Landmine press'],
    ['arnold', 'Arnold press'],
  ],
  // Squat (quads, both legs)
  [
    ['squat', 'Barbell back squat'],
    ['frontsquat', 'Front squat'],
    ['legpress', 'Leg press'],
    ['hacksquat', 'Hack squat'],
    ['smithsquat', 'Smith machine squat'],
    ['gobletsquat', 'Goblet squat'],
  ],
  // Single leg
  [
    ['bss', 'Bulgarian split squats'],
    ['lunge', 'Lunges'],
    ['revlunge', 'Reverse lunges'],
    ['splitsquat', 'Split squats'],
    ['stepup', 'Step-ups'],
  ],
  // Hinge (hamstrings, glutes, back)
  [
    ['deadlift', 'Deadlifts'],
    ['rdl', 'Romanian deadlift'],
    ['dbrdl', 'DB Romanian deadlift'],
    ['trapbardl', 'Trap-bar deadlift'],
    ['rackpull', 'Rack pulls'],
    ['sldbrdl', 'Single-leg DB RDLs'],
    ['goodmorning', 'Good mornings'],
    ['hyperext', 'Hyperextensions'],
    ['pullthrough', 'Cable pull-throughs'],
  ],
  // Explosive pull (only a suggested rotation, not a general substitute)
  [['hangclean', 'Power hang cleans']],
  // Quads, isolation
  [
    ['legext', 'Leg extensions'],
    ['sissysquat', 'Sissy squats'],
    ['spanishsquat', 'Spanish squats'],
    ['revnordic', 'Reverse Nordics'],
  ],
  // Hamstring curl
  [
    ['legcurl', 'Leg curl'],
    ['seatedlegcurl', 'Seated leg curl'],
    ['nordic', 'Nordic curls'],
    ['ballcurl', 'Stability-ball leg curl'],
  ],
  // Calves
  [
    ['calfraise', 'Standing calf raises'],
    ['seatedcalf', 'Seated calf raises'],
    ['legpresscalf', 'Leg-press calf raises'],
    ['smithcalf', 'Smith machine calf raises'],
  ],
  // Biceps
  [
    ['curl', 'Biceps curl'],
    ['bbcurl', 'BB curls'],
    ['ezcurl', 'EZ-bar curls'],
    ['dbcurl', 'DB curls'],
    ['inclinecurl', 'DB incline curls'],
    ['cablecurl', 'Cable curls'],
    ['preachercurl', 'Preacher curls'],
  ],
  // Hammer curls (brachialis, forearms)
  [
    ['hammercurl', 'Hammer curls'],
    ['ropehammer', 'Rope hammer curls'],
    ['inclinehammer', 'Incline hammer curls'],
    ['crosshammer', 'Cross-body hammer curls'],
  ],
  // Triceps
  [
    ['pushdown', 'Triceps rope pushdown'],
    ['tripushdown', 'Triceps push-downs'],
    ['ohtriext', 'Overhead cable triceps extension'],
    ['ohtriext1', 'One-arm overhead triceps extension'],
    ['frenchpress', 'French press'],
    ['skullcrusher', 'Skull-crushers'],
    ['cgbench', 'Close-grip bench press'],
    ['diamondpushup', 'Diamond push-ups'],
  ],
  // Side delts
  [
    ['lateralraise', 'Lateral raises'],
    ['lateral', 'Cable lateral raise'],
    ['machinelateral', 'Machine lateral raise'],
    ['uprightrow', 'Upright rows'],
    ['dbuprightrow', 'DB upright rows'],
  ],
  // Rear delts
  [
    ['reardelt', 'Rear-delt (bent-over) flyes'],
    ['facepull', 'Face pulls'],
    ['reversepecdeck', 'Reverse pec deck'],
    ['cablereardelt', 'Cable rear-delt fly'],
  ],
  // Chest fly
  [
    ['dbfly', 'DB flies'],
    ['inclinefly', 'Incline DB flies'],
    ['cablefly', 'Cable flies'],
    ['pecdeck', 'Pec deck'],
  ],
  // Abs
  [
    ['hlr', 'Hanging leg raises'],
    ['kneeraise', 'Hanging knee raises'],
    ['sidekneeup', 'Side-to-side knee ups'],
    ['captainsraise', "Captain's chair knee raises"],
    ['cablecrunch', 'Cable crunches'],
    ['abwheel', 'Ab-wheel rollouts'],
    ['declinecrunch', 'Decline crunches'],
    ['plank', 'Plank (reps = seconds)'],
    ['deadbug', 'Dead bugs'],
  ],
  // Neck
  [
    ['neckcurl', 'Neck curls'],
    ['neckext', 'Neck extensions'],
    ['necklateral', 'Lateral neck raises'],
  ],
  // Traps
  [
    ['shrug', 'Shrugs'],
    ['dbshrug', 'DB shrugs'],
    ['trapbarshrug', 'Trap-bar shrugs'],
  ],
  // Loaded carries
  [
    ['carry', "Farmer's carry (reps = metres)"],
    ['suitcasecarry', 'Suitcase carry (reps = metres)'],
    ['trapbarcarry', 'Trap-bar carry (reps = metres)'],
  ],
];

/** Every exercise the app knows, by id. */
export const EXERCISE_NAMES: Record<string, string> = {};
const SIMILAR: Record<string, string[]> = {};
for (const group of GROUPS) {
  for (const [id, name] of group) {
    EXERCISE_NAMES[id] ??= name;
    const others = group.map(([o]) => o).filter((o) => o !== id);
    SIMILAR[id] = [...new Set([...(SIMILAR[id] ?? []), ...others])];
  }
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
): { program: ExerciseOption[]; similar: ExerciseOption[] } {
  const taken = new Set(
    workout.blocks.flat().flatMap((s) => (s.id === slot.id ? [] : s.options.map((o) => o.id))),
  );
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

/** Key for a standing note on one exercise slot of a split: "split/workout/slot". */
export const noteKey = (split: string, workout: string, slot: string) =>
  `${split}/${workout}/${slot}`;
