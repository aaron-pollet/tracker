import { SetEntry } from './day.model';
import { EXERCISE_GROUPS } from './exercises';
import {
  adviceText,
  KNOWN_KIND_IDS,
  loadKind,
  nextStep,
  parseSetTargets,
  parseTarget,
  ProgressionInput,
  progressionTip,
} from './progression';

const sets = (...xs: [number | null, number | null, boolean?][]): SetEntry[] =>
  xs.map(([kg, reps, warmup]) => (warmup ? { kg, reps, warmup: true } : { kg, reps }));

const advise = (patch: Partial<ProgressionInput>) => {
  const input: ProgressionInput = {
    split: 'fullbody',
    exerciseId: 'bench',
    name: 'Bench press',
    reps: '8–12',
    sets: 3,
    session: [],
    previous: null,
    ...patch,
  };
  const step = nextStep(input);
  return step && adviceText(step, input.reps);
};

describe('load kinds', () => {
  it('knows every exercise in the catalog', () => {
    const known = new Set(KNOWN_KIND_IDS);
    const missing = EXERCISE_GROUPS.flatMap((g) => g.items.map((x) => x.id)).filter(
      (id) => !known.has(id),
    );
    expect(missing).toEqual([]);
  });

  it('treats tiered ids like their base lift and guesses from the names you type', () => {
    expect(loadKind('squat-t2', 'Squat (T2)')).toBe('barbellLower');
    expect(loadKind('c-db-hip-thrust', 'DB hip thrust')).toBe('dumbbell');
    expect(loadKind('c-hip-thrust', 'Hip thrust')).toBe('barbellLower');
    expect(loadKind('c-cable-kickback', 'Cable kickback')).toBe('isolation');
    expect(loadKind('c-assisted-dips', 'Assisted dips')).toBe('assisted');
    expect(loadKind('c-something', 'Something new')).toBe('isolation');
  });
});

describe('rep targets', () => {
  it('reads ranges, fixed reps, "N+", seconds and metres', () => {
    expect(parseTarget('8–12')).toEqual({ low: 8, high: 12, amrap: false, unit: 'reps' });
    expect(parseTarget('10')).toEqual({ low: 10, high: 10, amrap: false, unit: 'reps' });
    expect(parseTarget('5+')).toEqual({ low: 5, high: 5, amrap: true, unit: 'reps' });
    expect(parseTarget('30–60 s')).toMatchObject({ low: 30, high: 60, unit: 'seconds' });
    expect(parseTarget('30–40 m')).toMatchObject({ unit: 'metres' });
    expect(parseTarget('AMRAP')).toBeNull();
    expect(parseTarget('–')).toBeNull();
  });
});

