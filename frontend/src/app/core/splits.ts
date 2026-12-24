/**
 * Workout splits. To add or change one, edit this file and push.
 *
 * - A split is a rotation of workouts (A → B → A …, or Upper → Upper/Lower → Arms/Upper → Lower → …).
 * - A workout is a list of blocks (one line of the program each), and a block is a list of slots.
 * - A slot holds one exercise, or several alternatives ("Bench press OR Dips"): you pick one per session.
 * - Sets are stored under the exercise id, so an exercise's "last time" history is shared across
 *   workouts and splits. Reuse an id only when it really is the same exercise.
 * - Every exercise can be swapped for a similar one (exercises.ts); `swaps` lists the program's own
 *   suggested rotations, which are offered first.
 */
export interface ExerciseOption {
  id: string;
  name: string;
  sets: number;
  reps: string;
  /** Short how-to from the program (warm-ups, drops, rest). */
  tip?: string;
  /** The program's suggested rotations for this exercise (exercise ids), offered first when swapping. */
  swaps?: string[];
}

export interface Slot {
  id: string;
  /** Shown above the choice when there are alternatives, e.g. "Lats (Δ)". */
  label?: string;
  options: ExerciseOption[];
}

export interface WorkoutDef {
  id: string;
  name: string;
  blocks: Slot[][];
}

export interface Split {
  id: string;
  name: string;
  description: string;
  /** How to progress, shown on the Train tab. Defaults to "top of the range, then add weight". */
  progression?: string;
  workouts: WorkoutDef[];
}

type Extra = Pick<ExerciseOption, 'tip' | 'swaps'>;
const ex = (
  id: string,
  name: string,
  sets: number,
  reps: string,
  extra: Extra = {},
): ExerciseOption => ({
  id,
  name,
  sets,
  reps,
  ...extra,
});
const one = (id: string, name: string, sets: number, reps: string, extra?: Extra): Slot => ({
  id,
  options: [ex(id, name, sets, reps, extra)],
});
const pick = (id: string, label: string, ...options: ExerciseOption[]): Slot => ({
  id,
  label,
  options,
});

/* Δ, Θ, Ω: "an exercise of your choice" for lats, shoulders and abs. */
const AMRAP = 'AMRAP';
const lats = (id: string) =>
  pick(
    id,
    'Lats (Δ)',
    ex('pulldown', 'Lat pulldown', 3, '10–15'),
    ex('bwpullup', 'Pull-ups', 3, '10–15'),
    ex('sapulldown', 'Straight-arm pulldown', 3, '10–15'),
    ex('sacablerow', 'Single-arm cable row', 3, '10–15'),
  );
const shoulders = (id: string) =>
  pick(
    id,
    'Shoulders (Θ)',
    ex('lateralraise', 'Lateral raises', 3, '10–15'),
    ex('reardelt', 'Rear-delt flyes', 3, '10–15'),
    ex('facepull', 'Face pulls', 3, '10–15'),
    ex('lateral', 'Cable lateral raise', 3, '10–15'),
  );
const abs = (id: string) =>
  pick(
    id,
    'Abs (Ω)',
    ex('hlr', 'Hanging leg raises', 3, '10–15'),
    ex('cablecrunch', 'Cable crunches', 3, '10–15'),
    ex('abwheel', 'Ab-wheel rollouts', 3, '10–15'),
    ex('declinecrunch', 'Decline crunches', 3, '10–15'),
  );

/* NEAL full body: after warm-ups, build up over 3 working sets, lightest first and the last one hardest. */
const BUILD_UP = '12–15 / 8–10 / 8–10';
const WARM_UP =
  'Warm up: 2 easy sets of 10. Then go a bit heavier each set, the last one hardest. Rest 2–3 min.';
