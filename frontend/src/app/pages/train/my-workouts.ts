import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { activeCustomWorkouts, CUSTOM_NAME_MAX } from '../../core/custom-workouts';
import { TrackerStore } from '../../core/tracker.store';

/** What the name field is for. */
type Naming = 'new' | 'rename';

/** The Train tab's free workouts: start a new empty one, open a saved one, rename or delete the one that's open. */
@Component({
  selector: 'app-my-workouts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'card my-wk' },
  template: `
    <h2><span>Free workout</span></h2>
    <div class="chips" role="group" aria-label="Free workouts">
      @for (w of workouts(); track w.id) {
        <button
          class="chip"
          type="button"
          [attr.aria-pressed]="current() === w.id"
          (click)="opened.emit(w.id)"
        >
          {{ w.name }}
        </button>
      }
      @if (naming() !== 'new') {
        <button class="chip add" type="button" (click)="startNaming('new')">
          + Start empty workout
        </button>
      }
    </div>
    @if (naming(); as mode) {
      <form class="row flow mt10" (submit)="save($event, mode, nameIn.value)">
        <input
          #nameIn
          class="in grow"
          [attr.aria-label]="mode === 'new' ? 'Name of the new workout' : 'New name'"
          placeholder="Name, e.g. Push day"
          [attr.maxlength]="nameMax"
          [value]="mode === 'rename' ? (currentWorkout()?.name ?? '') : ''"
        />
        <button class="btn small" type="submit">{{ mode === 'new' ? 'Create' : 'Rename' }}</button>
        <button class="btn ghost small" type="button" (click)="naming.set(null)">Cancel</button>
      </form>
      @if (error(); as err) {
        <p class="note bad m0" role="alert">{{ err }}</p>
      }
    } @else if (currentWorkout(); as c) {
      <div class="row flow mt10">
        <button class="btn ghost small" type="button" (click)="startNaming('rename')">
          Rename
        </button>
        <button class="btn ghost small" type="button" (click)="remove(c.id, c.name)">
          Delete workout
        </button>
      </div>
    }
  `,
})
export class MyWorkouts {
  private readonly store = inject(TrackerStore);

  /** The custom workout on screen, if one is. */
  readonly current = input<string | null>(null);
  readonly opened = output<string>();
  /** The workout on screen was deleted. */
  readonly deleted = output<void>();

  protected readonly nameMax = CUSTOM_NAME_MAX;
  protected readonly workouts = computed(() => activeCustomWorkouts(this.store.customWorkouts()));
  protected readonly currentWorkout = computed(() =>
    this.workouts().find((w) => w.id === this.current()),
  );
  /** Whether the name field is open, and for what; closed when another workout opens. */
  protected readonly naming = linkedSignal<string | null, Naming | null>({
    source: this.current,
    computation: () => null,
  });
  protected readonly error = signal<string | null>(null);

  protected startNaming(mode: Naming) {
    this.error.set(null);
    this.naming.set(mode);
  }

  protected save(e: Event, mode: Naming, name: string) {
    e.preventDefault();
    if (!name.trim()) {
      this.error.set('Give the workout a name.');
      return;
    }
    if (mode === 'rename') {
      this.store.renameWorkout('free', this.current()!, name);
      this.naming.set(null);
      return;
    }
    const id = this.store.createWorkout('free', name);
    if (!id) {
      this.error.set("Couldn't make another workout: delete one you no longer use.");
      return;
    }
    this.naming.set(null);
    this.opened.emit(id);
  }

  protected remove(id: string, name: string) {
    if (!confirm(`Delete "${name}"? Days you logged it on keep their sets.`)) return;
    this.store.archiveWorkout('free', id);
    this.deleted.emit();
  }
}
