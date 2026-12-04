import { lastSets, lastSetsLabel } from '../../core/day-math';
import { Days, SetEntry } from '../../core/day.model';
import { noteKey } from '../../core/exercises';
import { ExerciseOption, Slot } from '../../core/splits';
import { MAX_SET_ROWS } from '../../core/workout-session';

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

export function exerciseRow(
  ctx: RowContext,
  slot: Slot,
  opt: ExerciseOption,
  choices: { program: ExerciseOption[]; similar: ExerciseOption[] },
  extra = false,
): ExerciseRow {
  const key = noteKey(ctx.split, ctx.workout, slot.id);
  const mine = ctx.sets[opt.id] ?? [];
  const last = lastSets(ctx.days, ctx.date, opt.id);
  const isSwap = !choices.program.some((o) => o.id === opt.id);
  const rowCount = Math.min(
    MAX_SET_ROWS,
    Math.max(opt.sets + (ctx.addedRows[slot.id] ?? 0), mine.length),
  );
  return {
    slot,
    opt,
    ...choices,
    extra,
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
