import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CUSTOM_SPLIT } from '../../core/custom-workouts';
import { Split, WorkoutDef } from '../../core/splits';
import { WorkoutChoice } from '../../core/workout-choice';
import { MyWorkouts } from './my-workouts';

/** The Train tab's header: the program's workouts, your own workouts, and how to progress. */
@Component({
  selector: 'app-workout-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MyWorkouts],
  host: { class: 'card' },
  template: `
    <h2>
      <span>{{ program().name }} split</span>
      @if (done()) {
        <span class="pill">✓ logged</span>
      }
    </h2>
    <div class="seg" role="group" aria-label="Choose workout">
      @for (w of program().workouts; track w.id) {
        <button
          type="button"
          [attr.aria-pressed]="current().split === program().id && current().id === w.id"
          (click)="picked.emit({ split: program().id, id: w.id })"
        >
          {{ w.name }}
        </button>
      }
      <button type="button" aria-pressed="false" (click)="cleared.emit()">Clear</button>
    </div>
    <app-my-workouts
      [current]="current().split === custom ? current().id : null"
      (opened)="picked.emit({ split: custom, id: $event })"
      (deleted)="deleted.emit()"
    />
    @if (current().split === custom) {
      <p class="note mt10">
        Your own workout. Each exercise shows what to try next time; tap “How to progress” for the
        rule.
      </p>
    } @else {
      <p class="note mt10">
        Suggested next: <b>{{ suggested().name }}</b>.
        {{
          program().progression ??
            'Hit the top of the rep range on every set, then add weight next time.'
        }}
        @if (program().id !== activeSplitId()) {
          This day was logged with the {{ program().name }} split.
        } @else {
          <a routerLink="/settings">Change split</a>
        }
      </p>
    }
  `,
})
export class WorkoutPicker {
  /** The program split (the day's, or the active one) and the workout on screen. */
  readonly program = input.required<Split>();
  readonly current = input.required<WorkoutChoice>();
  readonly suggested = input.required<WorkoutDef>();
  readonly activeSplitId = input.required<string>();
  readonly done = input.required<boolean>();

  readonly picked = output<WorkoutChoice>();
  readonly cleared = output<void>();
  /** The custom workout on screen was deleted. */
  readonly deleted = output<void>();

  protected readonly custom = CUSTOM_SPLIT;
}
