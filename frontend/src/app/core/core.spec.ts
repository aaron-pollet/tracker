import { addDays, diffDays, fromStr, toStr } from './dates';
import {
  avgWeight,
  clock,
  defaultOption,
  duration,
  lastSets,
  recentFoods,
  suggestWorkout,
  totals,
  workoutDone,
} from './day-math';
import { Days, emptyDay, hasData, normalizeDay } from './day.model';
import { GOAL_W, KCAL, MAINT_AFTER, targetFor } from './plan';
import { baseId, cleanExtras, customExerciseId, EXERCISE_NAMES, slotChoices } from './exercises';
import { findSplit, findWorkout, SPLITS } from './splits';

const day = (date: string, patch: Partial<ReturnType<typeof emptyDay>> = {}) => ({
  ...emptyDay(date),
  ...patch,
});

describe('dates', () => {
  it('round-trips and does date arithmetic across month/year ends', () => {
    expect(toStr(fromStr('2026-12-31'))).toBe('2026-12-31');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(diffDays('2027-01-04', '2026-12-28')).toBe(7);
  });

  it('is not thrown off by daylight-saving changes', () => {
    expect(diffDays('2027-03-29', '2027-03-27')).toBe(2); // EU DST starts 28 Mar 2027
  });
});

describe('targetFor', () => {
  it('uses week 1 before the plan starts', () => {
    expect(targetFor('2026-12-01')).toMatchObject({ pre: true, kcal: KCAL[0] });
  });
  it('maps dates to plan weeks', () => {
    expect(targetFor('2026-12-07')).toMatchObject({ week: 1, kcal: 1950, expected: 105.0 });
    expect(targetFor('2027-01-04')).toMatchObject({ week: 5, kcal: 1850 });
  });
  it('switches to maintenance after week 29', () => {
    expect(targetFor(addDays('2026-12-07', 29 * 7))).toMatchObject({
      done: true,
      kcal: MAINT_AFTER,
      expected: GOAL_W,
    });
  });
});

