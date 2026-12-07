import { lastSets, lastSetsLabel } from './day-math';
import { Day, Days, emptyDay } from './day.model';
import { searchCatalog } from './exercises';
import {
  clearWorkout,
  enterSet,
  finishTimer,
  resumeTimer,
  startTimer,
  toggleWarmup,
  workoutTimer,
} from './workout-session';

const T0 = new Date('2026-12-07T17:00:00Z');
const at = (ms: number) => new Date(T0.getTime() + ms);
const squat = {
  split: 'gzclp',
  type: 'd1',
  slotChoices: ['squat', 'legpress'],
  exerciseId: 'squat',
};

function dayWith(fn: (d: Day) => void): Day {
  const d = emptyDay('2026-12-07');
  fn(d);
  return d;
}

describe('workout timer', () => {
  it('is idle until started, runs, then shows the finished duration', () => {
    const d = emptyDay('2026-12-07');
    expect(workoutTimer(d.workout, T0.getTime())).toEqual({ state: 'idle' });

    startTimer(d, 'gzclp', 'd1', T0);
    expect(workoutTimer(d.workout, at(65_000).getTime())).toMatchObject({
      state: 'running',
      elapsedMs: 65_000,
      clock: '1:05',
    });

    finishTimer(d, at(56 * 60_000));
    const done = workoutTimer(d.workout, at(99 * 60_000).getTime()); // the clock stops at the finish
    expect(done).toMatchObject({ state: 'done', clock: '56:00' });

    resumeTimer(d);
    expect(workoutTimer(d.workout, at(60 * 60_000).getTime())).toMatchObject({ state: 'running' });
  });

  it('starting another workout replaces the logged one, timer included', () => {
    const d = dayWith((d) => enterSet(d, squat, 0, 'kg', 80));
    startTimer(d, 'gzclp', 'd2', T0);
    expect(d.workout).toEqual({
      split: 'gzclp',
      type: 'd2',
      sets: {},
      startedAt: T0.toISOString(),
      finishedAt: null,
    });
  });

  it('finishing without a start does nothing; clearing removes everything', () => {
    const d = dayWith((d) => enterSet(d, squat, 0, 'reps', 5));
    finishTimer(d, T0);
    expect(d.workout!.finishedAt).toBeNull();
    clearWorkout(d);
    expect(d.workout).toBeNull();
  });
});

describe('set entry', () => {
  it('fills earlier sets with blanks and keeps one exercise per slot', () => {
    const d = dayWith((d) => enterSet(d, squat, 0, 'kg', 80));
    enterSet(d, squat, 2, 'reps', 5);
    expect(d.workout!.sets['squat']).toEqual([
      { kg: 80, reps: null },
      { kg: null, reps: null },
      { kg: null, reps: 5 },
    ]);
    enterSet(d, { ...squat, exerciseId: 'legpress' }, 0, 'kg', 150);
    expect(Object.keys(d.workout!.sets)).toEqual(['legpress']);
  });

  it('marks a set as a warm-up and back, creating the row if needed', () => {
    const d = emptyDay('2026-12-07');
    toggleWarmup(d, squat, 1);
    expect(d.workout!.sets['squat']).toEqual([
      { kg: null, reps: null },
      { kg: null, reps: null, warmup: true },
    ]);
    toggleWarmup(d, squat, 1);
    expect(d.workout!.sets['squat'][1]).toEqual({ kg: null, reps: null });
  });

  it('keeps a running timer when you log a different workout', () => {
    const d = dayWith((d) => startTimer(d, 'gzclp', 'd2', T0));
    enterSet(d, squat, 0, 'kg', 80);
    expect(d.workout).toMatchObject({ type: 'd1', startedAt: T0.toISOString() });
  });
});

describe('exercise search', () => {
  const names = (q: string, used = new Set<string>()) =>
    searchCatalog(q, used).flatMap((g) => g.items.map((x) => x.name));

  it('matches every word against the name and the group, ignoring case and accents', () => {
    expect(names('PULL down')).toContain('Lat pulldown');
    expect(names('rear delts')).toContain('Reverse pec deck'); // via the group label
    expect(names('crème')).toEqual([]);
    expect(names('').length).toBeGreaterThan(100);
  });

  it('marks exercises already in the workout instead of hiding them', () => {
    const items = searchCatalog('pec deck', new Set(['reversepecdeck'])).flatMap((g) => g.items);
    expect(items.find((x) => x.id === 'reversepecdeck')).toMatchObject({ used: true });
    expect(items.find((x) => x.id === 'pecdeck')).toMatchObject({ used: false });
  });
});

describe('last sets', () => {
  const logged = (date: string, kg: number): Day => ({
    ...emptyDay(date),
    workout: { split: 'gzclp', type: 'd1', sets: { squat: [{ kg, reps: 5 }] } },
  });

  it('finds the latest earlier day and sees days added later', () => {
    let days: Days = { '2026-12-01': logged('2026-12-01', 80) };
    expect(lastSets(days, '2026-12-07', 'squat')?.date).toBe('2026-12-01');
    days = { ...days, '2026-12-04': logged('2026-12-04', 82.5) }; // the store makes a new object per change
    expect(lastSets(days, '2026-12-07', 'squat')?.date).toBe('2026-12-04');
    expect(lastSets(days, '2026-12-04', 'squat')?.date).toBe('2026-12-01');
  });

  it('labels them', () => {
    expect(lastSetsLabel(null)).toMatch(/^First time/);
    expect(
      lastSetsLabel({
        date: '2026-12-01',
        sets: [
          { kg: 80, reps: 5 },
          { kg: null, reps: 10 },
        ],
      }),
    ).toBe('Last (1 Dec): 80kg×5, BW×10');
    expect(
      lastSetsLabel({
        date: '2026-12-01',
        sets: [
          { kg: 40, reps: 8, warmup: true },
          { kg: 80, reps: 5 },
        ],
      }),
    ).toBe('Last (1 Dec): 80kg×5 (+1 warm-up)');
  });
});
