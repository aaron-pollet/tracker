import { cleanCustomWorkouts, CustomWorkout, isActiveSplitId } from './custom-workouts';
import { Day, Days, normalizeDay } from './day.model';
import { cleanExtras, cleanNotes, ExtraExercise } from './exercises';
import { cleanMeals, SavedMeal } from './meals';

/** Everything in a backup file. */
export interface Backup {
  activeSplit: string | null;
  notes: Record<string, string>;
  extras: Record<string, ExtraExercise[]>;
  customWorkouts: CustomWorkout[];
  /** The days of your own split. */
  splitDays: CustomWorkout[];
  meals: SavedMeal[];
  days: Day[];
}

const BACKUP_VERSION = 2;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

/** The days in a backup: `{ days: {...} }` (this app), a bare map of days, or an array of days. */
function rawDays(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (!isRecord(raw)) return [];
  const days = raw['days'] ?? raw;
  return isRecord(days) || Array.isArray(days) ? Object.values(days) : [];
}

/** Reads a backup file's JSON; anything malformed in it is dropped. */
export function parseBackup(raw: unknown): Backup {
  const meta = isRecord(raw) ? raw : {};
  return {
    activeSplit: isActiveSplitId(meta['activeSplit']) ? meta['activeSplit'] : null,
    notes: cleanNotes(meta['notes']),
    extras: cleanExtras(meta['extras']),
    customWorkouts: cleanCustomWorkouts(meta['customWorkouts']),
    splitDays: cleanCustomWorkouts(meta['splitDays']),
    meals: cleanMeals(meta['meals']),
    days: rawDays(raw)
      .map((v) => normalizeDay(v))
      .filter((d): d is Day => !!d),
  };
}

/** A backup file's JSON. */
export function backupJson(
  data: Omit<Backup, 'activeSplit' | 'days'> & { activeSplit: string; days: Days },
  now: Date,
): string {
  const file = { app: 'tracker', version: BACKUP_VERSION, exportedAt: now.toISOString(), ...data };
  return JSON.stringify(file, null, 2);
}
