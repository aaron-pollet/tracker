import { cleanMeals, newMeal } from './meals';

const oats = { name: 'Oats', kcal: 228, p: 8, c: 39, f: 4 };

describe('saved meals', () => {
  it('makes a meal with an id from its name, unique among the others', () => {
    const first = newMeal(' Breakfast ', [oats], [])!;
    expect(first).toEqual({ id: 'm-breakfast', name: 'Breakfast', foods: [oats] });
    expect(newMeal('Breakfast', [oats], [first])!.id).toBe('m-breakfast-2');
    expect(newMeal('  ', [oats], [])).toBeNull();
    expect(newMeal('Empty', [], [])).toBeNull();
  });

  it('keeps only well-formed meals from outside data', () => {
    expect(
      cleanMeals([
        { id: 'm-a', name: 'A', foods: [{ name: 'Oats', kcal: '228', p: 8 }] },
        { id: 'm-a', name: 'Duplicate', foods: [oats] },
        { id: 'bad id', name: 'B', foods: [oats] },
        { id: 'm-c', name: 'No foods', foods: [] },
        'junk',
      ]),
    ).toEqual([{ id: 'm-a', name: 'A', foods: [{ name: 'Oats', kcal: 228, p: 8, c: 0, f: 0 }] }]);
    expect(cleanMeals(null)).toEqual([]);
  });
});
