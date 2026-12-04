import { addDays, diffDays, fromStr, toStr } from './dates';
import { avgWeight, lastSets, recentFoods, suggestType, totals } from './day-math';
import { Days, emptyDay, hasData, normalizeDay } from './day.model';
import { GOAL_W, KCAL, MAINT_AFTER, targetFor } from './plan';

const day = (date: string, patch: Partial<ReturnType<typeof emptyDay>> = {}) => ({ ...emptyDay(date), ...patch });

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
    expect(targetFor(addDays('2026-12-07', 29 * 7))).toMatchObject({ done: true, kcal: MAINT_AFTER, expected: GOAL_W });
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

  it('alternates workouts and finds the last session per exercise', () => {
    const days: Days = {
      '2026-12-08': day('2026-12-08', { workout: { type: 'A', sets: { squat: [{ kg: 80, reps: 8 }] } } }),
      '2026-12-10': day('2026-12-10', { workout: { type: 'B', sets: {} } }),
      '2026-12-12': day('2026-12-12', { workout: { type: 'A', sets: { squat: [{ kg: null, reps: null }] } } }),
    };
    expect(suggestType({}, '2026-12-08')).toBe('A');
    expect(suggestType(days, '2026-12-11')).toBe('A');
    expect(suggestType(days, '2026-12-13')).toBe('B');
    // the 12th has only empty sets, so the 8th is the last real squat session
    expect(lastSets(days, '2026-12-14', 'A', 'squat')?.date).toBe('2026-12-08');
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
      workout: { type: 'A', sets: { squat: [{ kg: 80, reps: null }] } },
    });
  });

  it('rejects bad dates and drops invalid workouts and weights', () => {
    expect(normalizeDay({ date: 'yesterday' })).toBeNull();
    expect(normalizeDay({ date: '2026-12-07', weight: 5, workout: { type: 'C' } })).toMatchObject({
      weight: null,
      workout: null,
    });
  });

  it('knows when a day has data', () => {
    expect(hasData(emptyDay('2026-12-07'))).toBe(false);
    expect(hasData(day('2026-12-07', { tennis: true }))).toBe(true);
  });
});
