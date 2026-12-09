import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { measurementSeries, partSummaries, setMeasurement } from '../../core/body';
import { rangeStart } from '../../core/chart';
import { fmtShort } from '../../core/dates';
import { BodyPart, MEASURE_MAX, MEASURE_MIN, toCm } from '../../core/day.model';
import { parseDecimal } from '../../core/numbers';
import { TrackerStore } from '../../core/tracker.store';
import { LineChart } from '../../shared/line-chart';

/** Body measurements: log them on the day shown, see each part's latest size, change and chart. */
@Component({
  selector: 'app-measurements-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LineChart],
  host: { class: 'card body-card' },
  template: `
    <h2><span>Measurements</span><span>cm</span></h2>
    <p class="note m0">
      Measure in the morning, before eating, tape snug but not tight. Logged on {{ day() }}.
    </p>
    <div class="measure-grid">
      @for (p of parts(); track p.id) {
        <label class="measure">
          <span>
            <b>{{ p.label }}</b>
            <small class="note">{{ p.how }}</small>
          </span>
          <input
            class="in num"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            [value]="today()[p.id] ?? ''"
            [placeholder]="p.latest === null ? '' : p.latest.cm"
            [attr.aria-label]="p.label + ' in cm'"
            (change)="save(p.id, $any($event.target).value)"
          />
          <small class="note change">
            @if (p.change !== null) {
              {{ p.change > 0 ? '+' : '' }}{{ p.change }} since start
            }
          </small>
        </label>
      }
    </div>
    @if (error(); as e) {
      <p class="note bad m0" role="alert">{{ e }}</p>
    }
    <div class="chips" role="group" aria-label="Body part to chart">
      @for (p of parts(); track p.id) {
        <button
          class="chip"
          type="button"
          [attr.aria-pressed]="p.id === charted()"
          (click)="charted.set(p.id)"
        >
          {{ p.label }}
        </button>
      }
    </div>
    <app-line-chart
      [spec]="spec()"
      [label]="'Your ' + charted() + ' over time'"
      [format]="cm"
      emptyText="Log this measurement to see your line"
    />
  `,
})
export class MeasurementsCard {
  private readonly store = inject(TrackerStore);

  protected readonly parts = computed(() => partSummaries(this.store.days()));
  protected readonly today = computed(() => this.store.curDay().measurements);
  protected readonly day = computed(() => fmtShort(this.store.cur()));
  protected readonly charted = signal<BodyPart>('waist');
  protected readonly error = signal<string | null>(null);
  protected readonly cm = (v: number) => `${v} cm`;

  protected readonly spec = computed(() => {
    const values = measurementSeries(this.store.days(), this.charted());
    const today = this.store.today();
    return {
      from: rangeStart('all', today, values[0]?.date ?? null),
      to: today,
      series: [{ style: 'line' as const, values }],
    };
  });

  /** Saves a typed size; empty clears it, anything implausible is not saved. */
  protected save(part: BodyPart, raw: string) {
    const typed = raw.trim();
    const cm = toCm(parseDecimal(typed));
    if (typed && cm === null) {
      this.error.set(`Not saved: enter centimetres between ${MEASURE_MIN} and ${MEASURE_MAX}.`);
      return;
    }
    this.error.set(null);
    this.store.update(this.store.cur(), (d) => setMeasurement(d, part, cm));
  }
}