describe('double progression', () => {
  it('adds the equipment-sized jump once every working set hits the top of the range', () => {
    const top = sets([60, 12], [60, 12], [60, 12]);
    expect(advise({ session: top })).toBe('Add 2.5 kg: 62.5 kg (or 61.25 kg).');
    expect(advise({ exerciseId: 'squat', name: 'Squat', session: top })).toBe(
      'Add 5 kg: 65 kg (or 62.5 kg).',
    );
    expect(advise({ exerciseId: 'dbcurl', name: 'DB curls', session: top })).toBe(
      'Add 2 kg: 62 kg (or 61 kg).',
    );
    expect(advise({ exerciseId: 'legpress', name: 'Leg press', session: top })).toBe(
      'Add 10 kg: 70 kg (or 65 kg).',
    );
  });

  it('ignores warm-ups and waits for all the planned working sets', () => {
    const withWarmups = sets([20, 10, true], [40, 5, true], [60, 12], [60, 12], [60, 12]);
    expect(advise({ session: withWarmups })).toBe('Add 2.5 kg: 62.5 kg (or 61.25 kg).');
    expect(advise({ session: sets([60, 12], [60, 12]) })).toBe(
      'Same weight (60 kg): aim for 12 reps on every set.',
    );
  });

  it('keeps the weight inside the range, holds below it, and deloads after two misses', () => {
    expect(advise({ session: sets([60, 12], [60, 10], [60, 9]) })).toBe(
      'Same weight (60 kg): aim for 12 reps on every set.',
    );
    const missed = sets([60, 9], [60, 7], [60, 6]);
    expect(advise({ session: missed })).toBe(
      'Stay at this weight (60 kg) until every set reaches 8 reps.',
    );
    expect(advise({ session: missed, previous: sets([60, 8], [60, 7], [60, 7]) })).toBe(
      'Missed the range twice: drop to 55 kg (about −10%) and build back up.',
    );
    // A miss at a different weight last time doesn't count twice.
    expect(advise({ session: missed, previous: sets([57.5, 7], [57.5, 7], [57.5, 6]) })).toMatch(
      /^Stay at/,
    );
  });

  it('adds load or a harder variation to bodyweight work, and less help to assisted work', () => {
    const pullups = { exerciseId: 'bwpullup', name: 'Pull-ups', reps: '10–15' };
    expect(advise({ ...pullups, session: sets([null, 15], [null, 15], [null, 15]) })).toMatch(
      /add 2.5 kg \(belt or vest\) or a harder variation/,
    );
    expect(advise({ ...pullups, session: sets([null, 15], [null, 12], [null, 10]) })).toBe(
      'Same weight: aim for 15 reps on every set.',
    );
    const assisted = { exerciseId: 'pullup', name: 'Assisted pull-up', reps: '8–12' };
    expect(advise({ ...assisted, session: sets([30, 12], [30, 12], [30, 12]) })).toBe(
      'Take 5 kg less help: 25 kg.',
    );
  });

  it('adds to every set of a reverse pyramid', () => {
    expect(
      advise({ split: 'warrior-1', reps: '6–8', session: sets([80, 8], [72.5, 9], [65, 10]) }),
    ).toBe('Add 2.5 kg on every set (top set 82.5 kg).');
  });

  it('works in seconds and metres too', () => {
    expect(
      advise({
        exerciseId: 'plank',
        name: 'Plank',
        reps: '30–60 s',
        session: sets([null, 45], [null, 40], [null, 40]),
      }),
    ).toBe('Same weight: aim for 60 seconds on every set.');
  });

  it('gives nothing without a target or without reps logged', () => {
    expect(advise({ reps: 'AMRAP', session: sets([60, 12]) })).toBeNull();
    expect(advise({ session: sets([60, null]) })).toBeNull();
  });
});

describe('program rules', () => {
  it('Basic Beginner: small jumps every session, doubled after 10+, deload under 15 total', () => {
    const b = { split: 'basic-beginner', reps: '5+' };
    expect(
      advise({
        ...b,
        exerciseId: 'squat',
        name: 'Squat',
        session: sets([100, 5], [100, 5], [100, 7]),
      }),
    ).toBe('Add 2.5 kg: 102.5 kg.');
    expect(advise({ ...b, session: sets([60, 5], [60, 5], [60, 6]) })).toBe(
      'Add 1.25 kg: 61.25 kg.',
    );
    expect(advise({ ...b, session: sets([60, 5], [60, 5], [60, 11]) })).toBe(
      'Add 2.5 kg: 62.5 kg.',
    );
    expect(advise({ ...b, session: sets([60, 5], [60, 4], [60, 4]) })).toMatch(
      /^Missed the range twice: drop to 55 kg/,
    );
    expect(advise({ ...b, session: sets([60, 6], [60, 5], [60, 4]) })).toMatch(/^Stay at/);
  });

  it('GZCLP: T1 and T2 add weight or change the scheme; T3 waits for 25 on the last set', () => {
    const g = { split: 'gzclp', exerciseId: 'squat', name: 'Squat' };
    const t1 = { ...g, reps: '3+', sets: 5 };
    expect(advise({ ...t1, session: sets([100, 3], [100, 3], [100, 3], [100, 3], [100, 6]) })).toBe(
      'Add 5 kg: 105 kg (or 102.5 kg).',
    );
    expect(
      advise({ ...t1, session: sets([100, 3], [100, 3], [100, 2], [100, 2], [100, 2]) }),
    ).toMatch(/^Missed reps: switch to 6×2 at 100 kg/);
    expect(
      advise({
        ...g,
        exerciseId: 'bench-t2',
        reps: '10',
        session: sets([50, 10], [50, 9], [50, 8]),
      }),
    ).toBe('Missed reps: switch to 3×8 at 50 kg (then 3×6 if that fails).');
    const t3 = { ...g, exerciseId: 'pulldown', name: 'Lat pulldown', reps: '15+' };
    expect(advise({ ...t3, session: sets([40, 15], [40, 15], [40, 20]) })).toBe(
      'Same weight (40 kg): push the last set to 25 reps.',
    );
    expect(advise({ ...t3, session: sets([40, 15], [40, 15], [40, 26]) })).toMatch(
      /^Add 5 kg: 45 kg/,
    );
  });

  it('explains how each exercise progresses', () => {
    expect(progressionTip('fullbody', 'dbcurl', 'DB curls', '8–12')).toMatch(/^Dumbbells/);
    expect(progressionTip('gzclp', 'squat', 'Squat', '3+')).toMatch(/^GZCLP T1/);
    expect(progressionTip('gzclp', 'pulldown', 'Lat pulldown', '15+')).toMatch(/^GZCLP T3/);
    expect(progressionTip('basic-beginner', 'bench', 'Bench', '5+')).toMatch(/^Basic Beginner/);
    expect(progressionTip('fullbody', 'plank', 'Plank', '30–60 s')).toMatch(/in seconds/);
  });
});

