/**
 * Importing from Apple Health. A web app can't read Health, so an iPhone Shortcut reads the day's totals that
 * Cronometer wrote there (plus your weight) and sends them to the server, on a daily Personal Automation.
 */

/** Mirrors the backend's HealthImportService.Status. */
export interface HealthStatus {
  hasKey: boolean;
  keyCreatedAt: string | null;
  lastImportAt: string | null;
  lastImportDate: string | null;
}

/** One field of the Shortcut's JSON body, and the Health type its value comes from. */
export interface ShortcutField {
  key: string;
  health: string;
}

/** The numbers the Shortcut sends, each the day's sum (weight: the latest of the day). */
export const SHORTCUT_FIELDS: ShortcutField[] = [
  { key: 'kcal', health: 'Dietary Energy' },
  { key: 'protein', health: 'Protein' },
  { key: 'carbs', health: 'Carbohydrates' },
  { key: 'fat', health: 'Total Fat' },
  { key: 'weight', health: 'Weight' },
];

/** What the food entry is called when it arrives. */
export const SHORTCUT_SOURCE = 'Cronometer';

/** Last import as text for the Settings card. */
export function lastImportText(s: HealthStatus, locale = 'en-GB'): string {
  if (!s.hasKey) return 'Not set up.';
  if (!s.lastImportAt || !s.lastImportDate) return 'Key made, nothing imported yet.';
  const at = new Date(s.lastImportAt).toLocaleString(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  return `Last import: ${s.lastImportDate}, received ${at}.`;
}
