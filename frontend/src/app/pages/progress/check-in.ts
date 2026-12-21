import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { weeklyCheckIn } from '../../core/check-in';
import { fmtShort } from '../../core/dates';
import { TrackerStore } from '../../core/tracker.store';

/** The last 7 days in numbers, against the plan, with what to change. */
@Component({
  selector: 'app-check-in',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'card check-in', id: 'check-in' },
  template: `
    @let c = check();
    <h2>
      <span>Weekly check-in</span><span>{{ day(c.from) }} – {{ day(c.to) }}</span>
    </h2>
    <div class="stats">
      <div class="stat">
        <b>Trend</b>
        <span class="num">{{ c.trend === null ? '–' : c.trend.toFixed(1) }}</span>
      </div>
      <div class="stat">
        <b>Change</b>
        <span class="num" [class.good]="c.change !== null && c.change < 0">
          {{ c.change === null ? '–' : signed(c.change) }}
        </span>
        <small class="note">plan {{ signed(c.planned) }}</small>
      </div>
      <div class="stat">
        <b>kcal / day</b>
        <span class="num">{{ c.kcal === null ? '–' : round(c.kcal) }}</span>
        <small class="note">target {{ c.kcalTarget }}</small>
      </div>
    </div>
    <p class="note mt8">
      {{ c.weighIns }} weigh-in{{ c.weighIns === 1 ? '' : 's' }} · protein
      {{ c.protein === null ? '–' : round(c.protein) + ' g' }} a day · {{ c.workouts }} workout{{
        c.workouts === 1 ? '' : 's'
      }}
      · {{ c.tennis }} tennis
    </p>
    <ul class="advice-list" [class]="c.status">
      @for (a of c.advice; track a) {
        <li>{{ a }}</li>
      }
    </ul>
  `,
})
export class CheckInCard {
  private readonly store = inject(TrackerStore);
  protected readonly check = computed(() => {
    const today = this.store.today();
    return weeklyCheckIn(this.store.days(), today, this.store.target(today).kcal);
  });
  protected readonly day = fmtShort;
  protected readonly round = Math.round;
  protected signed(n: number) {
    return `${n > 0 ? '+' : ''}${n.toFixed(1)} kg`;
  }
}
