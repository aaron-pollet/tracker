import {
  defaultOption,
  filled,
  ticked,
  lastSetsLabel,
  previousSessions,
  Session,
  workingSets,
} from '../../core/day-math';
import { Days, MAX_SETS, SetEntry } from '../../core/day.model';
import { ExtraExercise, extraSlotId, noteKey, slotChoices } from '../../core/exercises';
import { recordOn } from '../../core/exercise-history';
import { adviceText, nextStep, progressionTip, ProgressionInput } from '../../core/progression';
import { restSeconds } from '../../core/rest';
import { ExerciseOption, Slot, WorkoutDef } from '../../core/splits';
import { warmupPlan, WarmupPlan } from '../../core/warmup';
import type { SetTarget, Suggested } from '../../core/workout-session';

/** What every row of one workout on one day shares. */
export interface RowContext {
  days: Days;
  date: string;
  split: string;
  workout: string;
  /** Sets logged on `date` for this workout, by exercise id. */
  sets: Record<string, SetEntry[]>;
  /** Rows added with "+ Set", by slot id. */
  addedRows: Record<string, number>;
  notes: Record<string, string>;
}

/**
 * One set row: its label ("W" for a warm-up, else the working set's number), last time's matching set (shown as
 * the placeholder, and taken for the boxes left empty when the row is ticked), and its tick: `canTick` once
 * something is typed in or there's last time's set to take, `ticked` once it counts.
 */
export interface SetRow {
  index: number;
  label: string;
  warmup: boolean;
  canTick: boolean;
  ticked: boolean;
  suggested: Suggested;
  placeholder: { kg: string; reps: string };
}

/** What to lift: before today's working sets are in, from last time ("today"); after, for next time. */
export interface RowAdvice {
  when: 'today' | 'next';
  text: string;
}

/** One exercise as the Train page shows it. */
export interface ExerciseRow {
  slot: Slot;
  /** The exercise shown in the slot. */
  opt: ExerciseOption;
  /** The program's options for the slot, and similar exercises to swap in. */
  program: ExerciseOption[];
  similar: ExerciseOption[];
  /** Added by you rather than part of the program. */
  extra: boolean;
  /** The program exercise(s) a swap replaces, e.g. "Chin-ups", or null. */
  swappedFor: string | null;
  noteKey: string;
  note: string;
  last: Session | null;
  lastLabel: string;
  mine: SetEntry[];
  rows: SetRow[];
  advice: RowAdvice | null;
  /** How this exercise progresses. */
  tip: string;
  /** Warm-up sets for today's working weight, or null until there is one. */
  warmup: WarmupPlan | null;
  /** A personal record set on this day, in words, or null. */
  record: string | null;
  /** Seconds to rest after a working set. */
  rest: number;
}

/** The program's options for a slot, and similar exercises to swap in. */
export interface SlotChoices {
  program: ExerciseOption[];
  similar: ExerciseOption[];
}

/**
 * The program's rows, block by block. Each slot shows the exercise swapped in on screen (`swaps`: slot id ->
 * exercise id), else the option you did most recently; `extraIds` are left out of the swap lists.
 */
export function programRows(
  ctx: RowContext,
  workout: WorkoutDef,
  extraIds: string[],
  swaps: Record<string, string>,
): ExerciseRow[][] {
  return workout.blocks.map((block) =>
    block.map((slot) => {
      const choices = slotChoices(workout, slot, extraIds);
      const all = [...choices.program, ...choices.similar];
      const id = swaps[slot.id] ?? defaultOption(ctx.days, ctx.date, all);
      const opt = all.find((o) => o.id === id) ?? choices.program[0];
      return programRow(ctx, slot, opt, choices);
    }),
  );
}

/** A program slot showing `opt`, one of its choices. */
export const programRow = (
  ctx: RowContext,
  slot: Slot,
  opt: ExerciseOption,
  choices: SlotChoices,
): ExerciseRow => ({ ...buildRow(ctx, slot, opt, choices), extra: false });

/** An exercise you added to the workout; it has a slot of its own and nothing to swap. */
export function extraRow(ctx: RowContext, x: ExtraExercise): ExerciseRow {
  const opt: ExerciseOption = { id: x.id, name: x.name, sets: x.sets, reps: x.reps || '–' };
  const slot: Slot = { id: extraSlotId(x.id), options: [opt] };
  return { ...buildRow(ctx, slot, opt, { program: [opt], similar: [] }), extra: true };
}

