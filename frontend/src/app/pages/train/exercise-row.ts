import { lastSets, lastSetsLabel } from '../../core/day-math';
import { Days, MAX_SETS, SetEntry } from '../../core/day.model';
import { ExtraExercise, extraSlotId, noteKey } from '../../core/exercises';
import { ExerciseOption, Slot } from '../../core/splits';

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
  last: { date: string; sets: SetEntry[] } | null;
  lastLabel: string;
  mine: SetEntry[];
  rows: number[];
}

/** The program's options for a slot, and similar exercises to swap in. */
export interface SlotChoices {
  program: ExerciseOption[];
  similar: ExerciseOption[];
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
  const last = lastSets(ctx.days, ctx.date, opt.id);
  const isSwap = !choices.program.some((o) => o.id === opt.id);
  const rowCount = Math.min(
    MAX_SETS,
    Math.max(opt.sets + (ctx.addedRows[slot.id] ?? 0), mine.length),
  );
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
    rows: Array.from({ length: rowCount }, (_, i) => i),
  };
}

/** Every exercise id a row's slot can log (its program options and swaps). */
export const slotChoiceIds = (r: ExerciseRow) => [...r.program, ...r.similar].map((o) => o.id);
