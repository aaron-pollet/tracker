import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  customExerciseId,
  EXERCISE_NAMES,
  EXTRA_MAX,
  searchCatalog,
  workoutKey,
} from '../../core/exercises';
import { WorkoutDef } from '../../core/splits';
import { TrackerStore } from '../../core/tracker.store';

const CUSTOM = 'custom';

/** Search the catalog (or type your own name) and add it as an extra exercise to a split's workout. */
@Component({
  selector: 'app-add-exercise',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="stack add-ex" (submit)="add($event)">
      <label class="f" for="exSearch"
        >Exercise
        <input
          class="in"
          id="exSearch"
          type="search"
          autocomplete="off"
          enterkeyhint="search"
          placeholder="Search, e.g. row, curl, calf"
          [value]="query()"
          (input)="query.set($any($event.target).value)"
          (keydown.enter)="$event.preventDefault()"
        />
      </label>
      <div class="ex-results" role="listbox" aria-label="Exercises">
        @for (g of results(); track g.label) {
          <div class="ex-group" role="presentation">{{ g.label }}</div>
          @for (x of g.items; track x.id) {
            <button
              type="button"
              role="option"
              class="ex-result"
              [class.on]="picked() === x.id"
              [attr.aria-selected]="picked() === x.id"
              [disabled]="x.used"
              [attr.aria-disabled]="x.used"
              (click)="picked.set(x.id)"
            >
              {{ x.name }}
              @if (x.used) {
                <span class="ex-used">in this workout</span>
              }
            </button>
          }
        } @empty {
          <p class="note m0 ex-none">Nothing in the list matches "{{ typed() }}".</p>
        }
        @if (typed()) {
          <button
            type="button"
            role="option"
            class="ex-result custom"
            [class.on]="picked() === custom"
            [attr.aria-selected]="picked() === custom"
            (click)="picked.set(custom)"
          >
            + Add "{{ typed() }}" as your own exercise
          </button>
        }
      </div>
      @if (pickedName(); as n) {
        <p class="note m0">
          Selected: <b>{{ n }}</b>
        </p>
      }
      <div class="row">
        <label class="f grow" for="exSets"
          >Sets
          <input
            class="in num"
            id="exSets"
            name="sets"
            type="number"
            inputmode="numeric"
            min="1"
            max="20"
            value="3"
            required
          />
        </label>
        <label class="f grow" for="exReps"
          >Reps
          <input class="in" id="exReps" name="reps" maxlength="20" value="8–12" />
        </label>
      </div>
      @if (error(); as err) {
        <p class="note bad m0" role="alert">{{ err }}</p>
      }
      <div class="row">
        <button class="btn" type="submit">Add to {{ workout().name }}</button>
        <button class="btn ghost" type="button" (click)="closed.emit()">Cancel</button>
      </div>
    </form>
  `,
})
export class AddExercise {
  private readonly store = inject(TrackerStore);

  readonly split = input.required<string>();
  readonly workout = input.required<WorkoutDef>();
  /** Exercise ids already in the workout: listed, but not pickable. */
  readonly used = input.required<ReadonlySet<string>>();
  readonly closed = output<void>();

  protected readonly custom = CUSTOM;
  protected readonly query = signal('');
  protected readonly picked = signal('');
  protected readonly error = signal<string | null>(null);

  protected readonly typed = computed(() => this.query().trim().slice(0, 60));
  protected readonly results = computed(() => searchCatalog(this.query(), this.used()));
  protected readonly pickedName = computed(() =>
    this.picked() === CUSTOM ? this.typed() : (EXERCISE_NAMES[this.picked()] ?? ''),
  );

  protected add(e: Event) {
    e.preventDefault();
    const form = new FormData(e.target as HTMLFormElement);
    const isCustom = this.picked() === CUSTOM;
    const name = this.pickedName();
    const id = isCustom ? customExerciseId(name) : this.picked();
    const problem = this.problemWith(id, name, isCustom);
    if (problem) {
      this.error.set(problem);
      return;
    }
    const sets = Math.min(20, Math.max(1, Math.round(Number(form.get('sets')) || 3)));
    const reps = String(form.get('reps') ?? '').trim();
    if (this.store.addExtra(this.split(), this.workout().id, { id, name, sets, reps })) {
      this.closed.emit();
    } else {
      this.error.set("Couldn't add that exercise.");
    }
  }

  private problemWith(id: string, name: string, isCustom: boolean): string | null {
    if (!id || !name) {
      return isCustom
        ? 'Give the exercise a name with letters or numbers.'
        : 'Search and tap an exercise first.';
    }
    const count = this.store.extras()[workoutKey(this.split(), this.workout().id)]?.length ?? 0;
    if (count >= EXTRA_MAX) return `A workout can have up to ${EXTRA_MAX} extra exercises.`;
    if (this.used().has(id)) return `${name} is already in this workout.`;
    return null;
  }
}
