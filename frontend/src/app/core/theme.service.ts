import { Injectable, signal } from '@angular/core';
import { readText, removeKeys, STORAGE, writeText } from './browser';

/** Appearances you can pick; every one but "system" is a `data-theme` value in styles.scss. */
export const THEMES = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'neon', label: 'Neon' },
] as const;
export type Theme = (typeof THEMES)[number]['id'];

const isTheme = (t: unknown): t is Theme => THEMES.some((x) => x.id === t);

function load(): Theme {
  const t = readText(STORAGE.theme);
  return isTheme(t) ? t : 'system';
}

/**
 * Appearance, per device. "system" follows the phone's light/dark setting; the others override it
 * via `data-theme` on <html> (see styles.scss). index.html applies the saved choice before the first paint.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal<Theme>(load());

  /** Applies and remembers an appearance (storage blocked: it lasts until the app is closed). */
  set(theme: Theme) {
    this.theme.set(theme);
    const root = document.documentElement;
    if (theme === 'system') {
      delete root.dataset['theme'];
      removeKeys(STORAGE.theme);
    } else {
      root.dataset['theme'] = theme;
      writeText(STORAGE.theme, theme);
    }
  }
}
