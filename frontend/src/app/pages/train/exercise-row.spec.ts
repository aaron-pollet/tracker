import { emptyDay } from '../../core/day.model';
import { slotChoices } from '../../core/exercises';
import { findSplit, findWorkout } from '../../core/splits';
import { extraRow, programRow, RowContext, slotChoiceIds } from './exercise-row';

const ctx = (patch: Partial<RowContext> = {}): RowContext => ({
  days: {},
  date: '2026-12-07',
  split: 'gzclp',
  workout: 'd1',
  sets: {},
  addedRows: {},
  notes: {},
  ...patch,
});

describe('exercise rows', () => {
  const workout = findWorkout(findSplit('gzclp'), 'd1')!;
  const slot = workout.blocks[0][0];
  const choices = slotChoices(workout, slot);

  it("shows the program's sets, last time's sets and the slot's note", () => {
    const squat = choices.program[0];
    const earlier = {
      ...emptyDay('2026-12-04'),
      workout: { split: 'gzclp', type: 'd1', sets: { [squat.id]: [{ kg: 80, reps: 3 }] } },
    };
    const r = programRow(
      ctx({ days: { '2026-12-04': earlier }, notes: { [`gzclp/d1/${slot.id}`]: 'Belt on' } }),
      slot,
      squat,
      choices,
    );
    expect(r).toMatchObject({ extra: false, swappedFor: null, note: 'Belt on' });
    expect(r.rows.length).toBe(squat.sets);
    expect(r.lastLabel).toBe('Last (4 Dec): 80kg×3');
    expect(slotChoiceIds(r)).toContain(choices.similar[0].id);
  });

  it('names what a swap replaces, and grows with "+ Set" up to the limit', () => {
    const swap = choices.similar[0];
    const r = programRow(ctx({ addedRows: { [slot.id]: 99 } }), slot, swap, choices);
    expect(r.swappedFor).toBe(choices.program.map((o) => o.name).join(' / '));
    expect(r.rows.length).toBe(20);
  });

  it('gives an added exercise a slot of its own and nothing to swap', () => {
    const r = extraRow(ctx(), { id: 'facepull', name: 'Face pulls', sets: 3, reps: '' });
    expect(r).toMatchObject({ extra: true, similar: [], noteKey: 'gzclp/d1/x-facepull' });
    expect(r.opt.reps).toBe('–');
  });

  it('suggests today from last time, then next time once the working sets are in', () => {
    const squat = choices.program[0];
    const target = Number(squat.reps.split(/\D/)[0]);
    const full = Array.from({ length: squat.sets }, () => ({ kg: 100, reps: target + 10 }));
    const earlier = {
      ...emptyDay('2026-12-04'),
      workout: { split: 'gzclp', type: 'd1', sets: { [squat.id]: full } },
    };
    const before = programRow(ctx({ days: { '2026-12-04': earlier } }), slot, squat, choices);
    expect(before.advice).toEqual({ when: 'today', text: 'Add 5 kg: 105 kg (or 102.5 kg).' });

    const today = programRow(
      ctx({ sets: { [squat.id]: full.map((x) => ({ ...x, kg: 105 })) } }),
      slot,
      squat,
      choices,
    );
    expect(today.advice?.when).toBe('next');
    expect(programRow(ctx(), slot, squat, choices).advice).toBeNull(); // first time: nothing to go on
  });

  it('adds a row per warm-up and matches placeholders to the same kind of set last time', () => {
    const squat = choices.program[0];
    const earlier = {
      ...emptyDay('2026-12-04'),
      workout: {
        split: 'gzclp',
        type: 'd1',
        sets: {
          [squat.id]: [
            { kg: 40, reps: 8, warmup: true as const },
            { kg: 100, reps: 3 },
          ],
        },
      },
    };
    const r = programRow(
      ctx({
        days: { '2026-12-04': earlier },
        sets: { [squat.id]: [{ kg: null, reps: null, warmup: true }] },
      }),
      slot,
      squat,
      choices,
    );
    expect(r.rows.length).toBe(squat.sets + 1);
    expect(r.rows.slice(0, 3).map((x) => [x.label, x.placeholder.kg])).toEqual([
      ['W', '40'],
      ['1', '100'],
      ['2', ''],
    ]);
    // An empty row can be ticked when last time had a matching set: ticking takes its values.
    expect(r.rows.slice(0, 3).map((x) => [x.canTick, x.suggested])).toEqual([
      [true, { kg: 40, reps: 8 }],
      [true, { kg: 100, reps: 3 }],
      [false, { kg: null, reps: null }],
    ]);
  });

  it("suggests today's row above when last time has no matching set, ticked or not", () => {
    const squat = choices.program[0];
    const r = programRow(
      ctx({
        sets: {
          [squat.id]: [
            { kg: 20, reps: 10, warmup: true, pending: true },
            { kg: 60, reps: 5, pending: true },
            { kg: null, reps: null },
          ],
        },
      }),
      slot,
      squat,
      choices,
    );
    expect(r.rows.map((x) => [x.label, x.suggested, x.canTick])).toEqual([
      ['W', { kg: null, reps: null }, true],
      ['1', { kg: null, reps: null }, true],
      ['2', { kg: 60, reps: 5 }, true],
      ...Array.from({ length: squat.sets - 2 }, (_, i) => [
        String(i + 3),
        { kg: 60, reps: 5 },
        true,
      ]),
    ]);
  });
});