describe('per-set targets (Warrior Shredding)', () => {
  const t = (low: number, high: number) => ({ low, high, amrap: false, unit: 'reps' });

  it('reads reverse pyramids and rest-pause, but not a single range', () => {
    expect(parseSetTargets('5–6 / 6–7 / 7–8')).toEqual([t(5, 6), t(6, 7), t(7, 8)]);
    expect(parseSetTargets('12–15 + 4–6 ×3')).toEqual([t(12, 15), t(4, 6), t(4, 6), t(4, 6)]);
    expect(parseSetTargets('8–12')).toBeNull();
    expect(parseSetTargets('8–10 / heavy')).toBeNull();
  });

  const rpt = { split: 'warrior-1', exerciseId: 'bbincline', name: 'Incline barbell bench press' };

  it('moves each reverse-pyramid set on its own, heaviest first', () => {
    expect(
      advise({ ...rpt, reps: '5–6 / 6–7 / 7–8', session: sets([60, 6], [54, 6], [48, 8]) }),
    ).toBe('Set 1: 62.5 kg (+2.5) · Set 2: 54 kg, aim for 7 · Set 3: 50.5 kg (+2.5).');
    // Logged lightest first: still matched heaviest to set 1. Warm-ups don't count.
    expect(
      advise({
        ...rpt,
        reps: '5–6 / 6–7 / 7–8',
        session: sets([20, 10, true], [48, 7], [54, 6], [60, 5]),
      }),
    ).toBe('Set 1: 60 kg, aim for 6 · Set 2: 54 kg, aim for 7 · Set 3: 48 kg, aim for 8.');
  });

  it('builds a pyramid up from the lightest set (NEAL full body)', () => {
    const bench = { split: 'neal-fullbody', reps: '12–15 / 8–10 / 8–10' };
    const expected = 'Set 1: 62.5 kg (+2.5) · Set 2: 65 kg, aim for 10 · Set 3: 72.5 kg (+2.5).';
    expect(advise({ ...bench, session: sets([20, 10, true], [60, 15], [65, 9], [70, 10]) })).toBe(
      expected,
    );
    // Logged heaviest first: still matched lightest to set 1.
    expect(advise({ ...bench, session: sets([70, 10], [65, 9], [60, 15]) })).toBe(expected);
    const carry = { split: 'neal-fullbody', exerciseId: 'carry', name: "Farmer's carry" };
    expect(
      advise({ ...carry, reps: '24 / 20 / 20', session: sets([10, 24], [12, 18], [12, 20]) }),
    ).toBe('Set 1: 12 kg (+2) · Set 2: 12 kg, aim for 20 · Set 3: 14 kg (+2).');
    expect(progressionTip('neal-fullbody', 'bench', 'Bench', bench.reps)).toMatch(/^Pyramid/);
  });

  it('treats rest-pause as one set: all parts at the top, add weight', () => {
    const raise = {
      split: 'warrior-1',
      exerciseId: 'lateralraise',
      name: 'Lateral raises',
      sets: 4,
    };
    const reps = '12–15 + 4–6 ×3';
    expect(advise({ ...raise, reps, session: sets([8, 15], [8, 6], [8, 6], [8, 6]) })).toBe(
      'Add 2 kg: 10 kg (or 9 kg).',
    );
    expect(advise({ ...raise, reps, session: sets([8, 15], [8, 6], [8, 6], [8, 4]) })).toBe(
      'Same weight (8 kg): aim for 15, 6, 6, 6 reps.',
    );
    expect(progressionTip('warrior-1', 'lateralraise', 'Lateral raises', reps)).toMatch(
      /^Rest-pause/,
    );
    expect(progressionTip('warrior-1', 'bbincline', 'Incline', '5–6 / 6–7 / 7–8')).toMatch(
      /^Reverse pyramid/,
    );
  });
});
