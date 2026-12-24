import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { findSplit, HOME_SPLIT } from '../../core/splits';
import { WorkoutChoice } from '../../core/workout-choice';

/** The Train tab's home workouts: start one on a day you can't make it to the gym, whatever your split. */
@Component({
  selector: 'app-home-workouts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'card' },
  template: `
    <h2><span>At home</span></h2>
    <div class="seg" role="group" aria-label="Home workouts">
      @for (w of home.workouts; track w.id) {
        <button
          type="button"
          [attr.aria-pressed]="current().split === home.id && current().id === w.id"
          (click)="picked.emit({ split: home.id, id: w.id })"
        >
          {{ w.name }}
        </button>
      }
    </div>
    <p class="note mt10">{{ home.description }}</p>
  `,
})
export class HomeWorkouts {
  /** The workout on screen. */
  readonly current = input.required<WorkoutChoice>();

  readonly picked = output<WorkoutChoice>();

  protected readonly home = findSplit(HOME_SPLIT);
}