describe('day math', () => {
  it('sums food totals', () => {
    expect(
      totals([
        { name: 'a', kcal: 100, p: 10, c: 5, f: 1 },
        { name: 'b', kcal: 50.5, p: 2, c: 0, f: 3 },
      ]),
    ).toEqual({ kcal: 150.5, p: 12, c: 5, f: 4 });
  });

  it('averages the last 7 days of weigh-ins, skipping gaps', () => {
    const days: Days = {
      '2026-12-01': day('2026-12-01', { weight: 110 }), // 8 days back: excluded
      '2026-12-03': day('2026-12-03', { weight: 104 }),
      '2026-12-09': day('2026-12-09', { weight: 102 }),
    };
    expect(avgWeight(days, '2026-12-09')).toBe(103);
    expect(avgWeight({}, '2026-12-09')).toBeNull();
  });

  it('rotates through the split and finds the last session per exercise', () => {
    const full = findSplit('fullbody');
    const apo = findSplit('apollonian');
    const days: Days = {
      '2026-12-08': day('2026-12-08', {
        workout: { split: 'fullbody', type: 'A', sets: { squat: [{ kg: 80, reps: 8 }] } },
      }),
      '2026-12-10': day('2026-12-10', {
        workout: { split: 'fullbody', type: 'B', sets: { row: [{ kg: 50, reps: 10 }] } },
      }),
      '2026-12-12': day('2026-12-12', {
        workout: {
          split: 'apollonian',
          type: 'lower',
          sets: { squat: [{ kg: null, reps: null }] },
        },
      }),
      '2026-12-14': day('2026-12-14', {
        workout: { split: 'apollonian', type: 'upper', sets: { bench: [{ kg: 60, reps: 8 }] } },
      }),
    };
    expect(suggestWorkout({}, '2026-12-08', full).id).toBe('A');
    expect(suggestWorkout(days, '2026-12-11', full).id).toBe('A');
    // the rotation only looks at the split's own days, and wraps around
    expect(suggestWorkout(days, '2026-12-13', apo).id).toBe('upper');
    expect(suggestWorkout(days, '2026-12-15', apo).id).toBe('hybrid');
    expect(
      suggestWorkout(
        {
          x: day('x', {
            workout: { split: 'apollonian', type: 'lower', sets: { squat: [{ kg: 90, reps: 6 }] } },
          }),
        },
        'y',
        apo,
      ).id,
    ).toBe('upper');
    // history is per exercise across splits; the 12th only has empty squat sets
    expect(lastSets(days, '2026-12-20', 'squat')?.date).toBe('2026-12-08');
  });

  it('counts a workout as done only once a set is logged, and only done workouts advance the rotation', () => {
    const apo = findSplit('apollonian');
    const opened = day('2026-12-01', {
      workout: { split: 'apollonian', type: 'upper', sets: { bench: [{ kg: null, reps: null }] } },
    });
    const logged = day('2026-12-02', {
      workout: { split: 'apollonian', type: 'upper', sets: { bench: [{ kg: 60, reps: null }] } },
    });
    expect(workoutDone(opened)).toBe(false);
    expect(workoutDone(logged)).toBe(true);
    expect(workoutDone(day('2026-12-03', { tennis: true }))).toBe(false);
    expect(suggestWorkout({ [opened.date]: opened }, '2026-12-05', apo).id).toBe('upper');
    expect(suggestWorkout({ [logged.date]: logged }, '2026-12-05', apo).id).toBe('hybrid');
  });

  it('picks the alternative logged today, else the one used most recently', () => {
    const slot = findWorkout(findSplit('apollonian'), 'upper')!.blocks[0][0]; // bench / dips / weighted push-ups
    expect(defaultOption({}, '2026-12-20', slot.options)).toBe('bench');
    const days: Days = {
      '2026-12-01': day('2026-12-01', {
        workout: { split: 'apollonian', type: 'upper', sets: { bench: [{ kg: 60, reps: 8 }] } },
      }),
      '2026-12-05': day('2026-12-05', {
        workout: { split: 'apollonian', type: 'upper', sets: { dips: [{ kg: 0, reps: 10 }] } },
      }),
      '2026-12-20': day('2026-12-20', {
        workout: { split: 'apollonian', type: 'upper', sets: { wpushup: [{ kg: 10, reps: 8 }] } },
      }),
    };
    expect(defaultOption(days, '2026-12-10', slot.options)).toBe('dips');
    expect(defaultOption(days, '2026-12-20', slot.options)).toBe('wpushup');
  });

  it('remembers a swapped-in exercise as the one to show next time', () => {
    const workout = findWorkout(findSplit('basic-beginner'), 'B')!;
    const slot = workout.blocks[0][0]; // chin-ups
    const { program, similar } = slotChoices(workout, slot);
    const days: Days = {
      '2026-12-01': day('2026-12-01', {
        workout: { split: 'basic-beginner', type: 'B', sets: { pulldown: [{ kg: 50, reps: 5 }] } },
      }),
    };
    expect(defaultOption(days, '2026-12-03', [...program, ...similar])).toBe('pulldown');
  });

  it('offers similar exercises to swap, suggested rotations first, never one already in the workout', () => {
    const c = findWorkout(findSplit('warrior-1'), 'C')!;
    const rows = slotChoices(c, c.blocks[0][2]); // seated cable rows: rotations machine row, DB row
    expect(rows.program.map((o) => o.id)).toEqual(['row']);
    expect(rows.similar.slice(0, 2).map((o) => o.id)).toEqual(['machinerow', 'dbrow']);
    expect(rows.similar.every((o) => o.sets === 2 && o.reps === '8–12')).toBe(true);

    const chins = slotChoices(c, c.blocks[0][1]);
    expect(chins.similar.map((o) => o.id)).toContain('pulldown');

    const b = findWorkout(findSplit('warrior-1'), 'B')!;
    const rdl = slotChoices(b, b.blocks[0][1]);
    expect(rdl.similar.map((o) => o.id)).toEqual(
      expect.arrayContaining(['rackpull', 'hangclean', 'deadlift']),
    );
    // the Bulgarian split squat has its own slot in Workout B, so it isn't offered for leg extensions
    expect(slotChoices(b, b.blocks[0][2]).similar.map((o) => o.id)).not.toContain('bss');
  });

  it('keeps GZCLP T2 swaps apart from the heavy T1 history', () => {
    const d1 = findWorkout(findSplit('gzclp'), 'd1')!;
    const t2 = slotChoices(d1, d1.blocks[0][1]); // bench press (T2)
    expect(t2.similar.map((o) => o.id)).toContain('dbbench-t2');
    expect(t2.similar.find((o) => o.id === 'dbbench-t2')!.name).toBe('Flat DB bench press (T2)');
    expect(t2.similar.every((o) => o.id.endsWith('-t2'))).toBe(true);
  });

  it('never offers an added extra exercise as a swap', () => {
    const c = findWorkout(findSplit('warrior-1'), 'C')!;
    const chins = c.blocks[0][1];
    expect(slotChoices(c, chins).similar.map((o) => o.id)).toContain('pulldown');
    expect(slotChoices(c, chins, ['pulldown']).similar.map((o) => o.id)).not.toContain('pulldown');
  });

  it('makes stable ids for exercises you name yourself', () => {
    expect(customExerciseId('Landmine Row')).toBe('c-landmine-row');
    expect(customExerciseId('  Café curls (cable)! ')).toBe('c-cafe-curls-cable');
    expect(customExerciseId('Crème curl')).toBe('c-creme-curl'); // an accent inside a word
    expect(customExerciseId('***')).toBe('');
    expect(customExerciseId('x'.repeat(80)).length).toBeLessThanOrEqual(32);
  });

  it('cleans stored extras', () => {
    expect(
      cleanExtras({
        'warrior-1/C': [
          { id: 'facepull', name: 'Face pulls', sets: 3, reps: '12–15' },
          { id: 'facepull', name: 'dupe', sets: 3, reps: '' },
          { id: 'bad id', name: 'x', sets: 3, reps: '' },
          { id: 'shrug', name: 'Shrugs', sets: 0, reps: '' },
        ],
        'no-slash': [{ id: 'shrug', name: 'Shrugs', sets: 3, reps: '' }],
      }),
    ).toEqual({ 'warrior-1/C': [{ id: 'facepull', name: 'Face pulls', sets: 3, reps: '12–15' }] });
  });

  it('can swap every exercise in every split', () => {
    for (const split of SPLITS) {
      for (const w of split.workouts) {
        for (const slot of w.blocks.flat()) {
          for (const o of slot.options) {
            expect(
              EXERCISE_NAMES[baseId(o.id)],
              `${split.id}/${w.id}: ${o.id} is in a swap group`,
            ).toBeDefined();
            for (const sw of o.swaps ?? [])
              expect(EXERCISE_NAMES[sw], `${o.id} rotation ${sw}`).toBeDefined();
          }
          expect(
            slotChoices(w, slot).similar.length,
            `${split.id}/${w.id}/${slot.id} has swaps`,
          ).toBeGreaterThan(0);
        }
      }
    }
  });

  it('defines splits with unique ids and no exercise twice in one workout', () => {
    expect(new Set(SPLITS.map((s) => s.id)).size).toBe(SPLITS.length);
    for (const split of SPLITS) {
      expect(new Set(split.workouts.map((w) => w.id)).size).toBe(split.workouts.length);
      for (const w of split.workouts) {
        const slots = w.blocks.flat();
        const exIds = slots.flatMap((sl) => sl.options.map((o) => o.id));
        expect(new Set(slots.map((sl) => sl.id)).size, `${split.id}/${w.id} slot ids`).toBe(
          slots.length,
        );
        expect(new Set(exIds).size, `${split.id}/${w.id} exercise ids`).toBe(exIds.length);
        for (const id of [split.id, w.id, ...exIds]) expect(id).toMatch(/^[A-Za-z0-9-]{1,40}$/);
      }
    }
  });

  it('lists distinct recent foods, newest first', () => {
    const days: Days = {
      '2026-12-07': day('2026-12-07', { foods: [{ name: 'Oats', kcal: 300, p: 10, c: 50, f: 5 }] }),
      '2026-12-08': day('2026-12-08', {
        foods: [
          { name: 'oats ', kcal: 300, p: 10, c: 50, f: 5 },
          { name: 'Eggs', kcal: 150, p: 12, c: 1, f: 10 },
        ],
      }),
    };
    expect(recentFoods(days).map((f) => f.name)).toEqual(['Eggs', 'oats ']);
  });
});

