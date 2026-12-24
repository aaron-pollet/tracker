import { SetEntry } from './day.model';
import { workingSets } from './day-math';
import { baseId, foldText } from './exercises';

/**
 * Progressive overload: what to lift next time, from what you lifted.
 *
 * The default is double progression: stay at a weight and build reps inside the program's range; once every
 * working set reaches the top of the range, add the smallest jump the equipment allows and start again at the
 * bottom. Missing the bottom of the range twice in a row at the same weight means dropping ~10%.
 * Programs with their own scheme (Basic Beginner, GZCLP) use it instead. Warm-up sets never count.
 */

/** How an exercise is loaded, which decides how big a jump is. */
export type LoadKind =
  | 'barbellLower'
  | 'barbellUpper'
  | 'dumbbell'
  | 'machine'
  | 'legMachine'
  | 'isolation'
  | 'light'
  | 'bodyweight'
  | 'weighted'
  | 'assisted';

interface KindRule {
  /** The usual jump (kg); `small` is the gentler option. */
  step: number;
  small: number;
  /** How the exercise progresses, shown on its card. */
  tip: string;
}

const KINDS: Record<LoadKind, KindRule> = {
  barbellLower: {
    step: 5,
    small: 2.5,
    tip: 'Barbell, lower body: once every working set reaches the top of the range, add 5 kg (2.5 kg when 5 kg jumps start to stall).',
  },
  barbellUpper: {
    step: 2.5,
    small: 1.25,
    tip: 'Barbell, upper body: once every working set reaches the top of the range, add 2.5 kg (1.25 kg with small plates).',
  },
  dumbbell: {
    step: 2,
    small: 1,
    tip: 'Dumbbells: build reps until every set reaches the top of the range, then take the next pair up (usually +2 kg each) and start again at the bottom.',
  },
  machine: {
    step: 5,
    small: 2.5,
    tip: 'Machine or cable: once every set reaches the top of the range, move the pin one plate (about +5 kg).',
  },
  legMachine: {
    step: 10,
    small: 5,
    tip: 'Leg machine: once every set reaches the top of the range, add 10 kg (5 kg if that is too big a jump).',
  },
  isolation: {
    step: 2.5,
    small: 1.25,
    tip: 'Small muscle: add reps first; once every set reaches the top of the range, add the smallest step (2.5 kg or the next pin).',
  },
  light: {
    step: 1.25,
    small: 1.25,
    tip: 'Go light and slow: add reps first, then the smallest plate (+1.25 kg).',
  },
  bodyweight: {
    step: 2.5,
    small: 2.5,
    tip: 'Bodyweight: add reps until every set reaches the top of the range, then add 2.5 kg (belt, vest or a held plate) or a harder variation.',
  },
  weighted: {
    step: 2.5,
    small: 1.25,
    tip: 'Weighted bodyweight: once every set reaches the top of the range, add 2.5 kg to the belt.',
  },
  assisted: {
    step: 5,
    small: 2.5,
    tip: 'Assisted: the weight is the help you get. Once every set reaches the top of the range, take 5 kg less help; at zero, move on to the real thing.',
  },
};

/** The usual jump (kg) for each kind of exercise. */
export const KIND_STEP = Object.fromEntries(
  Object.entries(KINDS).map(([kind, rule]) => [kind, rule.step]),
) as Record<LoadKind, number>;

