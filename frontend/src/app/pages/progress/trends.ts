import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RangeId, RANGES, rangeStart } from '../../core/chart';
import { fmtKg } from '../../core/progression';
import { TrackerStore } from '../../core/tracker.store';
import { Grain, GRAINS, TREND_METRICS, TrendMetric, trendSpec } from '../../core/trends';
import { LineChart } from '../../shared/line-chart';

/** What each metric's chart explains under it. */
const LEGEND: Record<TrendMetric, string> = {
  weight: 'Dots: weigh-ins · line: trend (daily) or average · grey: plan.',
  kcal: 'Average per day; dashed: your target now.',
  protein: 'Average per day; dashed: the minimum.',
  volume: 'Total kg lifted (weight × reps of working sets).',
  workouts: 'Workouts done.',
};

/** Any daily number over time, by day, week or month, over a chosen period. */
@Component({
  selector: 'app-trends',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LineChart],
  host: { class: 'card trends' },
  template: `
    <h2><span>Trends</span></h2>
    <div class="chips" role="group" aria-label="What to chart">
      @for (m of metrics; track m.id) {
        <button
          class="chip"
          type="button"
          [attr.aria-pressed]="m.id === metric()"
          (click)="metric.set(m.id)"
        >
          {{ m.label }}
        </button>
      }
    </div>
    <div class="chips" role="group" aria-label="Group by">
      @for (g of grains; track g.id) {
        <button
          class="chip"
          type="button"
          [attr.aria-pressed]="g.id === grain()"
          (click)="grain.set(g.id)"
        >
          {{ g.label }}
        </button>
      }
    </div>
    <app-line-chart [spec]="spec()" [label]="label()" [format]="format()" />
    <div class="chips" role="group" aria-label="Period">
      @for (r of ranges; track r.id) {
        <button
          class="chip"
          type="button"
          [attr.aria-pressed]="r.id === range()"
          (click)="range.set(r.id)"
        >
          {{ r.label }}
        </button>
      }
    </div>
    <p class="note m0">{{ legend() }}</p>
  `,
})
export class Trends {
  private readonly store = inject(TrackerStore);

  protected readonly metrics = (Object.keys(TREND_METRICS) as TrendMetric[]).map((id) => ({
    id,
    label: TREND_METRICS[id].label,
  }));
  protected readonly grains = GRAINS;
  protected readonly ranges = RANGES;
  protected readonly metric = signal<TrendMetric>('weight');
  protected readonly grain = signal<Grain>('day');
  protected readonly range = signal<RangeId>('3m');

  private readonly earliest = computed(() => {
    const ks = Object.keys(this.store.days()).sort();
    return ks[0] ?? null;
  });
  protected readonly spec = computed(() => {
    const today = this.store.today();
    return trendSpec(this.store.days(), this.metric(), this.grain(), {
      from: rangeStart(this.range(), today, this.earliest()),
      to: today,
      kcalTarget: this.store.target(today).kcal,
    });
  });
  protected readonly label = computed(
    () => `${TREND_METRICS[this.metric()].label}, ${this.grain()} by ${this.grain()}`,
  );
  protected readonly format = computed(() => {
    const unit = TREND_METRICS[this.metric()].unit;
    return (v: number) => (unit ? `${fmtKg(v)} ${unit}` : fmtKg(v));
  });
  protected readonly legend = computed(() => LEGEND[this.metric()]);
}