describe('normalizeDay', () => {
  it('coerces loose input into a valid day', () => {
    const d = normalizeDay({
      date: '2026-12-07',
      weight: '104,6',
      foods: [{ name: '', kcal: '150', p: null }],
      workout: { type: 'A', sets: { squat: [{ kg: '80', reps: '' }] } },
    });
    expect(d).toEqual({
      date: '2026-12-07',
      weight: 104.6,
      tennis: false,
      foods: [{ name: 'Food', kcal: 150, p: 0, c: 0, f: 0 }],
      workout: {
        split: 'fullbody',
        type: 'A',
        sets: { squat: [{ kg: 80, reps: null }] },
        startedAt: null,
        finishedAt: null,
      },
      measurements: {},
    });
  });

  it('keeps the split of newer days', () => {
    expect(
      normalizeDay({
        date: '2026-12-07',
        workout: { split: 'apollonian', type: 'lower', sets: {} },
      })?.workout,
    ).toEqual({
      split: 'apollonian',
      type: 'lower',
      sets: {},
      startedAt: null,
      finishedAt: null,
    });
  });

  it('keeps the workout timer, dropping a finish before the start', () => {
    const w = (startedAt: unknown, finishedAt: unknown) =>
      normalizeDay({
        date: '2026-12-07',
        workout: { split: 'gzclp', type: 'd1', sets: {}, startedAt, finishedAt },
      })?.workout;
    expect(w('2026-12-07T17:02:00Z', '2026-12-07T17:58:30Z')).toMatchObject({
      startedAt: '2026-12-07T17:02:00.000Z',
      finishedAt: '2026-12-07T17:58:30.000Z',
    });
    expect(w('2026-12-07T18:00:00Z', '2026-12-07T17:00:00Z')).toMatchObject({ finishedAt: null });
    expect(w(null, '2026-12-07T17:00:00Z')).toMatchObject({ startedAt: null, finishedAt: null });
    expect(w('not a time', null)).toMatchObject({ startedAt: null });
  });

  it('rejects bad dates and drops invalid workouts and weights', () => {
    expect(normalizeDay({ date: 'yesterday' })).toBeNull();
    expect(
      normalizeDay({ date: '2026-12-07', weight: 5, workout: { type: 'no spaces' } }),
    ).toMatchObject({
      weight: null,
      workout: null,
    });
  });

  it('keeps the warm-up flag only when it is true', () => {
    const d = normalizeDay({
      date: '2026-12-07',
      workout: {
        split: 'gzclp',
        type: 'd1',
        sets: {
          squat: [
            { kg: 40, reps: 8, warmup: true },
            { kg: 100, reps: 3, warmup: false },
          ],
        },
      },
    });
    expect(d?.workout?.sets['squat']).toEqual([
      { kg: 40, reps: 8, warmup: true },
      { kg: 100, reps: 3 },
    ]);
  });

  it('drops numbers it cannot read instead of logging them as 0', () => {
    const d = normalizeDay({
      date: '2026-12-07',
      foods: [{ name: '  Egg  ', kcal: 'lots', p: '6,5' }],
      workout: { split: 'gzclp', type: 'd1', sets: { squat: [{ kg: 'abc', reps: '12kg' }] } },
    });
    expect(d?.workout?.sets['squat']).toEqual([{ kg: null, reps: null }]);
    expect(d?.foods).toEqual([{ name: 'Egg', kcal: 0, p: 6.5, c: 0, f: 0 }]);
    expect(normalizeDay({ date: '2026-12-07', weight: 'heavy' })?.weight).toBeNull();
  });

  it('knows when a day has data', () => {
    expect(hasData(emptyDay('2026-12-07'))).toBe(false);
    expect(hasData(day('2026-12-07', { tennis: true }))).toBe(true);
  });
});

describe('time formatting', () => {
  it('shows the running clock and a duration', () => {
    expect(clock(0)).toBe('0:00');
    expect(clock(65_400)).toBe('1:05');
    expect(clock(3_725_000)).toBe('1:02:05');
    expect(duration(56.5 * 60_000)).toBe('57 min');
    expect(duration(65 * 60_000)).toBe('1 h 05 min');
  });
});