/** Every exercise in the catalog, by how it is loaded. A test checks none is missing. */
const BY_KIND: Record<LoadKind, string[]> = {
  barbellLower: [
    'squat',
    'frontsquat',
    'smithsquat',
    'deadlift',
    'rdl',
    'trapbardl',
    'rackpull',
    'goodmorning',
    'hipthrust',
    'shrug',
    'trapbarshrug',
    'trapbarcarry',
    'smithcalf',
  ],
  barbellUpper: [
    'bench',
    'cgbench',
    'smithbench',
    'bbincline',
    'smithincline',
    'bbohp',
    'landminepress',
    'bbrow',
    'pendlay',
    'sealrow',
    'tbarrow',
    'hangclean',
    'bbcurl',
    'ezcurl',
    'preachercurl',
    'frenchpress',
    'skullcrusher',
    'uprightrow',
    'pullover',
  ],
  dumbbell: [
    'dbbench',
    'incline',
    'ohp',
    'dbohp',
    'arnold',
    'dbrow',
    'csrow',
    'gobletsquat',
    'hegoblet',
    'bss',
    'lunge',
    'revlunge',
    'splitsquat',
    'stepup',
    'dbrdl',
    'sldbrdl',
    'slhipthrust',
    'slcalf',
    'curl',
    'dbcurl',
    'inclinecurl',
    'hammercurl',
    'inclinehammer',
    'crosshammer',
    'ohtriext1',
    'dbohtriext',
    'lateralraise',
    'dbuprightrow',
    'reardelt',
    'dbfly',
    'inclinefly',
    'dbshrug',
    'suitcasecarry',
    'carry',
  ],
  machine: [
    'pulldown',
    'cgpulldown',
    'row',
    'machinerow',
    'machinepress',
    'machinedip',
    'inclinemachine',
    'machineohp',
    'calfraise',
    'seatedcalf',
  ],
  legMachine: ['legpress', 'hacksquat', 'legpresscalf'],
  isolation: [
    'sapulldown',
    'sacablerow',
    'legext',
    'legcurl',
    'seatedlegcurl',
    'cablecurl',
    'ropehammer',
    'pushdown',
    'tripushdown',
    'ohtriext',
    'lateral',
    'machinelateral',
    'facepull',
    'reversepecdeck',
    'cablereardelt',
    'cablefly',
    'pecdeck',
    'cablecrunch',
    'pullthrough',
  ],
  light: ['neckcurl', 'neckext', 'necklateral'],
  bodyweight: [
    'bwpullup',
    'chinup',
    'negpullup',
    'revrow',
    'dips',
    'pushup',
    'deficitpushup',
    'diamondpushup',
    'sissysquat',
    'spanishsquat',
    'revnordic',
    'nordic',
    'ballcurl',
    'towelcurl',
    'hyperext',
    'hlr',
    'kneeraise',
    'sidekneeup',
    'abwheel',
    'declinecrunch',
    'plank',
    'deadbug',
    'captainsraise',
    'dipbarlegraise',
  ],
  weighted: ['wpullup', 'wchinup', 'wpushup'],
  assisted: ['pullup'],
};

const KIND_OF: Record<string, LoadKind> = Object.fromEntries(
  Object.entries(BY_KIND).flatMap(([kind, ids]) => ids.map((id) => [id, kind as LoadKind])),
);

/** For exercises you name yourself: the first hint in the name decides; anything else counts as small. */
const NAME_HINTS: [RegExp, LoadKind][] = [
  [/\bassisted\b/, 'assisted'],
  [/\bweighted\b/, 'weighted'],
  [/\bleg press\b|\bhack squat\b/, 'legMachine'],
  [/\bdb\b|dumbbell|kettlebell|\bkb\b|goblet/, 'dumbbell'],
  [/\bsquat|deadlift|\brdl\b|hip thrust|good morning/, 'barbellLower'],
  [/barbell|\bbb\b|\bez\b|landmine|smith|\bbench\b/, 'barbellUpper'],
  [/machine|pulldown/, 'machine'],
  [/cable|band|rope/, 'isolation'],
  [/push ?up|pull ?up|chin ?up|\bdips?\b|plank|crunch|leg raise/, 'bodyweight'],
];

/** How an exercise is loaded: from the catalog, or guessed from the name of one you added. */
export function loadKind(exerciseId: string, name: string): LoadKind {
  const known = KIND_OF[baseId(exerciseId)];
  if (known) return known;
  const text = foldText(name);
  return NAME_HINTS.find(([re]) => re.test(text))?.[1] ?? 'isolation';
}

/** Ids of every exercise with a known load kind (for tests). */
export const KNOWN_KIND_IDS = Object.keys(KIND_OF);

