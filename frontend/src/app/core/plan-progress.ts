import { addDays, fmtShort } from './dates';
import { Days } from './day.model';
import { avgWeight, latestWeight, mean, totals, workoutDone } from './day-math';
import {
  EXPECTED,
  GOAL_W,
  KCAL,
  PlanStatus,
  proteinStatus,
  START,
  START_W,
  weekIdx,
  WEEKS,
  weightStatus,
} from './plan';

/** Where you are on the whole plan, by your latest 7-day average. */
export interface Overall {
  now: number;
  lost: number;
  toGo: number;
  /** Share of the planned loss done, 0–100. */
  pct: number;
}

/** Progress over the whole plan; before the first weigh-in it starts at the plan's start weight. */
export function overall(days: Days): Overall {
  const latest = latestWeight(days);
  const now = latest ? (avgWeight(days, latest.date) ?? latest.w) : START_W;
  const lost = START_W - now;
  return {
    now,
    lost,
    toGo: Math.max(0, now - GOAL_W),
    pct: Math.min(100, Math.max(0, (lost / (START_W - GOAL_W)) * 100)),
  };
}

/** One plan week as the "By week" table shows it; averages are null without data. */
export interface WeekRow {
  week: number;
  start: string;
  expected: number;
  avg: number | null;
  avgStatus: PlanStatus | null;
  kcal: number | null;
  target: number;
  protein: number | null;
  proteinStatus: PlanStatus | null;
  lifts: number;
  tennis: number;
}

/** Every plan week up to the one `today` is in, newest first. */
export function weekRows(days: Days, today: string): WeekRow[] {
  const last = Math.min(WEEKS - 1, Math.max(0, weekIdx(today)));
  const rows: WeekRow[] = [];
  for (let w = last; w >= 0; w--) rows.push(weekRow(days, w));
  return rows;
}

function weekRow(days: Days, w: number): WeekRow {
  const weights: number[] = [];
  const kcal: number[] = [];
  const protein: number[] = [];
  let lifts = 0;
  let tennis = 0;
  for (let i = 0; i < 7; i++) {
    const d = days[addDays(START, w * 7 + i)];
    if (!d) continue;
    if (d.weight != null) weights.push(d.weight);
    if (workoutDone(d)) lifts++;
    if (d.tennis) tennis++;
    if (d.foods.length) {
      const t = totals(d.foods);
      kcal.push(t.kcal);
      protein.push(t.p);
    }
  }
  const avg = mean(weights);
  const p = mean(protein);
  return {
    week: w + 1,
    start: fmtShort(addDays(START, w * 7)),
    expected: EXPECTED[w],
    avg,
    avgStatus: avg == null ? null : weightStatus(avg, EXPECTED[w]),
    kcal: mean(kcal),
    target: KCAL[w],
    protein: p,
    proteinStatus: p == null ? null : proteinStatus(p),
    lifts,
    tennis,
  };
}
