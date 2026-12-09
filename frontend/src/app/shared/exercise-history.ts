import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { ChartSpec, RangeId, RANGES, rangeStart } from '../core/chart';
import { fmtShort } from '../core/dates';
import { setsText } from '../core/day-math';
import {
  exerciseSessions,
  Metric,
  METRICS,
  metricsFor,
  metricValue,
} from '../core/exercise-history';
import { fmtKg } from '../core/progression';
import { TrackerStore } from '../core/tracker.store';
import { LineChart } from './line-chart';

/** Recent sessions listed under the chart. */
const RECENT = 5;

/**
 * One exercise over time: a chart of its estimated max, heaviest set, volume or best set, over a chosen
 * period, and the latest sessions. Owns this feature, so it reads the store itself.
 */
@Component({
  selector: 'app-exercise-history',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LineChart],
  template: `
    @if (sessions().length) {
      <div class="chips" role="group" aria-label="What to chart">
        @for (m of metrics(); track m.id) {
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
      <app-line-chart
        [spec]="spec()"
        [label]="name() + ': ' + metricLabel() + ' over time'"
        [format]="format()"
      />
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
      <ul class="hist-list">
        @for (s of recent(); track s.date) {
          <li>
            <b>{{ day(s.date) }}</b> <span>{{ text(s.sets) }}</span>
          </li>
        }
      </ul>
    } @else {
      <p class="note">No sets logged for {{ name() }} yet.</p>
    }
  `,
})
export class ExerciseHistory {
  private readonly store = inject(TrackerStore);

  readonly exerciseId = input.required<string>();
  readonly name = input.required<string>();

  protected readonly ranges = RANGES;
  protected readonly range = signal<RangeId>('3m');
  protected readonly day = fmtShort;
  protected readonly text = setsText;

  protected readonly sessions = computed(() =>
    exerciseSessions(this.store.days(), this.exerciseId()),
  );
  protected readonly metrics = computed(() => {
    const ok = metricsFor(this.sessions());
    return METRICS.filter((m) => ok.includes(m.id));
  });
  /** The metric shown; back to the first one that fits when the exercise changes. */
  protected readonly metric = linkedSignal<Metric[], Metric>({
    source: () => this.metrics().map((m) => m.id),
    computation: (ids, prev) => (prev && ids.includes(prev.value) ? prev.value : ids[0]),
  });
  private readonly unit = computed(() => METRICS.find((m) => m.id === this.metric())!.unit);
  protected readonly metricLabel = computed(
    () => METRICS.find((m) => m.id === this.metric())!.label,
  );
  protected readonly format = computed(() => {
    const unit = this.unit();
    return (v: number) => `${fmtKg(v)} ${unit}`;
  });

  protected readonly spec = computed<ChartSpec>(() => {
    const sessions = this.sessions();
    const today = this.store.today();
    const metric = this.metric();
    return {
      from: rangeStart(this.range(), today, sessions[0]?.date ?? null),
      to: today,
      series: [
        {
          style: 'line',
          values: sessions.flatMap((s) => {
            const value = metricValue(s, metric);
            return value === null ? [] : [{ date: s.date, value }];
          }),
        },
      ],
    };
  });

  protected readonly recent = computed(() => this.sessions().slice(-RECENT).reverse());
}
