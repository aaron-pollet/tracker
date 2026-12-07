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
});
