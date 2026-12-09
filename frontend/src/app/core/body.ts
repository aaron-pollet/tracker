import { ChartValue } from './chart';
import { BODY_PARTS, BodyPart, Day, Days } from './day.model';

/** Body measurements over time and progress photos: the rules, kept free of storage and HTTP. */

/** One body part: its latest size and how far it has moved since the first time. */
export interface PartSummary {
  id: BodyPart;
  label: string;
  how: string;
  latest: { date: string; cm: number } | null;
  /** Latest minus first (cm); null with fewer than two measurements. */
  change: number | null;
}

/** Every measurement of a body part, oldest first. */
export function measurementSeries(days: Days, part: BodyPart): ChartValue[] {
  return Object.keys(days)
    .sort()
    .flatMap((date) => {
      const cm = days[date].measurements[part];
      return cm === undefined ? [] : [{ date, value: cm }];
    });
}

/** Each body part's latest size and change since the first measurement. */
export function partSummaries(days: Days): PartSummary[] {
  return BODY_PARTS.map(({ id, label, how }) => {
    const series = measurementSeries(days, id);
    const first = series[0];
    const last = series.at(-1);
    return {
      id,
      label,
      how,
      latest: last ? { date: last.date, cm: last.value } : null,
      change: series.length > 1 ? Math.round((last!.value - first.value) * 10) / 10 : null,
    };
  });
}

/** How a progress photo was taken. */
export const POSES = [
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'back', label: 'Back' },
] as const;
export type Pose = (typeof POSES)[number]['id'];

/** A stored photo's details; mirrors the backend's PhotoDto. */
export interface PhotoInfo {
  id: string;
  date: string;
  pose: Pose;
}

/** The first and latest photo of a pose, to show side by side; null with fewer than two. */
export function firstAndLatest(
  photos: PhotoInfo[],
  pose: Pose,
): { first: PhotoInfo; latest: PhotoInfo } | null {
  const mine = photos.filter((p) => p.pose === pose).sort((a, b) => a.date.localeCompare(b.date));
  return mine.length > 1 ? { first: mine[0], latest: mine.at(-1)! } : null;
}

/** Sets (or, with null, clears) one measurement on a draft day. */
export function setMeasurement(d: Day, part: BodyPart, cm: number | null) {
  if (cm === null) delete d.measurements[part];
  else d.measurements[part] = cm;
}
