import { Injectable, signal } from '@angular/core';

/** Appearances you can pick; every one but "system" is a `data-theme` value in styles.scss. */
export const THEMES = ['system', 'light', 'dark', 'neon'] as const;
export type Theme = (typeof THEMES)[number];

const KEY = 'tracker-theme-v1';

const isTheme = (t: unknown): t is Theme => THEMES.includes(t as Theme);

function load(): Theme {
  try {
    const t = localStorage.getItem(KEY);
    return isTheme(t) ? t : 'system';
  } catch {
    return 'system';
  }
}

/**
 * Appearance, per device. "system" follows the phone's light/dark setting; the others override it
 * via `data-theme` on <html> (see styles.scss). index.html applies the saved choice before the first paint.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal<Theme>(load());

  set(theme: Theme) {
    this.theme.set(theme);
    const root = document.documentElement;
    if (theme === 'system') delete root.dataset['theme'];
    else root.dataset['theme'] = theme;
    try {
      if (theme === 'system') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, theme);
    } catch {
      /* storage blocked: applies until the app is closed */
    }
  }
}