function buildRow(
  ctx: RowContext,
  slot: Slot,
  opt: ExerciseOption,
  choices: SlotChoices,
): Omit<ExerciseRow, 'extra'> {
  const key = noteKey(ctx.split, ctx.workout, slot.id);
  const mine = ctx.sets[opt.id] ?? [];
  const [last = null, before = null] = previousSessions(ctx.days, ctx.date, opt.id, 2);
  const isSwap = !choices.program.some((o) => o.id === opt.id);
  return {
    slot,
    opt,
    ...choices,
    swappedFor: isSwap ? choices.program.map((o) => o.name).join(' / ') : null,
    noteKey: key,
    note: ctx.notes[key] ?? '',
    last,
    lastLabel: lastSetsLabel(last),
    mine,
    rows: setRows(mine, last, opt.sets + (ctx.addedRows[slot.id] ?? 0)),
    advice: advice(ctx.split, opt, mine, last, before),
    tip: progressionTip(ctx.split, opt.id, opt.name, opt.reps),
    warmup: warmupPlan(opt, mine, last?.sets ?? null),
    record: recordOn(ctx.days, ctx.date, opt.id),
    rest: restSeconds(opt.id, opt.name, opt.tip),
  };
}

/**
 * The set rows: the planned working sets plus any warm-ups and added rows. Each row suggests (as its
 * placeholder, and for the boxes left empty when ticked) last time's set of the same kind in the same order (the
 * 2nd working set shows last time's 2nd working set); without one, today's last row of that kind with something
 * typed in, ticked or not, so a first session repeats set 1 with one tap.
 */
function setRows(mine: SetEntry[], last: Session | null, working: number): SetRow[] {
  const warmups = mine.filter((x) => x.warmup).length;
  const count = Math.min(MAX_SETS, Math.max(working + warmups, mine.length));
  const lastWarmups = (last?.sets ?? []).filter((x) => ticked(x) && x.warmup);
  const lastWorking = workingSets(last?.sets ?? []);
  const shown = (v: number | null | undefined) => (v == null ? '' : String(v));
  const rows: SetRow[] = [];
  let w = 0;
  let n = 0;
  /** Today's last row of each kind with something typed in. */
  const above: { warmup?: SetEntry; working?: SetEntry } = {};
  for (let index = 0; index < count; index++) {
    const warmup = !!mine[index]?.warmup;
    const kind = warmup ? 'warmup' : 'working';
    const prev = (warmup ? lastWarmups[w++] : lastWorking[n++]) ?? above[kind];
    const suggested = { kg: prev?.kg ?? null, reps: prev?.reps ?? null };
    if (filled(mine[index])) above[kind] = mine[index];
    rows.push({
      index,
      label: warmup ? 'W' : String(n),
      warmup,
      canTick: filled(mine[index]) || filled(suggested),
      ticked: ticked(mine[index]),
      suggested,
      placeholder: { kg: shown(suggested.kg), reps: shown(suggested.reps) },
    });
  }
  return rows;
}

/** Next time's advice once today's working sets are all in; until then, today's, from last time. */
function advice(
  split: string,
  opt: ExerciseOption,
  mine: SetEntry[],
  last: Session | null,
  before: Session | null,
): RowAdvice | null {
  const input = (session: SetEntry[], previous: Session | null): ProgressionInput => ({
    split,
    exerciseId: opt.id,
    name: opt.name,
    reps: opt.reps,
    sets: opt.sets,
    session,
    previous: previous?.sets ?? null,
  });
  const doneToday = workingSets(mine).filter((x) => x.reps != null).length >= opt.sets;
  const step = doneToday ? nextStep(input(mine, last)) : last && nextStep(input(last.sets, before));
  if (!step) return null;
  return { when: doneToday ? 'next' : 'today', text: adviceText(step, opt.reps) };
}

/** Every exercise id a row's slot can log (its program options and swaps). */
export const slotChoiceIds = (r: ExerciseRow) => [...r.program, ...r.similar].map((o) => o.id);

/** Where this row's sets are logged, in the given workout of the given split. */
export const setTargetOf = (r: ExerciseRow, split: string, type: string): SetTarget => ({
  split,
  type,
  slotChoices: slotChoiceIds(r),
  exerciseId: r.opt.id,
});