/** A program's rep target: "8–12", "10", "5+" (as many as you can, at least 5), "30–60 s", "30–40 m". */
export interface RepTarget {
  low: number;
  high: number;
  /** "5+": the last set goes as far as it can. */
  amrap: boolean;
  unit: 'reps' | 'seconds' | 'metres';
}

const TARGET = /^(\d+)\s*(?:[–-]\s*(\d+))?\s*(\+)?\s*(s|m)?$/;
const UNITS: Record<string, RepTarget['unit']> = { s: 'seconds', m: 'metres' };

/** Reads a rep target; null when there is none to progress against (e.g. "AMRAP" or nothing). */
export function parseTarget(reps: string): RepTarget | null {
  const m = TARGET.exec(reps.trim());
  if (!m) return null;
  const low = Number(m[1]);
  const high = m[2] ? Number(m[2]) : low;
  if (high < low) return null;
  return { low, high, amrap: !!m[3], unit: UNITS[m[4] ?? ''] ?? 'reps' };
}

/** "12–15 + 4–6 ×3": a set, then mini-sets (rest-pause). */
const REST_PAUSE = /^(.+?)\s*\+\s*(.+?)\s*[×x]\s*(\d+)$/;

/**
 * A target per set, in the order you do them: "5–6 / 6–7 / 7–8" (reverse pyramid, heaviest first),
 * "12–15 / 8–10 / 8–10" (pyramid, lightest first) or "12–15 + 4–6 ×3" (rest-pause: a set, then 3 mini-sets
 * at the same weight). Null for a single range like "8–12".
 */
export function parseSetTargets(reps: string): RepTarget[] | null {
  const rp = REST_PAUSE.exec(reps.trim());
  const parts = rp
    ? [rp[1], ...Array<string>(Number(rp[3])).fill(rp[2])]
    : reps.split('/').map((x) => x.trim());
  if (parts.length < 2) return null;
  const targets = parts.map(parseTarget);
  return targets.every((t) => t != null) ? (targets as RepTarget[]) : null;
}

/**
 * A pyramid that builds up ("12–15 / 8–10 / 8–10"): fewer reps later means heavier later, so the lightest
 * set is set 1. Reverse pyramids and rest-pause start with the heaviest set.
 */
function lightestFirst(reps: string, targets: RepTarget[]): boolean {
  return !REST_PAUSE.test(reps.trim()) && targets[0].high > targets[targets.length - 1].high;
}

/** One set's plan next time: its weight, the change (0: keep it and aim for `reps`). */
export interface SetStep {
  kg: number | null;
  add: number;
  reps: number;
}

/** What to do next time. */
export type Advice =
  | { action: 'add'; from: number; to: number; alt: number | null; eachSet: boolean }
  | { action: 'load' }
  | { action: 'reps'; weight: number | null; reps: number; lastSet: boolean }
  | { action: 'hold'; weight: number | null; reps: number }
  | { action: 'deload'; from: number; to: number }
  | { action: 'scheme'; text: string }
  | { action: 'perSet'; sets: SetStep[] };

/** Everything the advice depends on. Sessions are newest first and may include warm-ups. */
export interface ProgressionInput {
  split: string;
  exerciseId: string;
  name: string;
  /** The program's rep target and number of working sets for this exercise. */
  reps: string;
  sets: number;
  /** The session to judge, and the one before it (for "missed twice in a row"). */
  session: SetEntry[];
  previous: SetEntry[] | null;
}

/** Shares of a weight dropped when the range was missed twice in a row. */
const DELOAD = 0.1;
/** GZCLP's T3 rule: an "N+" target of at least this many reps is T3; add weight once the last set hits 25. */
const GZCLP_T3_MIN_REPS = 15;
const GZCLP_T3_GOAL = 25;
/** Basic Beginner: double the jump after this many reps on the last set; deload under this many in total. */
const BEGINNER_DOUBLE_AT = 10;
const BEGINNER_MIN_TOTAL = 15;

/** Rounded to the nearest multiple of `step`. */
const roundTo = (kg: number, step: number) => Math.round(kg / step) * step;

/** Two decimals at most, without trailing zeros: 62.5, 1.25, 60. */
export const fmtKg = (kg: number) => String(Math.round(kg * 100) / 100);

