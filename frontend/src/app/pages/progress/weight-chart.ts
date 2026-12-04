import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { diffDays, fmtShort } from '../../core/dates';
import { avgWeight } from '../../core/day-math';
import { EXPECTED, GOAL_W, START, WEEKS } from '../../core/plan';
import { TrackerStore } from '../../core/tracker.store';

const W = 340, H = 190, L = 34, R = 8, T = 10, B = 24;
const TOTAL_DAYS = WEEKS * 7;
const X_LABELS = ['2026-12-07', '2027-02-01', '2027-04-05', '2027-06-21'];

/** Plan line, daily weigh-ins as dots and the 7-day average as a line. */
@Component({
  selector: 'app-weight-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = chart();
    <svg class="chart" [attr.viewBox]="'0 0 ' + w + ' ' + h" role="img" aria-label="Your weight against the plan">
      @for (g of c.grid; track g.v) {
        <line [attr.x1]="l" [attr.x2]="w - r" [attr.y1]="g.y" [attr.y2]="g.y" stroke="var(--line)" stroke-width="1" />
        <text [attr.x]="l - 6" [attr.y]="g.y + 4" text-anchor="end" font-size="10" fill="var(--muted)">{{ g.v }}</text>
      }
      @for (x of c.xLabels; track x.label) {
        <text [attr.x]="x.x" [attr.y]="h - 6" text-anchor="middle" font-size="10" fill="var(--muted)">{{ x.label }}</text>
      }
      <line [attr.x1]="l" [attr.x2]="w - r" [attr.y1]="c.goalY" [attr.y2]="c.goalY" stroke="var(--good)" stroke-dasharray="3 3" stroke-width="1" />
      <text [attr.x]="w - r" [attr.y]="c.goalY - 4" text-anchor="end" font-size="10" fill="var(--good)">goal {{ goal }}</text>
      <polyline [attr.points]="c.plan" fill="none" stroke="var(--muted)" stroke-width="1.5" stroke-opacity=".6" />
      @for (p of c.dots; track p.k) {
        <circle [attr.cx]="p.x" [attr.cy]="p.y" r="2.3" fill="var(--accent)" fill-opacity=".45" />
      }
      @if (c.avg) {
        <polyline [attr.points]="c.avg" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linejoin="round" />
      }
      @if (!c.dots.length) {
        <text [attr.x]="(l + w - r) / 2" [attr.y]="h / 2" text-anchor="middle" font-size="12" fill="var(--muted)">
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
      .filter((k) => days[k].weight && diffDays(k, START) >= -14 && diffDays(k, START) <= TOTAL_DAYS + 14)
      .sort();
    const vals = ks.map((k) => days[k].weight!).concat(EXPECTED, [GOAL_W]);
    const lo = Math.floor(Math.min(...vals) - 1);
    const hi = Math.ceil(Math.max(...vals) + 1);
    const x = (dd: number) => L + (Math.max(0, Math.min(TOTAL_DAYS, dd)) / TOTAL_DAYS) * (W - L - R);
    const y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - B);

    const step = hi - lo > 16 ? 5 : 2;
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
        .concat([`${x(TOTAL_DAYS)},${y(GOAL_W - 0.5)}`])
        .join(' '),
      dots: ks.map((k) => ({ k, x: x(diffDays(k, START)), y: y(days[k].weight!) })),
      avg: avgPts.length > 1 ? avgPts.join(' ') : null,
    };
  });
}
