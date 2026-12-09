import { Food } from './day.model';

/**
 * Packaged foods from Open Food Facts (a free, open database), looked up by barcode. Values come per 100 g;
 * a portion scales them to the grams you ate.
 */

/** A product with its values per 100 g (or ml). */
export interface Product {
  code: string;
  name: string;
  per100: { kcal: number; p: number; c: number; f: number };
  /** One serving in grams, when the label says. */
  serving: number | null;
}

/** kJ per kcal, for products that only give energy in kJ. */
const KJ_PER_KCAL = 4.184;

/** EAN-8, UPC-A/E, EAN-13 or GTIN-14. */
export const isBarcode = (s: string) => /^\d{8,14}$/.test(s.trim());

type Loose = Record<string, unknown>;
const loose = (v: unknown): Loose => (v && typeof v === 'object' ? (v as Loose) : {});
const num = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
};

/** The product in an Open Food Facts answer, or null when it's unknown or has no energy value. */
export function parseProduct(code: string, raw: unknown): Product | null {
  const r = loose(raw);
  if (r['status'] !== 1) return null;
  const p = loose(r['product']);
  const n = loose(p['nutriments']);
  const kj = num(n['energy_100g']);
  const kcal = num(n['energy-kcal_100g']) ?? (kj === null ? null : kj / KJ_PER_KCAL);
  if (kcal === null) return null;
  const name = [p['brands'], p['product_name']]
    .filter((x): x is string => typeof x === 'string' && !!x.trim())
    .map((x) => x.split(',')[0].trim())
    .join(' ');
  return {
    code,
    name: name || `Product ${code}`,
    per100: {
      kcal,
      p: num(n['proteins_100g']) ?? 0,
      c: num(n['carbohydrates_100g']) ?? 0,
      f: num(n['fat_100g']) ?? 0,
    },
    serving: num(p['serving_quantity']),
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** The food logged for `grams` of the product, named with the amount. */
export function portion(product: Product, grams: number, nameMax: number): Food {
  const k = grams / 100;
  const { kcal, p, c, f } = product.per100;
  const amount = ` ${r1(grams)} g`;
  return {
    name: product.name.slice(0, nameMax - amount.length) + amount,
    kcal: Math.round(kcal * k),
    p: r1(p * k),
    c: r1(c * k),
    f: r1(f * k),
  };
}