interface Done {
  reps: number[];
  top: number | null;
  sameWeight: boolean;
}

/** The working sets that have reps, with their heaviest weight (null when no weight was entered). */
function done(sets: SetEntry[]): Done | null {
  const w = workingSets(sets).filter((x) => x.reps != null);
  if (!w.length) return null;
  const weights = w.map((x) => x.kg).filter((kg): kg is number => kg != null);
  return {
    reps: w.map((x) => x.reps!),
    top: weights.length ? Math.max(...weights) : null,
    sameWeight: new Set(w.map((x) => x.kg)).size === 1,
  };
}

/** A heavier weight next time (less help, for assisted exercises). */
function heavier(kind: LoadKind, d: Done, jump?: number): Advice {
  const rule = KINDS[kind];
  if (d.top == null) return { action: 'load' };
  const step = jump ?? rule.step;
  if (kind === 'assisted') {
    if (d.top === 0) return { action: 'load' };
    return { action: 'add', from: d.top, to: Math.max(0, d.top - step), alt: null, eachSet: false };
  }
  const alt = jump == null && rule.small < rule.step ? d.top + rule.small : null;
  return { action: 'add', from: d.top, to: d.top + step, alt, eachSet: !d.sameWeight };
}

/** About 10% lighter (more help, for assisted exercises). */
function lighter(kind: LoadKind, top: number): Advice {
  const rule = KINDS[kind];
  const to = kind === 'assisted' ? top + rule.step : roundTo(top * (1 - DELOAD), rule.step);
  return { action: 'deload', from: top, to };
}

/** The session missed the bottom of the range at this weight. */
const missed = (d: Done | null, low: number, top: number | null) =>
  !!d && d.top === top && d.reps.some((r) => r < low);

/** Double progression over the program's rep range. */
function doubleProgression(
  kind: LoadKind,
  input: ProgressionInput,
  target: RepTarget,
): Advice | null {
  const d = done(input.session);
  if (!d) return null;
  const allSets = d.reps.length >= input.sets;
  if (allSets && d.reps.every((r) => r >= target.high)) return heavier(kind, d);
  if (d.reps.some((r) => r < target.low)) {
    const twice = d.top != null && missed(done(input.previous ?? []), target.low, d.top);
    return twice ? lighter(kind, d.top!) : { action: 'hold', weight: d.top, reps: target.low };
  }
  return { action: 'reps', weight: d.top, reps: target.high, lastSet: false };
}

/** Basic Beginner, 3×5+: add every session; double after 10+ on the last set; under 15 reps in total, deload. */
function basicBeginner(kind: LoadKind, input: ProgressionInput, target: RepTarget): Advice | null {
  const d = done(input.session);
  if (!d || d.top == null) return doubleProgression(kind, input, target);
  const lower = kind === 'barbellLower';
  const jump = lower ? 2.5 : 1.25;
  const total = d.reps.reduce((a, b) => a + b, 0);
  if (total < BEGINNER_MIN_TOTAL) return lighter(kind, d.top);
  if (d.reps.length < input.sets || d.reps.some((r) => r < target.low)) {
    return { action: 'hold', weight: d.top, reps: target.low };
  }
  return heavier(kind, d, d.reps.at(-1)! >= BEGINNER_DOUBLE_AT ? jump * 2 : jump);
}

/** GZCLP tiers: T1 5×3+, T2 3×10, T3 3×15+ (add weight at 25 on the last set). */
function gzclp(kind: LoadKind, input: ProgressionInput, target: RepTarget): Advice | null {
  const d = done(input.session);
  if (!d) return null;
  const at = d.top == null ? 'the same weight' : `${fmtKg(d.top)} kg`;
  const allSets = d.reps.length >= input.sets;
  if (target.amrap && target.low >= GZCLP_T3_MIN_REPS) {
    if (d.reps.at(-1)! >= GZCLP_T3_GOAL) return heavier(kind, d);
    return { action: 'reps', weight: d.top, reps: GZCLP_T3_GOAL, lastSet: true };
  }
  const made = allSets && d.reps.every((r) => r >= target.low);
  if (made) return heavier(kind, d);
  if (target.amrap) {
    return {
      action: 'scheme',
      text: `Missed reps: switch to 6×2 at ${at} (use + Set). Miss again: 10×1, then retest your 5-rep max and restart at 85%.`,
    };
  }
  return {
    action: 'scheme',
    text: `Missed reps: switch to 3×8 at ${at} (then 3×6 if that fails).`,
  };
}

