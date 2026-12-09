import { addDays } from './dates';
import { Day, Days, emptyDay } from './day.model';
import { isCheckInDay, weeklyCheckIn } from './check-in';
import { START } from './plan';

const food = (kcal: number, p: number) => [{ name: 'x', kcal, p, c: 0, f: 0 }];

/** Two weeks of daily weigh-ins from `start`, losing `perDay` kg a day, eating `kcal`/`p` every day. */
function log(start: string, from: number, perDay: number, kcal = 1900, p = 180): Days {
  const out: Days = {};
  for (let i = 0; i < 14; i++) {
    const date = addDays(start, i);
    const d: Day = { ...emptyDay(date), weight: from - i * perDay, foods: food(kcal, p) };
    out[date] = d;
  }
  return out;
}

describe('weekly check-in', () => {
  it('says on track when the week matches the plan', () => {
    const today = addDays(START, 13);
    const c = weeklyCheckIn(log(START, 105, 0.13), today);
    expect(c.weighIns).toBe(7);
    expect(c.change).toBeLessThan(0);
    expect(c.kcal).toBe(1900);
    expect(c.status).toBe('good');
    expect(c.advice).toEqual(['On track: keep doing what you did this week.']);
  });

  it('asks for more weigh-ins, more protein and tighter logging', () => {
    const today = addDays(START, 13);
    const days = log(START, 105, 0.13, 2300, 120);
    for (let i = 0; i < 5; i++) days[addDays(today, -i)].weight = null;
    const c = weeklyCheckIn(days, today);
    expect(c.status).toBe('warn');
    expect(c.advice[0]).toMatch(/^Weigh in at least 3/);
    expect(c.advice.some((a) => a.startsWith('You averaged 2300 kcal'))).toBe(true);
    expect(c.advice.some((a) => a.startsWith('Protein averaged 120 g'))).toBe(true);
  });

  it('says to eat more when losing fast after the first two weeks', () => {
    const start = addDays(START, 21);
    const c = weeklyCheckIn(log(start, 102, 0.4), addDays(start, 13));
    expect(c.advice[0]).toMatch(/^Losing fast/);
  });

  it('flags two weeks behind the plan', () => {
    const c = weeklyCheckIn(log(START, 108, 0), addDays(START, 13));
    expect(c.status).toBe('bad');
    expect(c.advice[0]).toMatch(/^Behind the plan two weeks running/);
  });

  it('points to the check-in on Sundays', () => {
    expect(isCheckInDay('2026-12-13')).toBe(true);
    expect(isCheckInDay('2026-12-14')).toBe(false);
  });
});
