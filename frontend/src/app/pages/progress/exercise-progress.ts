import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { loggedExercises } from '../../core/exercise-history';
import { exerciseName } from '../../core/exercises';
import { TrackerStore } from '../../core/tracker.store';
import { ExerciseHistory } from '../../shared/exercise-history';

/** Strength progress: pick any exercise you've logged and see it over time. */
@Component({
  selector: 'app-exercise-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ExerciseHistory],
  host: { class: 'card ex-progress' },
  template: `
    <h2><span>Strength</span></h2>
    @if (options().length) {
      <select
        class="in sel"
        aria-label="Exercise to chart"
        (change)="chosen.set($any($event.target).value)"
      >
        @for (o of options(); track o.id) {
          <option [value]="o.id" [selected]="o.id === chosen()">{{ o.name }}</option>
        }
      </select>
      @let c = current();
      @if (c !== null) {
        <app-exercise-history class="ex-hist" [exerciseId]="c.id" [name]="c.name" />
      }
    } @else {
      <p class="note m0">Log a workout to see your lifts over time.</p>
    }
  `,
})
export class ExerciseProgress {
  private readonly store = inject(TrackerStore);

  /** Every exercise you've logged, most recently done first. */
  protected readonly options = computed(() => {
    const extras = this.store.extras();
    return loggedExercises(this.store.days()).map((id) => ({ id, name: exerciseName(id, extras) }));
  });
  /** The exercise shown: the most recent one until you pick another. */
  protected readonly chosen = linkedSignal<string[], string | null>({
    source: () => this.options().map((o) => o.id),
    computation: (ids, prev) =>
      prev?.value && ids.includes(prev.value) ? prev.value : (ids[0] ?? null),
  });
  protected readonly current = computed(
    () => this.options().find((o) => o.id === this.chosen()) ?? null,
  );
}