/**
 * Per-set targets. At one weight (rest-pause, or straight sets) it's double progression over all the sets
 * together: every set at the top of its range, add weight. At different weights (reverse pyramid, heaviest
 * first, or a pyramid lightest first) each set progresses on its own: at the top of its range it gets heavier, otherwise aim for the top.
 */
function perSetProgression(
  kind: LoadKind,
  input: ProgressionInput,
  targets: RepTarget[],
): Advice | null {
  const d = done(input.session);
  if (!d) return null;
  const targetOf = (i: number) => targets[Math.min(i, targets.length - 1)];
  const atTop = (reps: number, i: number) => reps >= targetOf(i).high;
  if (d.sameWeight) {
    if (d.reps.length >= targets.length && d.reps.every(atTop)) return heavier(kind, d);
    const low = d.reps.some((r, i) => r < targetOf(i).low);
    const before = done(input.previous ?? []);
    const twice =
      low &&
      d.top != null &&
      before?.top === d.top &&
      before.reps.some((r, i) => r < targetOf(i).low);
    if (twice) return lighter(kind, d.top!);
    return { action: 'perSet', sets: targets.map((t) => ({ kg: d.top, add: 0, reps: t.high })) };
  }
  const rule = KINDS[kind];
  const step = kind === 'assisted' ? -rule.step : rule.step;
  // Matched by weight, not by the order you logged them in.
  const order = lightestFirst(input.reps, targets) ? 1 : -1;
  const inProgramOrder = workingSets(input.session)
    .filter((x) => x.reps != null)
    .sort((a, b) => order * ((a.kg ?? 0) - (b.kg ?? 0)));
  return {
    action: 'perSet',
    sets: inProgramOrder.slice(0, targets.length).map((x, i) => {
      const up = x.kg != null && atTop(x.reps!, i);
      return { kg: x.kg, add: up ? step : 0, reps: targetOf(i).high };
    }),
  };
}

/** Programs that bring their own progression; everything else uses double progression. */
const PROGRAM_RULES: Record<
  string,
  (kind: LoadKind, input: ProgressionInput, target: RepTarget) => Advice | null
> = {
  'basic-beginner': (kind, input, target) =>
    target.amrap ? basicBeginner(kind, input, target) : doubleProgression(kind, input, target),
  gzclp,
};

/** What to do after this session, or null when there's nothing to go on (no reps logged, or no target). */
export function nextStep(input: ProgressionInput): Advice | null {
  const perSet = parseSetTargets(input.reps);
  if (perSet) return perSetProgression(loadKind(input.exerciseId, input.name), input, perSet);
  const target = parseTarget(input.reps);
  if (!target) return null;
  const kind = loadKind(input.exerciseId, input.name);
  const rule = PROGRAM_RULES[input.split] ?? doubleProgression;
  return rule(kind, input, target);
}

