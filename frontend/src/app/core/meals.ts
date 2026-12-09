import { customWorkoutId } from './custom-workouts';
import { Food, normalizeFood } from './day.model';

/** Meals you saved (a name and its foods) to log again in one tap. Mirrors the backend's MealDto. */
export interface SavedMeal {
  id: string;
  name: string;
  foods: Food[];
}

/** Limits the API enforces. */
export const MEALS_MAX = 50;
export const MEAL_FOODS_MAX = 30;
export const MEAL_NAME_MAX = 80;

const ID = /^[A-Za-z0-9-]{1,40}$/;

/** Saved meals from storage, the server or a backup; malformed ones are dropped. */
export function cleanMeals(raw: unknown): SavedMeal[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: SavedMeal[] = [];
  for (const m of raw) {
    if (!m || typeof m !== 'object') continue;
    const r = m as Record<string, unknown>;
    const id = typeof r['id'] === 'string' && ID.test(r['id']) ? r['id'] : null;
    const name = typeof r['name'] === 'string' ? r['name'].trim().slice(0, MEAL_NAME_MAX) : '';
    const foods = Array.isArray(r['foods'])
      ? r['foods'].slice(0, MEAL_FOODS_MAX).map(normalizeFood)
      : [];
    if (!id || !name || !foods.length || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, name, foods });
  }
  return out.slice(0, MEALS_MAX);
}

/** A new meal named `name` with these foods, its id unique among `meals`; null if it can't be saved. */
export function newMeal(name: string, foods: Food[], meals: SavedMeal[]): SavedMeal | null {
  const clean = name.trim().slice(0, MEAL_NAME_MAX);
  if (!clean || !foods.length || meals.length >= MEALS_MAX) return null;
  const id = customWorkoutId(clean, new Set(meals.map((m) => m.id)), 'm');
  return { id, name: clean, foods: foods.slice(0, MEAL_FOODS_MAX).map((f) => ({ ...f })) };
}
