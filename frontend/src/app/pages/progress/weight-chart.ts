import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { addDays, diffDays, fmtShort } from '../../core/dates';
import { avgWeight } from '../../core/day-math';
import { EXPECTED, GOAL_W, START, WEEKS } from '../../core/plan';
import { TrackerStore } from '../../core/tracker.store';

/** Chart size in SVG units, and the margins left for the axis labels. */
const W = 340;
const H = 190;
const L = 34;
const R = 8;
const T = 10;
const B = 24;
const TOTAL_DAYS = WEEKS * 7;
/** Weigh-ins up to this many days outside the plan still show. */
const MARGIN_DAYS = 14;
/** Plan weeks labelled on the x axis: the start, then roughly every two months. */
const X_LABELS = [0, 8, 17, 28].map((w) => addDays(START, w * 7));
/** The plan line ends slightly under the goal, as the plan's last week does. */
const PLAN_END_BELOW_GOAL = 0.5;
/** Gridline step (kg): 2 kg, or 5 kg when the range is wider than WIDE_RANGE_KG. */
const WIDE_RANGE_KG = 16;

/** Plan line, daily weigh-ins as dots and the 7-day average as a line. */
@Component({
  selector: 'app-weight-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = chart();
    <svg
      class="chart"
      [attr.viewBox]="'0 0 ' + w + ' ' + h"
      role="img"
      aria-label="Your weight against the plan"
    >
      @for (g of c.grid; track g.v) {
        <line
          [attr.x1]="l"
          [attr.x2]="w - r"
          [attr.y1]="g.y"
          [attr.y2]="g.y"
          stroke="var(--line)"
          stroke-width="1"
        />
        <text
          [attr.x]="l - 6"
          [attr.y]="g.y + 4"
          text-anchor="end"
          font-size="10"
          fill="var(--muted)"
        >
          {{ g.v }}
        </text>
      }
      @for (x of c.xLabels; track x.label) {
        <text
          [attr.x]="x.x"
          [attr.y]="h - 6"
          text-anchor="middle"
          font-size="10"
          fill="var(--muted)"
        >
          {{ x.label }}
        </text>
      }
      <line
        [attr.x1]="l"
        [attr.x2]="w - r"
        [attr.y1]="c.goalY"
        [attr.y2]="c.goalY"
        stroke="var(--good)"
        stroke-dasharray="3 3"
        stroke-width="1"
      />
      <text
        [attr.x]="w - r"
        [attr.y]="c.goalY - 4"
        text-anchor="end"
        font-size="10"
        fill="var(--good)"
      >
        goal {{ goal }}
      </text>
      <polyline
        [attr.points]="c.plan"
        fill="none"
        stroke="var(--muted)"
        stroke-width="1.5"
        stroke-opacity=".6"
      />
      @for (p of c.dots; track p.k) {
        <circle [attr.cx]="p.x" [attr.cy]="p.y" r="2.3" fill="var(--accent)" fill-opacity=".45" />
      }
      @if (c.avg) {
        <polyline
          [attr.points]="c.avg"
          fill="none"
          stroke="var(--accent)"
          stroke-width="2.2"
          stroke-linejoin="round"
        />
      }
      @if (!c.dots.length) {
        <text
          [attr.x]="(l + w - r) / 2"
          [attr.y]="h / 2"
          text-anchor="middle"
          font-size="12"
          fill="var(--muted)"
        >
          Log your first weigh-in to see your line
        </text>
      }
    </svg>
  `,
})
export class WeightChart {
  private readonly store = inject(TrackerStore);
  protected readonly w = W;
  protected readonly h = H;
  protected readonly l = L;
  protected readonly r = R;
  protected readonly goal = GOAL_W;

  protected readonly chart = computed(() => {
    const days = this.store.days();
    const ks = Object.keys(days)
      .filter((k) => {
        const dd = diffDays(k, START);
        return days[k].weight != null && dd >= -MARGIN_DAYS && dd <= TOTAL_DAYS + MARGIN_DAYS;
      })
      .sort();
    const vals = ks.map((k) => days[k].weight!).concat(EXPECTED, [GOAL_W]);
    const lo = Math.floor(Math.min(...vals) - 1);
    const hi = Math.ceil(Math.max(...vals) + 1);
    const x = (dd: number) =>
      L + (Math.max(0, Math.min(TOTAL_DAYS, dd)) / TOTAL_DAYS) * (W - L - R);
    const y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - B);

    const step = hi - lo > WIDE_RANGE_KG ? 5 : 2;
    const grid = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) grid.push({ v, y: y(v) });

    const avgPts = ks
      .map((k) => {
        const a = avgWeight(days, k);
        return a ? `${x(diffDays(k, START))},${y(a)}` : null;
      })
      .filter(Boolean);

    return {
      grid,
      xLabels: X_LABELS.map((s) => ({ x: x(diffDays(s, START)), label: fmtShort(s) })),
      goalY: y(GOAL_W),
      plan: EXPECTED.map((v, i) => `${x(i * 7)},${y(v)}`)
        .concat([`${x(TOTAL_DAYS)},${y(GOAL_W - PLAN_END_BELOW_GOAL)}`])
        .join(' '),
      dots: ks.map((k) => ({ k, x: x(diffDays(k, START)), y: y(days[k].weight!) })),
      avg: avgPts.length > 1 ? avgPts.join(' ') : null,
    };
  });
}
