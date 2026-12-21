import { ChartValue } from './chart';
import { addDays, fromStr } from './dates';
import { mean, totals, workoutDone } from './day-math';
import { Days } from './day.model';
import { PlanStatus, PROTEIN_FLOOR, targetFor, weekIdx, weightStatus } from './plan';
import { trendOn, weightTrend } from './trends';

/**
 * The weekly check-in: the last 7 days against the 7 before, and what to change. The advice follows the
 * plan's "If you're off track" rules.
 */

/** Weigh-ins needed in a week for the trend to say much. */
export const MIN_WEIGH_INS = 3;
/** Losing faster than this (kg/week) after the first two weeks costs muscle: eat a bit more. */
const FAST_LOSS_KG = 1.2;
/** Plan weeks (from 0) before a fast loss counts: the first weeks drop water. */
const SETTLE_WEEKS = 2;
/** Averaging more than this over the kcal target is worth saying. */
const KCAL_OVER = 150;

export interface CheckIn {
  /** The 7 days looked at, oldest first. */
  from: string;
  to: string;
  weighIns: number;
  /** Trend now and its change over the week (negative = lost); null without weigh-ins. */
  trend: number | null;
  change: number | null;
  /** What the plan expected the week's change to be. */
  planned: number;
  kcal: number | null;
  kcalTarget: number;
  protein: number | null;
  workouts: number;
  tennis: number;
  status: PlanStatus;
  /** What to do, most important first. */
  advice: string[];
}

/** The check-in for the 7 days ending on `today`, against today's kcal target (the plan's unless given). */
export function weeklyCheckIn(
  days: Days,
  today: string,
  kcalTarget = targetFor(today).kcal,
): CheckIn {
  const from = addDays(today, -6);
  const week = Array.from({ length: 7 }, (_, i) => days[addDays(from, i)]).filter((d) => !!d);
  const fed = week.filter((d) => d.foods.length).map((d) => totals(d.foods));
  const trendLine = weightTrend(days);
  const trend = trendOn(trendLine, today);
  const before = trendOn(trendLine, addDays(today, -7));
  const t = targetFor(today);
  const lastWeek = targetFor(addDays(today, -7));
  const check: CheckIn = {
    from,
    to: today,
    weighIns: week.filter((d) => d.weight != null).length,
    trend,
    change: trend !== null && before !== null ? Math.round((trend - before) * 10) / 10 : null,
    planned: Math.round((t.expected - lastWeek.expected) * 10) / 10,
    kcal: mean(fed.map((x) => x.kcal)),
    kcalTarget,
    protein: mean(fed.map((x) => x.p)),
    workouts: week.filter(workoutDone).length,
    tennis: week.filter((d) => d.tennis).length,
    status: 'good',
    advice: [],
  };
  return { ...check, ...verdict(check, trendLine, today) };
}

/** Status and advice for a check-in. */
function verdict(
  c: CheckIn,
  trendLine: ChartValue[],
  today: string,
): Pick<CheckIn, 'status' | 'advice'> {
  const advice: string[] = [];
  let status: PlanStatus = 'good';
  const flag = (s: PlanStatus, text: string) => {
    if (s === 'bad' || status === 'good') status = s;
    advice.push(text);
  };

  if (c.weighIns < MIN_WEIGH_INS) {
    flag(
      'warn',
      `Weigh in at least ${MIN_WEIGH_INS} mornings a week so the trend means something.`,
    );
  } else if (c.change !== null && -c.change > FAST_LOSS_KG && weekIdx(today) >= SETTLE_WEEKS) {
    flag(
      'warn',
      `Losing fast (${-c.change} kg this week): eat 150–200 kcal a day more to keep your muscle.`,
    );
  } else if (behindTwoWeeks(trendLine, today)) {
    flag(
      'bad',
      'Behind the plan two weeks running: check your tracking first, then add ~2,000 steps a day or eat 100–150 kcal less (never under 1,800).',
    );
  }
  if (c.kcal !== null && c.kcal > c.kcalTarget + KCAL_OVER) {
    flag(
      'warn',
      `You averaged ${Math.round(c.kcal)} kcal against ${c.kcalTarget}: tighten up the logging.`,
    );
  }
  if (c.protein !== null && c.protein < PROTEIN_FLOOR) {
    flag(
      'warn',
      `Protein averaged ${Math.round(c.protein)} g: get at least ${PROTEIN_FLOOR} g a day.`,
    );
  }
  if (!advice.length) advice.push('On track: keep doing what you did this week.');
  return { status, advice };
}

/** The trend was over the plan's warning line now and a week ago. */
function behindTwoWeeks(trendLine: ChartValue[], today: string): boolean {
  return [today, addDays(today, -7)].every((date) => {
    const v = trendOn(trendLine, date);
    return v !== null && weightStatus(v, targetFor(date).expected) === 'bad';
  });
}

/** Sunday: the week is in, so the Today tab points to the check-in. */
const CHECK_IN_WEEKDAY = 0;

/** Whether the Today tab should point to the weekly check-in on this date. */
export const isCheckInDay = (s: string) => fromStr(s).getDay() === CHECK_IN_WEEKDAY;
