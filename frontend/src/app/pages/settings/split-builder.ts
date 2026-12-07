import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CUSTOM_NAME_MAX, OWN_SPLIT } from '../../core/custom-workouts';
import { workoutKey } from '../../core/exercises';
import { WorkoutDef } from '../../core/splits';
import { TrackerStore } from '../../core/tracker.store';
import { AddExercise } from '../../shared/add-exercise';

/** Builds your own split in Settings: its days, and each day's exercises with their sets and reps. */
@Component({
  selector: 'app-split-builder',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AddExercise],
  host: { class: 'card' },
  template: `
    <h2><span>Build your split</span></h2>
    <p class="note mt0">
      Add a day for each workout in your rotation, then its exercises. The Train tab suggests the
      next day in order; anything you change here shows there at once.
    </p>
    @for (d of days(); track d.day.id) {
      <div class="day-b">
        @if (renaming() === d.day.id) {
          <form class="row flow" (submit)="rename($event, d.day.id, renameIn.value)">
            <input
              #renameIn
              class="in grow"
              aria-label="New name for the day"
              [attr.maxlength]="nameMax"
              [value]="d.day.name"
            />
            <button class="btn small" type="submit">Save</button>
            <button class="btn ghost small" type="button" (click)="renaming.set(null)">
              Cancel
            </button>
          </form>
        } @else {
          <div class="row spread">
            <b>{{ d.day.name }}</b>
            <span class="row">
              <button class="btn ghost small" type="button" (click)="renaming.set(d.day.id)">
                Rename
              </button>
              @if (days().length > 1) {
                <button class="btn ghost small" type="button" (click)="removeDay(d.day)">
                  Delete day
                </button>
              }
            </span>
          </div>
        }
        <ul class="day-ex">
          @for (x of d.exercises; track x.id) {
            <li>
              <span class="grow">{{ x.name }}</span>
              <span class="num">{{ x.sets }} × {{ x.reps || '–' }}</span>
              <button
                class="btn ghost small"
                type="button"
                [attr.aria-label]="'Remove ' + x.name + ' from ' + d.day.name"
                (click)="removeExercise(d.day, x.id, x.name)"
              >
                Remove
              </button>
            </li>
          } @empty {
            <li class="note">No exercises yet.</li>
          }
        </ul>
        @if (adding() === d.day.id) {
          <app-add-exercise
            [split]="own"
            [workout]="d.day"
            [used]="d.used"
            (closed)="adding.set(null)"
          />
        } @else {
          <button class="btn ghost small" type="button" (click)="adding.set(d.day.id)">
            + Add exercise
          </button>
        }
      </div>
    }
    <form class="row flow day-b" (submit)="addDay($event, dayIn)">
      <input
        #dayIn
        class="in grow"
        aria-label="Name of the new day"
        [attr.maxlength]="nameMax"
        [placeholder]="'e.g. Day ' + (days().length + 1) + ', Upper, Push'"
      />
      <button class="btn small" type="submit">+ Add day</button>
    </form>
    @if (error(); as err) {
      <p class="note bad mt8" role="alert">{{ err }}</p>
    }
  `,
})
export class SplitBuilder {
  private readonly store = inject(TrackerStore);

  protected readonly own = OWN_SPLIT;
  protected readonly nameMax = CUSTOM_NAME_MAX;
  /** The day whose name is being edited, and the day an exercise is being added to. */
  protected readonly renaming = signal<string | null>(null);
  protected readonly adding = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  /** Each day with its exercises. */
  protected readonly days = computed(() => {
    const extras = this.store.extras();
    return this.store.splitFor(OWN_SPLIT).workouts.map((day) => {
      const exercises = extras[workoutKey(OWN_SPLIT, day.id)] ?? [];
      return { day, exercises, used: new Set(exercises.map((x) => x.id)) };
    });
  });

  protected addDay(e: Event, input: HTMLInputElement) {
    e.preventDefault();
    const name = input.value.trim() || `Day ${this.days().length + 1}`;
    const id = this.store.createWorkout('splitDay', name);
    if (!id) {
      this.error.set("Couldn't add another day: delete one you no longer use.");
      return;
    }
    this.error.set(null);
    input.value = '';
    this.adding.set(id);
  }

  protected rename(e: Event, id: string, name: string) {
    e.preventDefault();
    this.store.renameWorkout('splitDay', id, name);
    this.renaming.set(null);
  }

  protected removeDay(day: WorkoutDef) {
    if (!confirm(`Delete ${day.name}? Days you logged it on keep their sets.`)) return;
    this.store.archiveWorkout('splitDay', day.id);
  }

  protected removeExercise(day: WorkoutDef, id: string, name: string) {
    if (!confirm(`Remove ${name} from ${day.name}? Earlier logs stay in your history.`)) return;
    this.store.removeExtra(OWN_SPLIT, day.id, id);
  }
}