const NO_WARM_UP = 'Go a bit heavier each set, the last one hardest. Rest 2–3 min.';
/** A NEAL exercise; `example` is the program's example weights, e.g. "60, 65, 70 kg". */
const neal = (id: string, name: string, example: string | null, warmUp = true) =>
  ex(id, name, 3, BUILD_UP, {
    tip: [warmUp ? WARM_UP : NO_WARM_UP, example && `Example: ${example}.`]
      .filter(Boolean)
      .join(' '),
  });
const nealOne = (id: string, name: string, example: string, warmUp?: boolean): Slot => ({
  id,
  options: [neal(id, name, example, warmUp)],
});
const nealSquat = () =>
  pick(
    'n-squat',
    'Squat',
    neal('squat', 'Back squats', '60, 65, 70 kg'),
    neal('gobletsquat', 'Goblet squats', null),
  );

/**
 * The home workouts: light dumbbells still build muscle when sets go close to failure (about 6–30 reps), so
 * with a 16 kg cap they progress through reps and harder variations instead of weight.
 */
export const HOME_SPLIT = 'home';
const HOME_PROGRESSION =
  'Stop each set 1–2 reps short of failure. Top of the range on every set? Make it harder, in this order: more reps (up to ~30), a 3–4 s lowering, a pause at the bottom, 1.5 reps, then a harder variation (one leg, feet up, a DB on dips). Rest 2–3 min on the big lifts, 60–90 s on the small ones.';

