/**
 * Workout splits. To add or change one, edit this file and push.
 *
 * - A split is a rotation of workouts (A → B → A …, or Upper → Upper/Lower → Arms/Upper → Lower → …).
 * - A workout is a list of blocks (one line of the program each), and a block is a list of slots.
 * - A slot holds one exercise, or several alternatives ("Bench press OR Dips"): you pick one per session.
 * - Sets are stored under the exercise id, so an exercise's "last time" history is shared across
 *   workouts and splits. Reuse an id only when it really is the same exercise.
 */
export interface ExerciseOption {
  id: string;
  name: string;
  sets: number;
  reps: string;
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
  workouts: WorkoutDef[];
}

const ex = (id: string, name: string, sets: number, reps: string): ExerciseOption => ({ id, name, sets, reps });
const one = (id: string, name: string, sets: number, reps: string): Slot => ({ id, options: [ex(id, name, sets, reps)] });
const pick = (id: string, label: string, ...options: ExerciseOption[]): Slot => ({ id, label, options });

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
    description: 'Four-day rotation: Upper, Upper/Lower, Arms/Upper, Lower. Δ lats, Θ shoulders, Ω abs.',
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
            pick('u-row', 'Row', ex('dbrow', 'DB rows', 3, '8–12'), ex('revrow', 'Reverse rows', 3, AMRAP)),
          ],
          [
            pick('u-ohp', 'Overhead press', ex('dbohp', 'DB overhead press', 4, '6–12'), ex('bbohp', 'BB overhead press', 4, '6–12')),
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
            pick('h-legs', 'Single leg', ex('lunge', 'Lunges', 4, '10–15'), ex('bss', 'Bulgarian split squats', 4, '10–15')),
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
            pick('a-row', 'Row', ex('sealrow', 'Seal rows', 3, '8–12'), ex('pendlay', 'Pendlay rows', 3, '8–12')),
            lats('a-lats'),
          ],
          [
            pick('a-curl', 'Curl', ex('bbcurl', 'BB curls', 3, '6–8'), ex('dbcurl', 'DB curls', 3, '6–8')),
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
];

export const DEFAULT_SPLIT = 'fullbody';

export const findSplit = (id: string | null | undefined): Split =>
  SPLITS.find((s) => s.id === id) ?? SPLITS.find((s) => s.id === DEFAULT_SPLIT)!;

export const findWorkout = (split: Split, id: string | null | undefined): WorkoutDef | undefined =>
  split.workouts.find((w) => w.id === id);

export const isSplitId = (id: unknown): id is string => typeof id === 'string' && SPLITS.some((s) => s.id === id);
