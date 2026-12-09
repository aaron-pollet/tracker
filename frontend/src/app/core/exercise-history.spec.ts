import { Day, Days, emptyDay, SetEntry } from './day.model';
import {
  e1rm,
  exerciseSessions,
  loggedExercises,
  metricsFor,
  recordOn,
  workoutSummary,
} from './exercise-history';
import { exerciseName } from './exercises';

const sets = (...xs: [number | null, number | null, boolean?][]): SetEntry[] =>
  xs.map(([kg, reps, warmup]) => (warmup ? { kg, reps, warmup: true } : { kg, reps }));

const log = (entries: [string, Record<string, SetEntry[]>][]): Days =>
  Object.fromEntries(
    entries.map(([date, s]): [string, Day] => [
      date,
      { ...emptyDay(date), workout: { split: 'fullbody', type: 'A', sets: s } },
    ]),
  );

describe('exercise history', () => {
  it('estimates a one-rep max', () => {
    expect(e1rm(100, 1)).toBe(100);
    expect(e1rm(100, 5)).toBe(116.7);
  });

  it('sums up each session from its working sets, oldest first', () => {
    const days = log([
      ['2026-01-08', { bench: sets([20, 10, true], [62.5, 8], [62.5, 7]) }],
      ['2026-01-01', { bench: sets([60, 8], [60, null]) }],
      ['2026-01-05', { squat: sets([100, 5]) }],
    ]);
    const s = exerciseSessions(days, 'bench');
    expect(s.map((x) => x.date)).toEqual(['2026-01-01', '2026-01-08']);
    expect(s[1]).toMatchObject({ top: 62.5, volume: 62.5 * 15, reps: 8 });
    expect(s[1].sets).toHaveLength(2);
    expect(loggedExercises(days)).toEqual(['bench', 'squat']);
  });

  it('charts only reps for body-weight work', () => {
    const days = log([['2026-01-01', { bwpullup: sets([null, 10]) }]]);
    expect(metricsFor(exerciseSessions(days, 'bwpullup'))).toEqual(['reps']);
  });

  it('finds records: heavier, higher estimated max, more reps at a weight, more body-weight reps', () => {
    const before: [string, Record<string, SetEntry[]>] = [
      '2026-01-01',
      { bench: sets([60, 8], [60, 8]), dips: sets([null, 10]) },
    ];
    const on = (s: Record<string, SetEntry[]>, id: string) =>
      recordOn(log([before, ['2026-01-08', s]]), '2026-01-08', id);

    expect(on({ bench: sets([62.5, 5]) }, 'bench')).toBe('Heaviest ever: 62.5 kg (was 60)');
    expect(on({ bench: sets([57.5, 12]) }, 'bench')).toBe('Best estimated max: 80.5 kg (was 76)');
    expect(on({ bench: sets([55, 8]) }, 'bench')).toBeNull();
    expect(on({ dips: sets([null, 12]) }, 'dips')).toBe('Most reps: 12 (was 10)');
    // A first session has nothing to beat.
    expect(recordOn(log([before]), '2026-01-01', 'bench')).toBeNull();
  });

  it('counts more reps at a weight even when the estimated max is not higher', () => {
    const days = log([
      ['2026-01-01', { row: sets([80, 5], [50, 10]) }],
      ['2026-01-08', { row: sets([50, 11]) }],
    ]);
    expect(recordOn(days, '2026-01-08', 'row')).toBe('Most reps at 50 kg: 11 (was 10)');
  });

  it('sums a workout: sets, kg moved and records by name', () => {
    const days = log([
      ['2026-01-01', { bench: sets([60, 8]) }],
      ['2026-01-08', { bench: sets([20, 10, true], [65, 6], [60, 8]), pulldown: sets([50, 10]) }],
    ]);
    expect(workoutSummary(days, '2026-01-08', (id) => exerciseName(id, {}))).toEqual({
      sets: 3,
      volume: 65 * 6 + 60 * 8 + 500,
      records: [{ name: 'Bench press', text: 'Heaviest ever: 65 kg (was 60)' }],
    });
  });

  it('names exercises from the catalog, the programs, or what you typed', () => {
    expect(exerciseName('bench', {})).toBe('Bench press');
    expect(exerciseName('squat-t2', {})).toBe('Squat (T2)');
    expect(
      exerciseName('c-sled', {
        'custom/w-a': [{ id: 'c-sled', name: 'Sled', sets: 3, reps: '20 m' }],
      }),
    ).toBe('Sled');
    expect(exerciseName('nope', {})).toBe('nope');
  });
});
