import { emptyDay } from './day.model';
import {
  KCAL,
  MAINT_AFTER,
  macrosFor,
  PROTEIN_FLOOR,
  proteinLow,
  proteinStatus,
  START,
  START_W,
  weightStatus,
} from './plan';
import { overall, weekRows } from './plan-progress';

describe('plan rules', () => {
  it('has macros for every weekly target and maintenance', () => {
    for (const kcal of [...KCAL, MAINT_AFTER]) {
      const m = macrosFor(kcal);
      expect(m.protein * 4 + m.carbs * 4 + m.fat * 9).toBeCloseTo(kcal, -2);
    }
  });

  it('fills any other target with carbs around the nearest plan protein and fat', () => {
    expect(macrosFor(2400)).toEqual({ protein: 180, fat: 80, carbs: 240 }); // nearest: 2600
    expect(macrosFor(1750)).toEqual({ protein: 180, fat: 65, carbs: 111 }); // nearest: 1800
  });

  it('colours a 7-day average against the plan', () => {
    expect(weightStatus(100, 100.6)).toBe('good'); // ahead
    expect(weightStatus(101.1, 100.6)).toBe('good'); // 0.5 over
    expect(weightStatus(101.5, 100.6)).toBe('warn');
    expect(weightStatus(102.2, 100.6)).toBe('bad');
  });

  it('nudges about protein only once most of the day is eaten', () => {
    expect(proteinStatus(PROTEIN_FLOOR)).toBe('good');
    expect(proteinStatus(PROTEIN_FLOOR - 1)).toBe('warn');
    expect(proteinLow({ kcal: 500, p: 20 }, 1950)).toBe(false);
    expect(proteinLow({ kcal: 1600, p: 100 }, 1950)).toBe(true);
    expect(proteinLow({ kcal: 1600, p: 160 }, 1950)).toBe(false);
  });
});

describe('plan progress', () => {
  const day = (date: string, weight: number) => ({ ...emptyDay(date), weight });

  it('starts at the plan start weight, then follows the latest 7-day average', () => {
    expect(overall({})).toMatchObject({ now: START_W, lost: 0, pct: 0 });
    const o = overall({
      '2026-12-14': day('2026-12-14', 104),
      '2026-12-15': day('2026-12-15', 103),
    });
    expect(o.now).toBe(103.5);
    expect(o.lost).toBeCloseTo(1.5);
    expect(o.pct).toBeGreaterThan(0);
  });

  it('sums each plan week, newest first', () => {
    const days = {
      [START]: {
        ...day(START, 105.2),
        tennis: true,
        foods: [{ name: 'Oats', kcal: 1900, p: 150, c: 0, f: 0 }],
        workout: { split: 'gzclp', type: 'd1', sets: { squat: [{ kg: 80, reps: 5 }] } },
      },
      '2026-12-15': day('2026-12-15', 104.0),
    };
    const rows = weekRows(days, '2026-12-16');
    expect(rows.map((r) => r.week)).toEqual([2, 1]);
    expect(rows[1]).toMatchObject({
      start: '7 Dec',
      avg: 105.2,
      avgStatus: 'good',
      kcal: 1900,
      target: KCAL[0],
      protein: 150,
      proteinStatus: 'good',
      lifts: 1,
      tennis: 1,
    });
    expect(rows[0]).toMatchObject({ avg: 104, kcal: null, protein: null, proteinStatus: null });
  });

  it('shows week 1 before the plan starts', () => {
    expect(weekRows({}, '2026-11-01').map((r) => r.week)).toEqual([1]);
  });
});
