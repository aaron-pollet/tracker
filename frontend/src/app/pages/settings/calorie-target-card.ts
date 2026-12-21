import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ADAPT_DAYS, adaptiveSummary, KCAL_MODES } from '../../core/adaptive';
import { r0 } from '../../core/day-math';
import { targetFor } from '../../core/plan';
import { TrackerStore } from '../../core/tracker.store';

/** Choosing how the daily kcal target is set, with what the adaptive estimate says right now. */
@Component({
  selector: 'app-calorie-target-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'card' },
  template: `
    <h2>
      <span>Calorie target</span><span>today {{ r0(today().kcal) }} kcal</span>
    </h2>
    <div class="seg" role="group" aria-label="Calorie target">
      @for (m of modes; track m.id) {
        <button
          type="button"
          [attr.aria-pressed]="store.kcalMode() === m.id"
          (click)="store.setKcalMode(m.id)"
        >
          {{ m.label }}
        </button>
      }
    </div>
    <p class="note mt10">
      @if (store.kcalMode() === 'plan') {
        The plan's fixed weekly target ({{ plan().kcal }} kcal this week).
      } @else {
        Estimated from the food you logged and your weight trend over the last {{ adaptDays }}
        days, and recalculated every day.
      }
    </p>
    <p class="note m0"><b>Adaptive estimate:</b> {{ summary() }}</p>
  `,
})
export class CalorieTargetCard {
  protected readonly store = inject(TrackerStore);
  protected readonly r0 = r0;
  protected readonly modes = KCAL_MODES;
  protected readonly adaptDays = ADAPT_DAYS;
  protected readonly today = computed(() => this.store.target(this.store.today()));
  protected readonly plan = computed(() => targetFor(this.store.today()));
  protected readonly summary = computed(() => adaptiveSummary(this.store.adaptive()));
}