/** The advice in words, e.g. "Add 2.5 kg: 62.5 kg (or 61.25 kg)". */
export function adviceText(a: Advice, reps: string): string {
  const unit = (parseTarget(reps) ?? parseSetTargets(reps)?.[0])?.unit ?? 'reps';
  const at = (kg: number | null) => (kg == null ? '' : ` (${fmtKg(kg)} kg)`);
  switch (a.action) {
    case 'add': {
      if (a.to < a.from) return `Take ${fmtKg(a.from - a.to)} kg less help: ${fmtKg(a.to)} kg.`;
      const alt = a.alt == null ? '' : ` (or ${fmtKg(a.alt)} kg)`;
      const where = a.eachSet ? ` on every set (top set ${fmtKg(a.to)} kg)` : `: ${fmtKg(a.to)} kg`;
      return `Add ${fmtKg(a.to - a.from)} kg${where}${a.eachSet ? '' : alt}.`;
    }
    case 'load':
      return 'Top of the range on every set: add 2.5 kg (belt or vest) or a harder variation.';
    case 'reps':
      return a.lastSet
        ? `Same weight${at(a.weight)}: push the last set to ${a.reps} ${unit}.`
        : `Same weight${at(a.weight)}: aim for ${a.reps} ${unit} on every set.`;
    case 'hold':
      return a.weight == null
        ? `Keep this version until every set reaches ${a.reps} ${unit}.`
        : `Stay at this weight${at(a.weight)} until every set reaches ${a.reps} ${unit}.`;
    case 'deload':
      return a.to > a.from
        ? `Missed the range twice: take more help (${fmtKg(a.to)} kg) and build back up.`
        : `Missed the range twice: drop to ${fmtKg(a.to)} kg (about −10%) and build back up.`;
    case 'scheme':
      return a.text;
    case 'perSet':
      return perSetText(a.sets, unit);
  }
}

/** "Same weight (8 kg): aim for 15, 6, 6, 6 reps." or "Set 1: 52.5 kg (+2.5) · Set 2: 45 kg, aim for 7 …". */
function perSetText(sets: SetStep[], unit: string): string {
  const weights = new Set(sets.map((x) => x.kg));
  if (sets.every((x) => x.add === 0) && weights.size === 1) {
    const kg = sets[0].kg;
    const at = kg == null ? '' : ` (${fmtKg(kg)} kg)`;
    return `Same weight${at}: aim for ${sets.map((x) => x.reps).join(', ')} ${unit}.`;
  }
  const one = (x: SetStep, i: number) => {
    const label = `Set ${i + 1}: `;
    if (x.kg == null) return `${label}aim for ${x.reps}`;
    if (x.add === 0) return `${label}${fmtKg(x.kg)} kg, aim for ${x.reps}`;
    const sign = x.add > 0 ? '+' : '−';
    return `${label}${fmtKg(Math.max(0, x.kg + x.add))} kg (${sign}${fmtKg(Math.abs(x.add))})`;
  };
  return `${sets.map(one).join(' · ')}.`;
}

/** How this exercise progresses, for its "How to progress" tip. */
export function progressionTip(
  split: string,
  exerciseId: string,
  name: string,
  reps: string,
): string {
  const target = parseTarget(reps);
  if (split === 'gzclp' && target) {
    if (target.amrap && target.low >= GZCLP_T3_MIN_REPS) {
      return 'GZCLP T3: 3×15+. Add weight once the last set reaches 25 reps.';
    }
    if (target.amrap) {
      return 'GZCLP T1: 5×3+. Add weight every session you make all reps; on a miss go 6×2, then 10×1, then retest.';
    }
    return 'GZCLP T2: 3×10. Add weight when you make all reps; on a miss go 3×8, then 3×6.';
  }
  if (split === 'basic-beginner' && target?.amrap) {
    return 'Basic Beginner 3×5+: add 2.5 kg (squat, deadlift) or 1.25 kg (others) every session, double after 10+ reps on the last set; under 15 reps in total, drop 10%.';
  }
  const tip = KINDS[loadKind(exerciseId, name)].tip;
  if (REST_PAUSE.test(reps.trim())) {
    return `Rest-pause: one set, then mini-sets at the same weight. Add weight once every part reaches the top of its range (${reps}). ${tip}`;
  }
  const targets = parseSetTargets(reps);
  if (targets && lightestFirst(reps, targets)) {
    return `Pyramid (${reps}): build up to your heaviest set, a bit heavier each set. Each set progresses on its own: once it reaches the top of its range, make that set heavier next time. ${tip}`;
  }
  if (targets) {
    return `Reverse pyramid (${reps}): heaviest set first, then about 10% lighter each set. Each set progresses on its own: once it reaches the top of its range, make that set heavier next time. ${tip}`;
  }
  if (target?.unit === 'seconds') return `${tip} Here the range is in seconds: hold longer first.`;
  if (target?.unit === 'metres') return `${tip} Here the range is in metres: carry further first.`;
  return tip;
}
