import { calendarDay, monthGrid, monthStats, summarize } from './agenda';
import { emptyDay } from './day.model';

describe('agenda', () => {
  it('lays out a month in Monday-first weeks', () => {
    const dec = monthGrid(2026, 11); // December 2026 starts on a Tuesday
    expect(dec[0]).toEqual([
      null,
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(dec.flat().filter(Boolean).length).toBe(31);
    expect(dec.at(-1)!.filter(Boolean).at(-1)).toBe('2026-12-31');
    expect(dec.every((w) => w.length === 7)).toBe(true);
  });

  it('summarizes what was logged, naming exercises from the split, extras and the catalog', () => {
    const day = {
      ...emptyDay('2026-12-11'),
      weight: 104.2,
      tennis: true,
      foods: [
        { name: 'Skyr', kcal: 150, p: 25, c: 8, f: 2 },
        { name: 'Chicken', kcal: 330, p: 62, c: 0, f: 7 },
      ],
      workout: {
        split: 'warrior-1',
        type: 'C',
        startedAt: '2026-12-11T17:02:00Z',
        finishedAt: '2026-12-11T17:58:30Z',
        sets: {
          bbohp: [
            { kg: 50, reps: 7 },
            { kg: 45, reps: 8 },
          ],
          machinerow: [{ kg: 60, reps: 10 }],
          facepull: [{ kg: 20, reps: 15 }],
          'c-landmine-row': [{ kg: 25, reps: 9 }],
          pushdown: [{ kg: null, reps: null }],
        },
      },
    };
    const extras = {
      'warrior-1/C': [{ id: 'c-landmine-row', name: 'Landmine row', sets: 3, reps: '8–10' }],
    };
    const s = summarize(day, extras);
    expect(s.weight).toBe(104.2);
    expect(s.food).toEqual({ kcal: 480, p: 87, c: 8, f: 9, items: 2 });
    expect(s.tennis).toBe(true);
    expect(s.workout!.title).toBe('Warrior Shredding: Phase One · Workout C (Fri)');
    expect(s.workout!.time).toMatch(/^57 min \(\d\d:02–\d\d:58\)$/);
    expect(s.workout!.exercises).toEqual([
      { name: 'Standing barbell press', sets: '50kg×7, 45kg×8' },
      { name: 'Machine row', sets: '60kg×10' },
      { name: 'Face pulls', sets: '20kg×15' },
      { name: 'Landmine row', sets: '25kg×9' },
    ]);
  });

  it('leaves out a workout with no sets filled in', () => {
    const day = {
      ...emptyDay('2026-12-12'),
      workout: { split: 'gzclp', type: 'd1', sets: { squat: [{ kg: null, reps: null }] } },
    };
    expect(summarize(day, {}).workout).toBeNull();
  });

  it('marks an empty day as empty', () => {
    expect(summarize(emptyDay('2026-12-12'), {}).empty).toBe(true);
    expect(summarize({ ...emptyDay('2026-12-12'), tennis: true }, {}).empty).toBe(false);
  });

  it('builds calendar cells and month totals', () => {
    const tennisDay = { ...emptyDay('2026-12-09'), tennis: true, weight: 104 };
    expect(calendarDay('2026-12-09', tennisDay)).toMatchObject({
      n: 9,
      weight: true,
      tennis: true,
      workout: false,
      any: true,
      label: 'Wednesday 9 Dec: weight, tennis',
    });
    expect(calendarDay('2026-12-10', undefined).label).toBe('Thursday 10 Dec: nothing logged');

    const days = {
      '2026-12-09': tennisDay,
      '2026-12-10': { ...emptyDay('2026-12-10'), weight: 103 },
    };
    expect(monthStats(days, ['2026-12-09', '2026-12-10', '2026-12-11'])).toEqual({
      workouts: 0,
      foodDays: 0,
      weighIns: 2,
      avgWeight: 103.5,
    });
  });

  it('titles a workout you built with its name', () => {
    const day = {
      ...emptyDay('2026-12-12'),
      workout: { split: 'custom', type: 'w-push', sets: { bench: [{ kg: 60, reps: 10 }] } },
    };
    const built = { free: [{ id: 'w-push', name: 'Push day' }], splitDay: [] };
    expect(summarize(day, {}, built).workout?.title).toBe('My workouts · Push day');
    expect(summarize(day, {}).workout?.title).toBe('My workouts · My workout');
    const mine = { ...day, workout: { ...day.workout, split: 'mysplit', type: 'd-upper' } };
    const days = { free: [], splitDay: [{ id: 'd-upper', name: 'Upper' }] };
    expect(summarize(mine, {}, days).workout?.title).toBe('My split · Upper');
  });
});
