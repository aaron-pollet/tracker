import { ChartSeries, ChartSpec, ChartValue } from './chart';
import { addDays, diffDays, startOfMonth, startOfWeek } from './dates';
import { mean, totals, workoutDone } from './day-math';
import { Day, Days } from './day.model';
import { sessionOf } from './exercise-history';
import { EXPECTED, GOAL_W, PROTEIN_FLOOR, START, targetFor } from './plan';

/**
 * Trends over time: the smoothed weight trend, and any daily number (weight, kcal, protein, training)
 * grouped by day, week or month, ready to chart.
 */

/** How much each weigh-in moves the trend (per day): small, so water swings barely show. */
const TREND_ALPHA = 0.1;

/**
 * The weight trend: an exponentially smoothed average of the weigh-ins (as Happy Scale and MacroFactor do).
 * A gap of several days lets the next weigh-in count as much as the days it stands for.
 */
export function weightTrend(days: Days): ChartValue[] {
  const dates = Object.keys(days)
    .filter((k) => days[k].weight != null)
    .sort();
  const out: ChartValue[] = [];
  let trend: number | null = null;
  let prev = '';
  for (const date of dates) {
    const w = days[date].weight!;
    if (trend === null) {
      trend = w;
    } else {
      const alpha = 1 - (1 - TREND_ALPHA) ** Math.max(1, diffDays(date, prev));
      trend += alpha * (w - trend);
    }
    prev = date;
    out.push({ date, value: Math.round(trend * 100) / 100 });
  }
  return out;
}

/** The trend on `date` (its last value on or before it), or null before the first weigh-in. */
export function trendOn(trend: ChartValue[], date: string): number | null {
  let v: number | null = null;
  for (const p of trend) {
    if (p.date > date) break;
    v = p.value;
  }
  return v;
}

export type Grain = 'day' | 'week' | 'month';
export type TrendMetric = 'weight' | 'kcal' | 'protein' | 'volume' | 'workouts';

export const GRAINS: { id: Grain; label: string; days: number }[] = [
  { id: 'day', label: 'Daily', days: 1 },
  { id: 'week', label: 'Weekly', days: 7 },
  { id: 'month', label: 'Monthly', days: 30 },
];

/** A metric: its label and unit, how a day yields a value, and whether groups add up or average. */
interface MetricDef {
  label: string;
  unit: string;
  value: (d: Day) => number | null;
  sum: boolean;
}

const dayVolume = (d: Day) => {
  if (!d.workout) return null;
  const v = Object.values(d.workout.sets).reduce(
    (t, sets) => t + (sessionOf(d.date, sets)?.volume ?? 0),
    0,
  );
  return v > 0 ? v : null;
};

export const TREND_METRICS: Record<TrendMetric, MetricDef> = {
  weight: { label: 'Weight', unit: 'kg', value: (d) => d.weight, sum: false },
  kcal: {
    label: 'Calories',
    unit: 'kcal',
    value: (d) => (d.foods.length ? totals(d.foods).kcal : null),
    sum: false,
  },
  protein: {
    label: 'Protein',
    unit: 'g',
    value: (d) => (d.foods.length ? totals(d.foods).p : null),
    sum: false,
  },
  volume: { label: 'Volume', unit: 'kg', value: dayVolume, sum: true },
  workouts: { label: 'Workouts', unit: '', value: (d) => (workoutDone(d) ? 1 : null), sum: true },
};

/** The date a value is filed under: the day itself, its week's Monday, or its month's first day. */
const bucketOf: Record<Grain, (s: string) => string> = {
  day: (s) => s,
  week: startOfWeek,
  month: startOfMonth,
};

/** The metric's values between `from` and `to`, one per day, week or month (averaged or summed). */
export function grouped(
  days: Days,
  metric: TrendMetric,
  grain: Grain,
  from: string,
  to: string,
): ChartValue[] {
  const def = TREND_METRICS[metric];
  const groups = new Map<string, number[]>();
  for (const [date, d] of Object.entries(days)) {
    if (date < from || date > to) continue;
    const v = def.value(d);
    if (v === null) continue;
    const key = bucketOf[grain](date);
    groups.set(key, [...(groups.get(key) ?? []), v]);
  }
  return [...groups]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, vs]) => ({
      date,
      value: Math.round((def.sum ? vs.reduce((a, b) => a + b, 0) : mean(vs)!) * 10) / 10,
    }));
}

/** The plan's expected weight, one point per plan week. */
const planLine = (): ChartValue[] =>
  EXPECTED.map((value, i) => ({ date: addDays(START, i * 7), value }));

/** What the Trends chart draws for a metric, grain and window; `kcalTarget` is the target line (plan's if absent). */
export function trendSpec(
  days: Days,
  metric: TrendMetric,
  grain: Grain,
  window: { from: string; to: string; kcalTarget?: number },
): ChartSpec {
  const { from, to } = window;
  // Grouped bars start at their week or month, which can be before `from`.
  const start = bucketOf[grain](from);
  const values = grouped(days, metric, grain, start, to);
  const barDays = GRAINS.find((g) => g.id === grain)!.days;
  if (metric === 'weight') {
    const own: ChartSeries[] =
      grain === 'day'
        ? [
            { style: 'dots', values },
            { style: 'line', values: weightTrend(days) },
          ]
        : [{ style: 'line', values }];
    return {
      from: start,
      to,
      series: [{ style: 'line', muted: true, values: planLine() }, ...own],
      reference: { value: GOAL_W, label: `goal ${GOAL_W}` },
    };
  }
  return {
    from: start,
    to: grain === 'day' ? to : addDays(to, barDays - 1),
    fromZero: true,
    series: [{ style: 'bars', barDays, values }],
    reference: referenceFor(metric, window.kcalTarget ?? targetFor(to).kcal),
  };
}

/** The target line: today's kcal target, or the protein floor. */
function referenceFor(metric: TrendMetric, kcal: number): ChartSpec['reference'] {
  if (metric === 'kcal') return { value: kcal, label: `target ${kcal}` };
  if (metric === 'protein') return { value: PROTEIN_FLOOR, label: `min ${PROTEIN_FLOOR} g` };
  return null;
}
