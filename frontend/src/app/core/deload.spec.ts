import { addDays } from './dates';
import { Days, emptyDay, SetEntry } from './day.model';
import { deloadDue, stalledExercises } from './deload';

/** One workout a week from `start`, each exercise at the given kg per session (8 reps, one set). */
function weeks(start: string, lifts: Record<string, number[]>): Days {
  const out: Days = {};
  const n = Math.max(...Object.values(lifts).map((x) => x.length));
  for (let i = 0; i < n; i++) {
    const date = addDays(start, i * 7);
    const sets: Record<string, SetEntry[]> = {};
    for (const [id, kgs] of Object.entries(lifts)) {
      if (kgs[i] !== undefined) sets[id] = [{ kg: kgs[i], reps: 8 }];
    }
    out[date] = { ...emptyDay(date), workout: { split: 'fullbody', type: 'A', sets } };
  }
  return out;
}

describe('deload', () => {
  const start = '2026-01-05';
  const today = addDays(start, 5 * 7);
  const stuck = [60, 62.5, 62.5, 62.5, 60, 62.5];
  const growing = [60, 62.5, 65, 67.5, 70, 72.5];

  it('finds lifts that have not beaten their best in 3 sessions', () => {
    const days = weeks(start, { bench: stuck, squat: growing, row: stuck.slice(0, 3) });
    expect(stalledExercises(days, today)).toEqual(['bench']);
  });

  it('suggests a deload once 3 lifts stall, unless put away in the last 4 weeks', () => {
    const days = weeks(start, { bench: stuck, squat: stuck, row: stuck, curl: growing });
    expect(deloadDue(days, today, null)).toEqual(['bench', 'squat', 'row']);
    expect(deloadDue(days, today, addDays(today, -10))).toBeNull();
    expect(deloadDue(days, today, addDays(today, -28))).toHaveLength(3);
    const two = weeks(start, { bench: stuck, squat: stuck, row: growing });
    expect(deloadDue(two, today, null)).toBeNull();
  });

  it('ignores lifts not done in the last 3 weeks', () => {
    const days = weeks(start, { bench: stuck });
    expect(stalledExercises(days, addDays(today, 30))).toEqual([]);
  });
});
