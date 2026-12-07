import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CUSTOM_SPLIT, OWN_SPLIT } from '../../core/custom-workouts';
import { Split, WorkoutDef } from '../../core/splits';
import { WorkoutChoice } from '../../core/workout-choice';

/** The Train tab's split card: its workouts (a program's, or your own split's days) and how to progress. */
@Component({
  selector: 'app-workout-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  host: { class: 'card' },
  template: `
    <h2>
      <span>{{ title() }}</span>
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
          <a routerLink="/settings">{{ isOwn() ? 'Edit your split' : 'Change split' }}</a>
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

  protected readonly custom = CUSTOM_SPLIT;
  protected readonly isOwn = computed(() => this.program().id === OWN_SPLIT);
  /** "GZCLP split", or "My split" for your own. */
  protected readonly title = computed(() =>
    this.isOwn() ? this.program().name : `${this.program().name} split`,
  );
}
