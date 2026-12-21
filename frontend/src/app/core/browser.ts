/**
 * Thin wrappers over browser APIs that can be blocked or full (private mode, storage quota), and the one
 * list of every localStorage key the app uses, so sign-out can't miss one.
 */

export const STORAGE = {
  days: 'tracker-days-v1',
  dirty: 'tracker-dirty-v1',
  prefs: 'tracker-prefs-v1',
  kcalMode: 'tracker-kcal-mode-v1',
  notes: 'tracker-notes-v1',
  extras: 'tracker-extras-v1',
  customWorkouts: 'tracker-custom-workouts-v1',
  splitDays: 'tracker-split-days-v1',
  meals: 'tracker-meals-v1',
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
  STORAGE.kcalMode,
  STORAGE.notes,
  STORAGE.extras,
  STORAGE.customWorkouts,
  STORAGE.splitDays,
  STORAGE.meals,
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

let audio: AudioContext | null = null;

/** Readies sound for later; browsers only allow it after a tap or key press, so call it from one. */
export function unlockSound() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    /* no Web Audio: the chime stays silent */
  }
}

/** Two short beeps and a buzz (where the phone allows it): time's up. */
export function chime() {
  try {
    navigator.vibrate?.([200, 100, 200]);
  } catch {
    /* vibration blocked */
  }
  if (!audio) return;
  for (const at of [0, 0.25]) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.25, audio.currentTime + at);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + at + 0.18);
    osc.connect(gain).connect(audio.destination);
    osc.start(audio.currentTime + at);
    osc.stop(audio.currentTime + at + 0.2);
  }
}

/** Running on this machine (ng serve), where the app talks to the local backend. */
export const isLocalHost = () => ['localhost', '127.0.0.1'].includes(location.hostname);
