import { addDays, diffDays, fmtShort } from './dates';

/**
 * Chart geometry: turns dated values into SVG coordinates, gridlines and labels, so chart components only
 * draw. One time axis (dates) and one value axis shared by every series.
 */

/** One dated value. */
export interface ChartValue {
  date: string;
  value: number;
}

/** How a series is drawn: a line through the points, loose dots, or bars `barDays` wide. */
export type SeriesStyle = 'line' | 'dots' | 'bars';

export interface ChartSeries {
  values: ChartValue[];
  style: SeriesStyle;
  /** Bars only: how many days one bar covers (7 for weekly totals). */
  barDays?: number;
  /** A muted series (e.g. the plan) is drawn in grey. */
  muted?: boolean;
}

export interface ChartSpec {
  series: ChartSeries[];
  /** The time window shown (inclusive dates). */
  from: string;
  to: string;
  /** A dashed reference line, e.g. a goal or target. */
  reference?: { value: number; label: string } | null;
  /** Start the value axis at 0 (bars, totals) instead of hugging the data. */
  fromZero?: boolean;
}

/** A point placed on the chart, keeping its date and value for the tap readout. */
export interface PlacedPoint extends ChartValue {
  x: number;
  y: number;
}

export interface PlacedSeries {
  style: SeriesStyle;
  muted: boolean;
  points: PlacedPoint[];
  /** "x,y x,y …" for a polyline. */
  path: string;
  /** Bars: their width and the y of the value axis' zero (or bottom). */
  barWidth: number;
  baseY: number;
}

export interface ChartGeometry {
  width: number;
  height: number;
  left: number;
  right: number;
  grid: { v: number; y: number }[];
  xLabels: { x: number; label: string }[];
  series: PlacedSeries[];
  reference: { y: number; label: string } | null;
  empty: boolean;
}

/** Size in SVG units and the margins left for axis labels. */
const W = 340;
const H = 190;
const L = 38;
const R = 8;
const T = 10;
const B = 24;
/** About this many gridlines. */
const GRID_LINES = 4;
/** Dates labelled under the x axis. */
const X_LABELS = 4;
/** Room above and below the data, as a share of its range. */
const PAD = 0.08;

/** A round step near `raw`: 1, 2, 2.5 or 5 times a power of ten. */
export function niceStep(raw: number): number {
  if (!(raw > 0)) return 1;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  const nice = [1, 2, 2.5, 5, 10].find((n) => f <= n) ?? 10;
  return nice * pow;
}

/** Lays out the chart for `spec`. */
export function chartGeometry(spec: ChartSpec): ChartGeometry {
  const span = Math.max(1, diffDays(spec.to, spec.from));
  const inWindow = (v: ChartValue) => v.date >= spec.from && v.date <= spec.to;
  const shown = spec.series.map((s) => ({ ...s, values: s.values.filter(inWindow) }));
  const all = shown.flatMap((s) => s.values.map((v) => v.value));
  if (spec.reference) all.push(spec.reference.value);
  const empty = !shown.some((s) => s.values.length);

  let lo = all.length ? Math.min(...all) : 0;
  let hi = all.length ? Math.max(...all) : 1;
  if (spec.fromZero) lo = Math.min(0, lo);
  const pad = (hi - lo || Math.abs(hi) || 1) * PAD;
  if (!spec.fromZero || lo < 0) lo -= pad;
  hi += pad;
  const step = niceStep((hi - lo) / GRID_LINES);
  lo = Math.floor(lo / step) * step;
  hi = Math.ceil(hi / step) * step;

  const x = (date: string) => L + (diffDays(date, spec.from) / span) * (W - L - R);
  const y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - B);

  const grid = [];
  for (let v = lo; v <= hi + step / 2; v += step) grid.push({ v: round(v), y: y(v) });

  const xLabels = Array.from({ length: X_LABELS }, (_, i) => {
    const date = addDays(spec.from, Math.round((i * span) / (X_LABELS - 1)));
    return { x: x(date), label: fmtShort(date) };
  });

  const baseY = y(Math.max(lo, 0));
  return {
    width: W,
    height: H,
    left: L,
    right: R,
    grid,
    xLabels,
    reference: spec.reference ? { y: y(spec.reference.value), label: spec.reference.label } : null,
    empty,
    series: shown.map((s) => {
      const barWidth = s.style === 'bars' ? barWidthFor(s.barDays ?? 1, span) : 0;
      const points = [...s.values]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((v) => ({ ...v, x: x(v.date) + barWidth / 2, y: y(v.value) }));
      return {
        style: s.style,
        muted: !!s.muted,
        points,
        path: points.map((p) => `${round(p.x)},${round(p.y)}`).join(' '),
        barWidth,
        baseY,
      };
    }),
  };
}

/** A bar's width for `days` days, leaving a small gap between bars. */
const barWidthFor = (days: number, span: number) =>
  Math.max(2, ((W - L - R) * days) / (span + days) - 2);

const round = (n: number) => Math.round(n * 100) / 100;

/** The time windows a chart can show. */
export const RANGES = [
  { id: '1m', label: '1M', days: 30 },
  { id: '3m', label: '3M', days: 91 },
  { id: '6m', label: '6M', days: 182 },
  { id: '1y', label: '1Y', days: 365 },
  { id: 'all', label: 'All', days: null },
] as const;

export type RangeId = (typeof RANGES)[number]['id'];

/** The first date of `range` ending today; "All" starts at the earliest value (or a month back). */
export function rangeStart(range: RangeId, today: string, earliest: string | null): string {
  const days = RANGES.find((r) => r.id === range)?.days ?? null;
  if (days !== null) return addDays(today, -days);
  return earliest && earliest < today ? earliest : addDays(today, -30);
}
