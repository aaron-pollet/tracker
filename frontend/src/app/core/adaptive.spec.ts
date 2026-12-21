import {
  ADAPT_DAYS,
  adaptiveSummary,
  adaptiveTarget,
  GOAL_DATE,
  isKcalMode,
  MIN_FOOD_DAYS,
  targetOn,
} from './adaptive';
import { addDays } from './dates';
import { Days, emptyDay } from './day.model';
import { KCAL_FLOOR, START, targetFor } from './plan';

/** `n` days before `today`, eating `kcal` and weighing `weight(i)` (i = days ago, from 1). */
function history(
  today: string,
  n: number,
  kcal: number,
  weight: (daysAgo: number) => number | null,
): Days {
  const days: Days = {};
  for (let i = 1; i <= n; i++) {
    const date = addDays(today, -i);
    days[date] = {
      ...emptyDay(date),
      weight: weight(i),
      foods: kcal ? [{ name: 'Cronometer', kcal, p: 150, c: 200, f: 70, imported: true }] : [],
    };
  }
  return days;
}

describe('adaptive kcal target', () => {
  // Week 11 of the plan: 19 weeks (133 days) left to reach 82.8 kg.
  const today = addDays(START, 70);

  it('reads a steady weight as eating at maintenance', () => {
    const a = adaptiveTarget(
      history(today, 30, 2400, () => 100),
      today,
    );
    expect(a.ready).toBe(true);
    if (!a.ready) return;
    expect(a.maintenance).toBe(2400);
    expect(a.trend).toBe(100);
    // (100 - 82.8) / 19 weeks = 0.91 kg/week ≈ 996 kcal a day under maintenance: below the floor.
    expect(a.lossPerWeek).toBe(0.91);
    expect(a.kcal).toBe(KCAL_FLOOR);
    expect(a.limit).toBe('floor');
  });

  it('sets the deficit that reaches the goal by the end of the plan', () => {
    const a = adaptiveTarget(
      history(today, 30, 3000, () => 100),
      today,
    );
    expect(a.ready && a.kcal).toBe(2000); // 3000 - 996, rounded to 50
    expect(a.ready && a.limit).toBeNull();
  });

  it('counts the weight being lost as eating under maintenance', () => {
    // 0.1 kg a day down: about 770 kcal a day under maintenance (less while the smoothed trend catches up).
    const a = adaptiveTarget(
      history(today, 60, 2000, (i) => 100 + 0.1 * i),
      today,
    );
    expect(a.ready).toBe(true);
    if (!a.ready) return;
    expect(a.maintenance).toBeGreaterThan(2400);
    expect(a.maintenance).toBeLessThan(2850);
  });

  it('never asks to lose more than 1% of body weight a week', () => {
    const late = addDays(GOAL_DATE, -14); // 2 weeks left, 17 kg to go
    const a = adaptiveTarget(
      history(late, 30, 4000, () => 100),
      late,
    );
    expect(a.ready && a.lossPerWeek).toBe(1);
    expect(a.ready && a.kcal).toBe(2900); // 4000 - 1100
    expect(a.ready && a.limit).toBe('pace');
  });

  it('is maintenance at the goal weight or after the plan', () => {
    const atGoal = adaptiveTarget(
      history(today, 30, 2500, () => 82),
      today,
    );
    expect(atGoal.ready && atGoal.kcal).toBe(2500);
    const after = addDays(GOAL_DATE, 7);
    const done = adaptiveTarget(
      history(after, 30, 2500, () => 90),
      after,
    );
    expect(done.ready && done.kcal).toBe(2500);
  });

  it('waits for enough food days and weigh-ins', () => {
    const fewFood = adaptiveTarget(
      history(today, MIN_FOOD_DAYS - 1, 2400, () => 100),
      today,
    );
    expect(fewFood).toEqual({ ready: false, foodDays: MIN_FOOD_DAYS - 1, weighIns: 13 });
    const noWeight = adaptiveTarget(
      history(today, 30, 2400, () => null),
      today,
    );
    expect(noWeight.ready).toBe(false);
    // Weigh-ins only every few days: not enough for the trend.
    const sparse = adaptiveTarget(
      history(today, 30, 2400, (i) => (i % 5 ? null : 100)),
      today,
    );
    expect(sparse.ready).toBe(false);
  });

  it('leaves out partly logged days and today', () => {
    const days = history(today, 30, 2400, () => 100);
    days[addDays(today, -1)].foods = [{ name: 'Snack', kcal: 300, p: 0, c: 0, f: 0 }];
    days[today] = { ...emptyDay(today), foods: [{ name: 'Lunch', kcal: 9000, p: 0, c: 0, f: 0 }] };
    const a = adaptiveTarget(days, today);
    expect(a.ready && a.maintenance).toBe(2400);
    expect(ADAPT_DAYS).toBeGreaterThanOrEqual(MIN_FOOD_DAYS);
  });

  it('applies to today and later in adaptive mode, keeping the plan for past days', () => {
    const a = adaptiveTarget(
      history(today, 30, 3000, () => 100),
      today,
    );
    expect(targetOn(today, today, 'adaptive', a).kcal).toBe(2000);
    expect(targetOn(addDays(today, 3), today, 'adaptive', a).kcal).toBe(2000);
    expect(targetOn(addDays(today, -1), today, 'adaptive', a)).toEqual(
      targetFor(addDays(today, -1)),
    );
    expect(targetOn(today, today, 'plan', a)).toEqual(targetFor(today));
    const waiting = adaptiveTarget({}, today);
    expect(targetOn(today, today, 'adaptive', waiting)).toEqual(targetFor(today));
  });

  it('sums the estimate up in one line', () => {
    const ok = adaptiveTarget(
      history(today, 30, 3000, () => 100),
      today,
    );
    expect(adaptiveSummary(ok)).toContain('maintain on about 3,000 kcal');
    expect(adaptiveSummary(ok)).toContain('at 2,000 kcal');
    const floor = adaptiveTarget(
      history(today, 30, 2400, () => 100),
      today,
    );
    expect(adaptiveSummary(floor)).toContain('1,800 kcal floor');
    expect(adaptiveSummary(adaptiveTarget({}, today))).toContain('0 of 14 days');
    const atGoal = adaptiveTarget(
      history(today, 30, 2500, () => 82),
      today,
    );
    expect(adaptiveSummary(atGoal)).toContain('at your goal');
  });

  it('knows the modes', () => {
    expect(isKcalMode('adaptive')).toBe(true);
    expect(isKcalMode('guess')).toBe(false);
  });
});