export const SPLITS: Split[] = [
  {
    id: 'fullbody',
    name: 'Full body',
    description: 'Two full-body workouts, alternated A/B. From the fat-loss plan.',
    workouts: [
      {
        id: 'A',
        name: 'Workout A',
        blocks: [
          [
            one('squat', 'Barbell back squat', 3, '6–8'),
            one('dbbench', 'Flat dumbbell bench press', 3, '8–10'),
            one('pulldown', 'Lat pulldown', 3, '8–12'),
            one('rdl', 'Romanian deadlift', 3, '8–10'),
            one('ohp', 'Seated DB shoulder press', 2, '10–12'),
            one('curl', 'Biceps curl', 2, '10–15'),
            one('plank', 'Plank (reps = seconds)', 3, '30–60 s'),
          ],
        ],
      },
      {
        id: 'B',
        name: 'Workout B',
        blocks: [
          [
            one('legpress', 'Leg press', 3, '8–12'),
            one('incline', 'Incline dumbbell press', 3, '8–10'),
            one('row', 'Seated cable row', 3, '8–12'),
            one('legcurl', 'Leg curl', 3, '10–12'),
            one('pullup', 'Assisted pull-up', 3, '6–10'),
            one('lateral', 'Cable lateral raise', 2, '12–15'),
            one('pushdown', 'Triceps rope pushdown', 2, '10–15'),
            one('carry', "Farmer's carry (reps = metres)", 3, '30–40 m'),
          ],
        ],
      },
    ],
  },
  {
    id: 'apollonian',
    name: 'Apollonian',
    description:
      'Four-day rotation: Upper, Upper/Lower, Arms/Upper, Lower. Δ lats, Θ shoulders, Ω abs.',
    workouts: [
      {
        id: 'upper',
        name: 'Upper',
        blocks: [
          [
            pick(
              'u-press',
              'Press',
              ex('bench', 'Bench press', 3, '6–10'),
              ex('dips', 'Dips', 3, '6–10'),
              ex('wpushup', 'Weighted push-ups', 3, '6–10'),
            ),
            pick(
              'u-row',
              'Row',
              ex('dbrow', 'DB rows', 3, '8–12'),
              ex('revrow', 'Reverse rows', 3, AMRAP),
            ),
          ],
          [
            pick(
              'u-ohp',
              'Overhead press',
              ex('dbohp', 'DB overhead press', 4, '6–12'),
              ex('bbohp', 'BB overhead press', 4, '6–12'),
            ),
            abs('u-abs'),
            pick(
              'u-tri',
              'Triceps',
              ex('frenchpress', 'French press', 4, '8–12'),
              ex('skullcrusher', 'Skull-crushers', 4, '8–12'),
            ),
            one('hammercurl', 'Hammer curls', 4, '6–10'),
            lats('u-lats'),
          ],
        ],
      },
      {
        id: 'hybrid',
        name: 'Upper/Lower',
        blocks: [
          [
            pick(
              'h-hinge',
              'Hinge',
              ex('deadlift', 'Deadlifts', 3, '3'),
              ex('rdl', 'Romanian deadlift', 3, '8–12'),
              ex('goodmorning', 'Good mornings', 3, '6–12'),
            ),
            one('seatedcalf', 'Seated calf raises', 3, '15–20'),
          ],
          [
            one('wpullup', 'Weighted pull-ups', 4, '4–8'),
            pick(
              'h-legs',
              'Single leg',
              ex('lunge', 'Lunges', 4, '10–15'),
              ex('bss', 'Bulgarian split squats', 4, '10–15'),
            ),
            one('shrug', 'Shrugs', 4, '12–15'),
            shoulders('h-shoulders'),
          ],
        ],
      },
      {
        id: 'arms',
        name: 'Arms/Upper',
        blocks: [
          [
            pick(
              'a-press',
              'Press',
              ex('cgbench', 'Close-grip bench press', 3, '6–10'),
              ex('diamondpushup', 'Diamond push-ups', 3, AMRAP),
            ),
            pick(
              'a-row',
              'Row',
              ex('sealrow', 'Seal rows', 3, '8–12'),
              ex('pendlay', 'Pendlay rows', 3, '8–12'),
            ),
            lats('a-lats'),
          ],
          [
            pick(
              'a-curl',
              'Curl',
              ex('bbcurl', 'BB curls', 3, '6–8'),
              ex('dbcurl', 'DB curls', 3, '6–8'),
            ),
            pick(
              'a-delts',
              'Delts',
              ex('uprightrow', 'Upright rows', 3, '12–15'),
              ex('lateralraise', 'Lateral raises', 3, '12–15'),
            ),
            abs('a-abs'),
            one('tripushdown', 'Triceps push-downs', 3, '15–20'),
          ],
        ],
      },
      {
        id: 'lower',
        name: 'Lower',
        blocks: [
          [
            pick(
              'l-squat',
              'Squat',
              ex('squat', 'Barbell back squat', 3, '6–10'),
              ex('legpress', 'Leg press', 3, '8–12'),
              ex('hacksquat', 'Hack squats', 3, '10–12'),
            ),
            one('seatedcalf', 'Seated calf raises', 3, '15–20'),
          ],
          [
            pick(
              'l-hinge',
              'Hinge',
              ex('hyperext', 'Hyperextensions', 4, '12–15'),
              ex('sldbrdl', 'Single-leg DB RDLs', 4, '12–15'),
            ),
            one('declinecrunch', 'Decline crunches', 3, AMRAP),
            one('neckcurl', 'Neck curls', 3, AMRAP),
            shoulders('l-shoulders'),
          ],
        ],
      },
    ],
  },
  {
    id: 'superhero',
    name: 'Superhero Aesthetics',
    description:
      'Three days a week: Tue shoulders & back, Thu lower body, Sat chest & arms. Each line is a superset.',
    workouts: [
      {
        id: 'shoulders-back',
        name: 'Shoulders & Back (Tue)',
        blocks: [
          [
            one('wpullup', 'Weighted pull-ups', 3, '5–8'),
            pick(
              's-extra',
              'Abs / calves / neck',
              ex('cablecrunch', 'Cable crunches', 3, '12–15'),
              ex('calfraise', 'Standing calf raises', 3, '12–15'),
              ex('neckcurl', 'Neck curls', 3, '15–20'),
            ),
          ],
          [
            pick(
              's-ohp',
              'Overhead press',
              ex('ohp', 'Seated DB shoulder press', 3, '6–8'),
              ex('bbohp', 'Standing BB overhead press', 3, '6–8'),
            ),
            one('dbrow', 'DB rows', 3, '8–12'),
          ],
          [
            pick(
              's-fly',
              'Flies',
              ex('dbfly', 'DB flies', 3, '10–15'),
              ex('inclinefly', 'Incline DB flies', 3, '10–15'),
            ),
            one('lateral', 'Cable lateral raises', 3, '12–15'),
          ],
        ],
      },
      {
        id: 'lower-body',
        name: 'Lower Body (Thu)',
        blocks: [
          [
            one('bss', 'Bulgarian split squats', 3, '8–10'),
            one('neckcurl', 'Neck curls', 3, '15–20'),
          ],
          [one('rdl', 'Romanian deadlift', 3, '6–8'), one('legext', 'Leg extensions', 3, '10–15')],
          [
            one('calfraise', 'Standing calf raises', 3, '12–15'),
            pick(
              'l-abs',
              'Abs',
              ex('hlr', 'Hanging leg raises', 3, '10–15'),
              ex('abwheel', 'Ab-wheel rollouts', 3, '10–15'),
            ),
          ],
        ],
      },
      {
        id: 'chest-arms',
        name: 'Chest & Arms (Sat)',
        blocks: [
          [
            pick(
              'c-incline',
              'Incline press',
              ex('bbincline', 'Incline barbell press', 3, '6–8'),
              ex('incline', 'Incline dumbbell press', 3, '6–8'),
            ),
            pick(
              'c-extra',
              'Abs / neck',
              ex('cablecrunch', 'Cable crunches', 3, '12–15'),
              ex('neckcurl', 'Neck curls', 3, '15–20'),
            ),
          ],
          [one('bench', 'Bench press', 3, '6–8'), one('machinerow', 'Machine row', 3, '8–12')],
          [
            one('inclinecurl', 'DB incline curls', 3, '8–12'),
            one('tripushdown', 'Triceps push-downs', 3, '10–15'),
            one('sacablerow', 'One-arm cable rows', 3, '10–12'),
          ],
        ],
      },
    ],
  },
  {
    id: 'warrior-1',
    name: 'Warrior Shredding: Phase One',
    description:
      'Kinobody, 8 weeks. Mon A (chest, arms), Wed B (legs, abs), Fri C (shoulders, back, arms).',
    progression:
      'Reverse pyramid: heaviest set first after warm-ups, then drop the weight ~10% each set. When you hit the top of the range on every set, add 2.5 kg (or 2.5 kg per dumbbell) next time. Plateau? Swap to the suggested rotation.',
    workouts: [
      {
        id: 'A',
        name: 'Workout A (Mon)',
        blocks: [
          [
            one('bbincline', 'Incline barbell bench press', 3, '5–6 / 6–7 / 7–8', {
              tip: 'Warm up 6, 4, 2 reps. Rest 3 min, drop ~10% each set.',
              swaps: ['incline'],
            }),
            one('dbbench', 'Flat DB bench press', 2, '8–10 / 10–12', {
              tip: 'No warm-up needed. Drop ~10% for set 2.',
              swaps: ['cgbench'],
            }),
            one('inclinecurl', 'Incline DB curls', 3, '6–8', {
              tip: 'One warm-up set of 8. Drop ~2.5 kg per dumbbell each set.',
              swaps: ['cablecurl'],
            }),
            one('ropehammer', 'Rope hammer curls', 2, '8–10 / 10–12', {
              tip: 'Drop ~10% for set 2.',
              swaps: ['inclinehammer'],
            }),
            one('reardelt', 'Bent-over flyes', 4, '12–15 + 4–6 ×3', {
              tip: 'Rest-pause: 12–15, then 3 mini-sets of 4–6 with 10 s rest. Add weight at 15 + 6, 6, 6.',
              swaps: ['facepull'],
            }),
          ],
        ],
      },
      {
        id: 'B',
        name: 'Workout B (Wed)',
        blocks: [
          [
            one('bss', 'Bulgarian split squats', 3, '6–8', {
              tip: 'Warm up: bodyweight ×8, light ×6. Drop ~5 kg per dumbbell each set.',
              swaps: ['frontsquat'],
            }),
            one('rdl', 'Romanian deadlifts', 3, '6–8', {
              tip: '1–2 warm-up sets, then drop ~10% each set.',
              swaps: ['rackpull', 'hangclean'],
            }),
            one('legext', 'Leg extensions', 3, '10–12', {
              tip: 'Straight into the heaviest set, drop ~10% each set.',
              swaps: ['revlunge'],
            }),
            one('kneeraise', 'Hanging weighted knee raises', 3, '8–15', {
              tip: 'Keep tension at the bottom. At 3×15, add weight between your feet (start ~2.5 kg).',
              swaps: ['sidekneeup'],
            }),
          ],
        ],
      },
      {
        id: 'C',
        name: 'Workout C (Fri)',
        blocks: [
          [
            one('bbohp', 'Standing barbell press', 3, '6–8 / 6–8 / 8–10', {
              tip: 'Warm up 5, 3 reps. Rest 3 min, drop ~10% each set.',
              swaps: ['ohp'],
            }),
            one('wchinup', 'Weighted chin-ups', 2, '6', {
              tip: 'Warm up: bodyweight ×5, half weight ×3. Set 2 ≈ 10 kg lighter. Add ~1.25 kg every workout.',
              swaps: ['wpullup'],
            }),
            one('row', 'Seated cable rows', 2, '8–12', {
              tip: 'Drop ~10% for set 2.',
              swaps: ['machinerow', 'dbrow'],
            }),
            one('pushdown', 'Triceps rope pushdowns', 3, '8–10 / 10–12 / 10–12', {
              tip: 'Rest 2 min, drop ~10% each set.',
              swaps: ['ohtriext1'],
            }),
            one('lateralraise', 'Lateral raises', 4, '12–15 + 4–6 ×3', {
              tip: 'Rest-pause: 12–15, then 3 mini-sets of 4–6 with 10 s rest. Add weight at 15 + 6, 6, 6.',
              swaps: ['dbuprightrow'],
            }),
          ],
        ],
      },
    ],
  },
  {
    id: 'neal-fullbody',
    name: 'NEAL full body',
    description:
      'Three full-body days, mostly compound lifts for muscle and strength. All sets at 100% intensity with good form.',
    progression:
      'After 2 easy warm-up sets, build up: 12–15 reps, then 8–10, then 8–10 at your heaviest. Pick weights that keep you in the ranges; once a set reaches the top of its range, make that set heavier next time.',
    workouts: [
      {
        id: 'd1',
        name: 'Day 1',
        blocks: [
          [
            nealSquat(),
            nealOne('bench', 'Flat barbell bench press', '60, 65, 70 kg'),
            nealOne('bbrow', 'Barbell bent-over rows', '40, 45, 50 kg'),
            nealOne('bbohp', 'Military press', '40, 45, 50 kg'),
            nealOne('splitsquat', 'Static DB lunges', '10, 12, 14 kg', false),
            nealOne('pulldown', 'Lat pulldown', '60, 65, 70 kg', false),
          ],
        ],
      },
      {
        id: 'd2',
        name: 'Day 2',
        blocks: [
          [
            nealSquat(),
            one('pulldown', 'Lat pulldown', 3, '8–10', {
              tip: 'Same weight on all 3 sets (example 60 kg). Rest 2–3 min.',
            }),
            nealOne('incline', 'Incline DB press', '28, 30, 32 kg'),
            nealOne('ohp', 'Seated DB shoulder press', '24, 26, 28 kg'),
            nealOne('rdl', 'Barbell RDL', '40, 50, 50 kg', false),
            nealOne('lateralraise', 'DB lateral raises', '6, 7, 8 kg', false),
            one('carry', "DB farmer's carry (reps = steps)", 3, '24 / 20 / 20', {
              tip: 'Count steps, not metres. Go a bit heavier after the first set. Example: 10, 12, 12 kg per hand.',
            }),
          ],
        ],
      },
      {
        id: 'd3',
        name: 'Day 3',
        blocks: [
          [
            nealOne('frontsquat', 'Front squats', '60, 70, 80 kg'),
            pick(
              'n-dips',
              'Dips',
              ex('dips', 'Bodyweight dips', 3, '8–10', { tip: 'Same load on all 3 sets.' }),
              ex('machinedip', 'Machine dips', 3, '8–10', {
                tip: 'Same weight on all 3 sets (example 20 kg).',
              }),
            ),
            nealOne('bbrow', 'Barbell bent-over rows', '60, 65, 70 kg'),
            nealOne('facepull', 'Face pulls', '24, 26, 28 kg'),
            nealOne('hipthrust', 'Barbell hip thrusts', '60, 70, 80 kg', false),
            nealOne('pullover', 'Bar pull-overs', '16, 18, 20 kg', false),
          ],
        ],
      },
    ],
  },
  {
    id: 'basic-beginner',
    name: 'Basic Beginner',
    description:
      'r/Fitness Basic Beginner Routine: barbell basics, A/B alternated 3 days a week. Run up to 3 months.',
    progression:
      '3×5+: the last set is as many reps as you can, stopping 1–2 short of failure. Every session add 1.25 kg to bench, press, rows and chin-ups, and 2.5 kg to squats and deadlifts; double that after 10+ reps on the last set. Under 15 total reps: drop 10% next time.',
    workouts: [
      {
        id: 'A',
        name: 'Workout A',
        blocks: [
          [
            one('bbrow', 'Barbell rows', 3, '5+'),
            one('bench', 'Bench press', 3, '5+'),
            one('squat', 'Barbell back squat', 3, '5+'),
          ],
        ],
      },
      {
        id: 'B',
        name: 'Workout B',
        blocks: [
          [
            one('chinup', 'Chin-ups', 3, '5+', {
              tip: "Can't do 5 yet? Swap to lat pulldown, assisted, or negatives.",
            }),
            one('bbohp', 'Overhead press', 3, '5+'),
            one('deadlift', 'Deadlifts', 3, '5+'),
          ],
        ],
      },
    ],
  },
  {
    id: 'gzclp',
    name: 'GZCLP',
    description:
      'Four workouts over a 3-day week (Mon/Wed/Fri). T1 heavy main lift, T2 lighter volume, T3 accessory.',
    progression:
      'T1 5×3+: add 2.5 kg (bench, press) or 5 kg (squat, deadlift) each session. Miss reps → 6×2+, then 10×1+, then retest your 5-rep max and restart at 85%. T2 3×10 → 3×8 → 3×6 on misses. T3: add weight when the last set hits 25. Rest 3–5 / 2–3 / 1–1.5 min. Use + Set for extra sets.',
    workouts: [
      {
        id: 'd1',
        name: 'Day 1 · Squat',
        blocks: [
          [
            one('squat', 'Squat (T1)', 5, '3+'),
            one('bench-t2', 'Bench press (T2)', 3, '10'),
            one('pulldown', 'Lat pulldown (T3)', 3, '15+'),
          ],
        ],
      },
      {
        id: 'd2',
        name: 'Day 2 · Press',
        blocks: [
          [
            one('bbohp', 'Overhead press (T1)', 5, '3+'),
            one('deadlift-t2', 'Deadlift (T2)', 3, '10'),
            one('dbrow', 'DB row (T3)', 3, '15+'),
          ],
        ],
      },
      {
        id: 'd3',
        name: 'Day 3 · Bench',
        blocks: [
          [
            one('bench', 'Bench press (T1)', 5, '3+'),
            one('squat-t2', 'Squat (T2)', 3, '10'),
            one('pulldown', 'Lat pulldown (T3)', 3, '15+'),
          ],
        ],
      },
      {
        id: 'd4',
        name: 'Day 4 · Deadlift',
        blocks: [
          [
            one('deadlift', 'Deadlift (T1)', 5, '3+'),
            one('bbohp-t2', 'Overhead press (T2)', 3, '10'),
            one('dbrow', 'DB row (T3)', 3, '15+'),
          ],
        ],
      },
    ],
  },
  {
    id: HOME_SPLIT,
    name: 'Home',
    description:
      'Two full-body workouts for days you can’t make it to the gym: parallel dip bars and dumbbells up to 16 kg. Alternate A/B.',
    progression: HOME_PROGRESSION,
    workouts: [
      {
        id: 'A',
        name: 'Home A',
        blocks: [
          [
            one('bss', 'Bulgarian split squats (2 × DB)', 3, '8–15', {
              tip: 'Reps per leg. Rear foot on a chair, 3 s down, deep bottom. Rest 2–3 min.',
            }),
            one('dips', 'Dips', 3, '6–12', {
              tip: 'Lean forward a little, shoulders just below the elbows. Past 15 reps: hold a DB between your feet. Superset with inverted rows.',
            }),
            one('revrow', 'Inverted rows under the dip bars', 3, '8–15', {
              tip: 'On your back under the bars, body straight. Harder: feet on a chair.',
            }),
            one('sldbrdl', 'Single-leg DB RDLs', 3, '8–12', {
              tip: 'Reps per leg. Hips back until the hamstring stretches.',
            }),
            one('ohp', 'Seated DB shoulder press', 3, '8–15'),
            one('dipbarlegraise', 'Leg raises on dip bars', 3, '8–15', {
              tip: 'Curl the pelvis up instead of swinging the legs.',
            }),
            one('slcalf', 'Single-leg DB calf raises', 3, '10–20', {
              tip: 'On a step, 1–2 s pause in the bottom stretch.',
            }),
          ],
        ],
      },
      {
        id: 'B',
        name: 'Home B',
        blocks: [
          [
            one('hegoblet', 'Heels-elevated goblet squat (1.5 reps)', 3, '10–20', {
              tip: 'Down, halfway up, down again, then all the way up = 1 rep. Heels on a plate or book.',
            }),
            one('deficitpushup', 'Deficit push-ups', 3, AMRAP, {
              tip: 'Hands on the dumbbells, chest below them. Stop 1–2 reps short of failure. Superset with DB rows. Harder: feet up.',
            }),
            one('dbrow', 'One-arm DB rows', 3, '10–15', {
              tip: '1 s squeeze at the top, full stretch at the bottom.',
            }),
            one('slhipthrust', 'Single-leg DB hip thrusts', 3, '10–20', {
              tip: 'Reps per leg. Upper back on the couch, DB on the hip.',
            }),
            one('towelcurl', 'Towel slide leg curl', 3, '8–15', {
              tip: 'Heels on a towel on a smooth floor. Two legs first, then one.',
            }),
            one('lateralraise', 'Lateral raises', 3, '12–20'),
            one('dbohtriext', 'DB overhead triceps extension', 2, '10–15', {
              tip: 'Superset with incline curls. Deep stretch behind the head.',
            }),
            one('inclinecurl', 'DB incline curls', 2, '10–15'),
          ],
        ],
      },
    ],
  },
];

export const DEFAULT_SPLIT = 'fullbody';

export const findSplit = (id: string | null | undefined): Split =>
  SPLITS.find((s) => s.id === id) ?? SPLITS.find((s) => s.id === DEFAULT_SPLIT)!;

export const findWorkout = (split: Split, id: string | null | undefined): WorkoutDef | undefined =>
  split.workouts.find((w) => w.id === id);

export const isSplitId = (id: unknown): id is string =>
  typeof id === 'string' && SPLITS.some((s) => s.id === id);
