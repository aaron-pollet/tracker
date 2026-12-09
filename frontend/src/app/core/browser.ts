/**
 * Thin wrappers over browser APIs that can be blocked or full (private mode, storage quota), and the one
 * list of every localStorage key the app uses, so sign-out can't miss one.
 */

export const STORAGE = {
  days: 'tracker-days-v1',
  dirty: 'tracker-dirty-v1',
  prefs: 'tracker-prefs-v1',
  notes: 'tracker-notes-v1',
  extras: 'tracker-extras-v1',
  customWorkouts: 'tracker-custom-workouts-v1',
  splitDays: 'tracker-split-days-v1',
  /** When the deload hint was last put away (a date). */
  deloadDismissed: 'tracker-deload-dismissed-v1',
  auth: 'tracker-auth-v1',
  settings: 'tracker-settings-v1',
  /** Also read by the pre-paint script in index.html. */
  theme: 'tracker-theme-v1',
} as const;

/** Keys holding your log; removed on sign-out. Device settings (server URL, theme) stay. */
export const LOG_KEYS = [
  STORAGE.days,
  STORAGE.dirty,
  STORAGE.prefs,
  STORAGE.notes,
  STORAGE.extras,
  STORAGE.customWorkouts,
  STORAGE.splitDays,
  STORAGE.deloadDismissed,
];

/** The stored JSON value, or `fallback` when it's missing, unreadable or storage is blocked. */
export function readJson<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback;
  } catch {
    return fallback;
  }
}

/** Stores a value as JSON. Returns false when storage is full or blocked (the value then lasts this visit). */
export function writeJson(key: string, value: unknown): boolean {
  return writeText(key, JSON.stringify(value));
}

/** The stored text, or null. */
export function readText(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeText(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function removeKeys(...keys: string[]) {
  try {
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    /* storage blocked: nothing was stored either */
  }
}

/** Running on this machine (ng serve), where the app talks to the local backend. */
export const isLocalHost = () => ['localhost', '127.0.0.1'].includes(location.hostname);
