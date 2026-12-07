import { parseFood } from './food-entry';

const fields = (patch: Partial<Record<'name' | 'kcal' | 'p' | 'c' | 'f', string>>) => ({
  name: '',
  kcal: '',
  p: '',
  c: '',
  f: '',
  ...patch,
});

describe('parseFood', () => {
  it('reads the form, with decimal commas and optional macros', () => {
    expect(parseFood(fields({ name: ' Greek yoghurt ', kcal: '150', p: '12,5' }))).toEqual({
      food: { name: 'Greek yoghurt', kcal: 150, p: 12.5, c: 0, f: 0 },
    });
    expect(parseFood(fields({ kcal: '90' })).food?.name).toBe('Food');
  });

  it('points at the first field that is not a plain number', () => {
    expect(parseFood(fields({}))).toEqual({ wrong: 'kcal' });
    expect(parseFood(fields({ kcal: '100', p: '10', c: '5g' }))).toEqual({ wrong: 'c' });
  });
});
