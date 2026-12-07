import { Food, FOOD_NAME_MAX, UNNAMED_FOOD } from './day.model';
import { parseDecimal } from './numbers';

/** The Add food form, as typed. */
export interface FoodFields {
  name: string;
  kcal: string;
  p: string;
  c: string;
  f: string;
}

/** A food to log, or the first field that isn't a plain number (kcal is required, the macros are not). */
export type FoodEntry = { food: Food; wrong?: never } | { food?: never; wrong: keyof FoodFields };

/** Reads the Add food form. */
export function parseFood(fields: FoodFields): FoodEntry {
  const amount = (key: 'kcal' | 'p' | 'c' | 'f') => parseDecimal(fields[key]);
  if (amount('kcal') == null) return { wrong: 'kcal' };
  for (const key of ['p', 'c', 'f'] as const) {
    if (fields[key].trim() && amount(key) == null) return { wrong: key };
  }
  return {
    food: {
      name: fields.name.trim().slice(0, FOOD_NAME_MAX) || UNNAMED_FOOD,
      kcal: amount('kcal')!,
      p: amount('p') ?? 0,
      c: amount('c') ?? 0,
      f: amount('f') ?? 0,
    },
  };
}
