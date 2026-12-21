import { Day, emptyDay, SetEntry } from './day.model';
import { platesPerSide, platesText, warmupPlan, warmupSets, workingWeight } from './warmup';
import { addWarmups } from './workout-session';

describe('plates', () => {
  it('loads each side heaviest plate first', () => {
    expect(platesPerSide(70)).toEqual({ plates: [25], leftover: 0 });
    expect(platesPerSide(102.5)).toEqual({ plates: [25, 15, 1.25], leftover: 0 });
    expect(platesPerSide(20)).toBeNull();
    expect(platesText(60)).toBe('20 per side');
    expect(platesText(20)).toBe('bar only');
    expect(platesText(21)).toBe('bar only (0.5 kg short per side)');
  });
});

describe('warm-up sets', () => {
  it('ramps a barbell lift up from the empty bar', () => {
    expect(warmupSets(70, 'barbellLower')).toEqual([
      { kg: 20, reps: 10, warmup: true },
      { kg: 35, reps: 8, warmup: true },
      { kg: 45, reps: 5, warmup: true },
      { kg: 55, reps: 2, warmup: true },
    ]);
    // Light working weights skip steps that would be the bar or less.
    expect(warmupSets(30, 'barbellUpper').map((x) => x.kg)).toEqual([20, 25]);
  });

  it('uses two sets for dumbbells and machines, and none for body-weight work', () => {
    expect(warmupSets(30, 'dumbbell')).toEqual([
      { kg: 14, reps: 10, warmup: true },
      { kg: 22, reps: 5, warmup: true },
    ]);
    expect(warmupSets(60, 'machine').map((x) => x.kg)).toEqual([30, 45]);
    expect(warmupSets(10, 'weighted')).toEqual([]);
  });

  it("aims at today's heaviest working set, else last time's", () => {
    const s = (...xs: [number | null, number | null, boolean?][]): SetEntry[] =>
      xs.map(([kg, reps, warmup]) => (warmup ? { kg, reps, warmup: true } : { kg, reps }));
    expect(workingWeight(s([65, null], [70, 8]), s([60, 8]))).toBe(70);
    expect(workingWeight(s([20, 10, true]), s([60, 8], [57.5, 9]))).toBe(60);
    expect(workingWeight([], null)).toBeNull();
    expect(warmupPlan({ id: 'squat', name: 'Squat' }, s([20, 10, true]), s([60, 8]))).toMatchObject(
      { work: 60, barbell: true, logged: true },
    );
  });

  it('logs warm-ups before the sets already typed, dropping empty rows, each waiting for its tick', () => {
    const d: Day = {
      ...emptyDay('2026-01-01'),
      workout: {
        split: 'fullbody',
        type: 'A',
        sets: {
          squat: [
            { kg: null, reps: null },
            { kg: 70, reps: 8 },
          ],
        },
      },
    };
    const at = { split: 'fullbody', type: 'A', slotChoices: ['squat'], exerciseId: 'squat' };
    addWarmups(d, at, warmupSets(70, 'barbellLower').slice(0, 2));
    expect(d.workout!.sets['squat']).toEqual([
      { kg: 20, reps: 10, warmup: true, pending: true },
      { kg: 35, reps: 8, warmup: true, pending: true },
      { kg: 70, reps: 8 },
    ]);
  });
});
