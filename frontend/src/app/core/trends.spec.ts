import { addDays, startOfMonth, startOfWeek } from './dates';
import { Day, Days, emptyDay } from './day.model';
import { grouped, trendOn, trendSpec, weightTrend } from './trends';

const days = (entries: [string, Partial<Day>][]): Days =>
  Object.fromEntries(entries.map(([date, p]) => [date, { ...emptyDay(date), ...p }]));

describe('weight trend', () => {
  it('smooths weigh-ins: one high day barely moves it', () => {
    const t = weightTrend(
      days([
        ['2026-01-01', { weight: 100 }],
        ['2026-01-02', { weight: 100 }],
        ['2026-01-03', { weight: 102 }],
      ]),
    );
    expect(t.map((x) => x.value)).toEqual([100, 100, 100.2]);
  });

  it('lets a weigh-in after a gap count for the days it stands for', () => {
    const t = weightTrend(
      days([
        ['2026-01-01', { weight: 100 }],
        ['2026-01-11', { weight: 98 }],
      ]),
    );
    expect(t[1].value).toBeCloseTo(98.7, 1);
    expect(trendOn(t, '2026-01-05')).toBe(100);
    expect(trendOn(t, '2025-12-31')).toBeNull();
  });
});

describe('grouping by day, week and month', () => {
  const food = (kcal: number) => [{ name: 'x', kcal, p: kcal / 10, c: 0, f: 0 }];
  const log = days([
    ['2026-01-05', { weight: 100, foods: food(2000) }], // Monday
    ['2026-01-07', { weight: 99, foods: food(1800) }],
    ['2026-01-12', { weight: 98 }],
  ]);

  it('finds the Monday and the first of the month', () => {
    expect(startOfWeek('2026-01-11')).toBe('2026-01-05');
    expect(startOfWeek('2026-01-05')).toBe('2026-01-05');
    expect(startOfMonth('2026-01-31')).toBe('2026-01-01');
  });

  it('averages weight and kcal per week, and counts workouts', () => {
    expect(grouped(log, 'weight', 'week', '2026-01-01', '2026-01-31')).toEqual([
      { date: '2026-01-05', value: 99.5 },
      { date: '2026-01-12', value: 98 },
    ]);
    expect(grouped(log, 'kcal', 'month', '2026-01-01', '2026-01-31')).toEqual([
      { date: '2026-01-01', value: 1900 },
    ]);
    expect(grouped(log, 'kcal', 'day', '2026-01-06', '2026-01-31')).toEqual([
      { date: '2026-01-07', value: 1800 },
    ]);
  });

  it('charts daily weight as dots plus the trend, and kcal as bars against the target', () => {
    const w = trendSpec(log, 'weight', 'day', { from: '2026-01-01', to: '2026-01-31' });
    expect(w.series.map((s) => s.style)).toEqual(['line', 'dots', 'line']);
    expect(w.series[0].muted).toBe(true);
    const k = trendSpec(log, 'kcal', 'week', { from: '2026-01-07', to: '2026-01-31' });
    expect(k.from).toBe('2026-01-05');
    expect(k.to).toBe(addDays('2026-01-31', 6));
    expect(k.series[0]).toMatchObject({ style: 'bars', barDays: 7 });
    expect(k.reference?.label).toMatch(/^target /);
  });
});
