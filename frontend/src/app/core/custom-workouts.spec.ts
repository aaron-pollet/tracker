import {
  activeCustomWorkouts,
  cleanCustomWorkouts,
  customSplit,
  customWorkoutId,
  customWorkoutName,
} from './custom-workouts';
import { emptyDay } from './day.model';
import { findSplit } from './splits';
import { chooseWorkout } from './workout-choice';

describe('custom workouts', () => {
  it('keeps only well-formed workouts', () => {
    expect(
      cleanCustomWorkouts([
        { id: 'w-push', name: '  Push day ' },
        { id: 'w-push', name: 'Duplicate' },
        { id: 'bad id', name: 'X' },
        { id: 'w-legs', name: '' },
        { id: 'w-old', name: 'Old', archived: true },
        'junk',
      ]),
    ).toEqual([
      { id: 'w-push', name: 'Push day' },
      { id: 'w-old', name: 'Old', archived: true },
    ]);
    expect(cleanCustomWorkouts({ not: 'a list' })).toEqual([]);
  });

  it('makes ids from names, numbering repeats', () => {
    expect(customWorkoutId('Push day', new Set())).toBe('w-push-day');
    expect(customWorkoutId('Push day', new Set(['w-push-day', 'w-push-day-2']))).toBe(
      'w-push-day-3',
    );
    expect(customWorkoutId('Crème brûlée', new Set())).toBe('w-creme-brulee');
    expect(customWorkoutId('!!!', new Set())).toBe('w-workout');
  });

  it('acts as a split, keeping an archived or unknown workout a day logged', () => {
    const list = [
      { id: 'w-push', name: 'Push' },
      { id: 'w-old', name: 'Old', archived: true as const },
    ];
    expect(activeCustomWorkouts(list).map((w) => w.id)).toEqual(['w-push']);
    expect(customSplit(list).workouts.map((w) => w.name)).toEqual(['Push']);
    expect(customSplit(list, 'w-old').workouts.map((w) => w.name)).toEqual(['Push', 'Old']);
    expect(customSplit(list, 'w-gone').workouts.at(-1)).toEqual({
      id: 'w-gone',
      name: 'Deleted workout',
      blocks: [],
    });
    expect(customWorkoutName(list, 'w-old')).toBe('Old');
    expect(customWorkoutName(list, 'w-gone')).toBe('My workout');
  });
});

describe('workout on screen', () => {
  const program = findSplit('gzclp');
  const mine = customSplit([{ id: 'w-push', name: 'Push' }]);
  const splitFor = (id: string) => (id === 'custom' ? mine : findSplit(id));
  const base = { pick: null, logged: null, program, suggested: program.workouts[1], splitFor };

  it("shows the program's suggestion, else what the day logged, else what you picked", () => {
    expect(chooseWorkout(base).workout.id).toBe('d2');
    const logged = {
      ...emptyDay('2026-12-07'),
      workout: { split: 'custom', type: 'w-push', sets: {} },
    };
    expect(chooseWorkout({ ...base, logged: logged.workout })).toMatchObject({
      split: { id: 'custom' },
      workout: { id: 'w-push' },
    });
    expect(
      chooseWorkout({ ...base, logged: logged.workout, pick: { split: 'gzclp', id: 'd4' } }),
    ).toMatchObject({ split: { id: 'gzclp' }, workout: { id: 'd4' } });
  });
});
