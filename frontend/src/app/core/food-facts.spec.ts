import { isBarcode, parseProduct, portion } from './food-facts';

const answer = {
  status: 1,
  product: {
    product_name: 'Skyr naturel',
    brands: 'Arla, Arla Foods',
    serving_quantity: '150',
    nutriments: {
      'energy-kcal_100g': 63,
      proteins_100g: 11,
      carbohydrates_100g: 4,
      fat_100g: 0.2,
    },
  },
};

describe('Open Food Facts products', () => {
  it('reads a product per 100 g, with its brand and serving', () => {
    expect(parseProduct('5701234567890', answer)).toEqual({
      code: '5701234567890',
      name: 'Arla Skyr naturel',
      per100: { kcal: 63, p: 11, c: 4, f: 0.2 },
      serving: 150,
    });
  });

  it('turns kJ into kcal and gives up on unknown products or no energy', () => {
    const kj = { status: 1, product: { nutriments: { energy_100g: 418.4 } } };
    expect(parseProduct('12345678', kj)?.per100.kcal).toBeCloseTo(100);
    expect(parseProduct('12345678', kj)?.name).toBe('Product 12345678');
    expect(parseProduct('12345678', { status: 0 })).toBeNull();
    expect(parseProduct('12345678', { status: 1, product: { nutriments: {} } })).toBeNull();
  });

  it('scales a portion and names it with the grams', () => {
    const p = parseProduct('5701234567890', answer)!;
    expect(portion(p, 150, 80)).toEqual({
      name: 'Arla Skyr naturel 150 g',
      kcal: 95,
      p: 16.5,
      c: 6,
      f: 0.3,
    });
    expect(portion({ ...p, name: 'x'.repeat(90) }, 50, 80).name).toHaveLength(80);
  });

  it('knows a barcode number', () => {
    expect(isBarcode('5701234567890')).toBe(true);
    expect(isBarcode(' 12345678 ')).toBe(true);
    expect(isBarcode('1234')).toBe(false);
    expect(isBarcode('57012a4567890')).toBe(false);
  });
});
