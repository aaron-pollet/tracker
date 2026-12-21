import { addDays, diffDays, fmtShort } from './dates';
import { mean, totals } from './day-math';
import { Days } from './day.model';
import { GOAL_W, KCAL_FLOOR, START, Target, targetFor, WEEKS } from './plan';
import { trendOn, weightTrend } from './trends';

/**
 * The adaptive calorie target: your real maintenance, from what you ate and how your weight trend moved over
 * the last weeks (energy balance: a kg of body weight is about 7,700 kcal), minus the deficit that reaches the
 * goal weight by the end of the plan at a safe pace.
 */

/** How the daily kcal target is set: the plan's fixed weekly numbers, or estimated from your own data. */
export type KcalMode = 'plan' | 'adaptive';

export const KCAL_MODES: { id: KcalMode; label: string }[] = [
  { id: 'plan', label: 'Plan' },
  { id: 'adaptive', label: 'Adaptive' },
];

export const isKcalMode = (v: unknown): v is KcalMode => v === 'plan' || v === 'adaptive';

/** Days looked back on (today, still being eaten, isn't one of them). */
export const ADAPT_DAYS = 21;
/** Days in that window with food logged before the estimate means anything. */
export const MIN_FOOD_DAYS = 14;
/** Weigh-ins in that window the trend needs. */
export const MIN_WEIGH_INS = 6;
/** A day with less logged than this was only partly logged: it would make maintenance look low. */
const FULL_DAY_KCAL = 1000;
const KCAL_PER_KG = 7700;
/** Losing more than 1% of body weight a week costs muscle. */
const MAX_WEEKLY_LOSS_SHARE = 0.01;
/** Targets are rounded to this many kcal: the estimate isn't more precise than that. */
const ROUND_TO = 50;
/** The day the plan should reach the goal weight. */
export const GOAL_DATE = addDays(START, WEEKS * 7);

/** Why the target was held back from the pace the goal asks for. */
export type AdaptiveLimit = 'floor' | 'pace' | null;

/** The estimate, or how far it is from having enough data. */
export type Adaptive =
  | { ready: false; foodDays: number; weighIns: number }
  | {
      ready: true;
      kcal: number;
      maintenance: number;
      /** kg a week the target aims to lose; 0 at or past the goal. */
      lossPerWeek: number;
      /** The weight trend now (kg). */
      trend: number;
      limit: AdaptiveLimit;
    };

/** The adaptive target as of `today`, from the ADAPT_DAYS days before it. */
export function adaptiveTarget(days: Days, today: string): Adaptive {
  const end = addDays(today, -1);
  const start = addDays(today, -ADAPT_DAYS - 1);
  const window = Array.from({ length: ADAPT_DAYS }, (_, i) => days[addDays(end, -i)]);
  const eaten = window
    .filter((d) => !!d)
    .map((d) => totals(d.foods).kcal)
    .filter((kcal) => kcal >= FULL_DAY_KCAL);
  const weighIns = window.filter((d) => d?.weight != null).length;
  const line = weightTrend(days);
  const from = trendOn(line, start);
  const to = trendOn(line, end);
  const avgKcal = mean(eaten);
  if (eaten.length < MIN_FOOD_DAYS || weighIns < MIN_WEIGH_INS || from === null || to === null) {
    return { ready: false, foodDays: eaten.length, weighIns };
  }
  const maintenance = avgKcal! - ((to - from) * KCAL_PER_KG) / ADAPT_DAYS;
  return {
    ready: true,
    maintenance: roundKcal(maintenance),
    trend: to,
    ...towardsGoal(maintenance, to, today),
  };
}

/** The target that loses what's left by GOAL_DATE, no faster than is safe and never under the floor. */
function towardsGoal(maintenance: number, trend: number, today: string) {
  const weeksLeft = diffDays(GOAL_DATE, today) / 7;
  const needed = weeksLeft > 0 ? Math.max(0, (trend - GOAL_W) / weeksLeft) : 0;
  const safe = trend * MAX_WEEKLY_LOSS_SHARE;
  const lossPerWeek = Math.min(needed, safe);
  const raw = maintenance - (lossPerWeek * KCAL_PER_KG) / 7;
  let limit: AdaptiveLimit = needed > safe ? 'pace' : null;
  if (raw < KCAL_FLOOR) limit = 'floor';
  return {
    kcal: Math.max(KCAL_FLOOR, roundKcal(raw)),
    lossPerWeek: Math.round(lossPerWeek * 100) / 100,
    limit,
  };
}

const roundKcal = (kcal: number) => Math.round(kcal / ROUND_TO) * ROUND_TO;

/**
 * The targets for a date. In adaptive mode, today and later use the estimate once there's enough data; past days
 * keep the plan's numbers (what you aimed for then).
 */
export function targetOn(date: string, today: string, mode: KcalMode, adaptive: Adaptive): Target {
  const plan = targetFor(date);
  if (mode !== 'adaptive' || !adaptive.ready || date < today) return plan;
  return { ...plan, kcal: adaptive.kcal };
}

/** Why the target isn't the one the goal's pace would give. */
const LIMIT_TEXT: Record<Exclude<AdaptiveLimit, null>, string> = {
  floor: ` It stays at the ${KCAL_FLOOR.toLocaleString('en-GB')} kcal floor, so expect slower progress.`,
  pace: ' That is capped at 1% of your weight a week, so the goal will take longer.',
};

/** One line on what the adaptive estimate says, or what it still needs. */
export function adaptiveSummary(a: Adaptive): string {
  if (!a.ready) {
    return (
      `Needs more data from the last ${ADAPT_DAYS} days: ${a.foodDays} of ${MIN_FOOD_DAYS} days with ` +
      `food logged, ${a.weighIns} of ${MIN_WEIGH_INS} weigh-ins. The plan's target is used meanwhile.`
    );
  }
  const maintain = `You maintain on about ${a.maintenance.toLocaleString('en-GB')} kcal.`;
  if (a.lossPerWeek === 0) return `${maintain} You're at your goal: eat at maintenance.`;
  const pace =
    ` Losing ${a.lossPerWeek.toFixed(1)} kg a week reaches ${GOAL_W} kg by ${fmtShort(GOAL_DATE)}` +
    ` at ${a.kcal.toLocaleString('en-GB')} kcal.`;
  return maintain + pace + (a.limit ? LIMIT_TEXT[a.limit] : '');
}
