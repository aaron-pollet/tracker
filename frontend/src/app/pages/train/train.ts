import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { defaultOption, filled, suggestWorkout, workoutDone } from '../../core/day-math';
import { slotChoices, workoutKey } from '../../core/exercises';
import { findSplit, findWorkout } from '../../core/splits';
import { TrackerStore } from '../../core/tracker.store';
import {
  clearWorkout,
  enterSet,
  isWorkout,
  removeExerciseSets,
  SetTarget,
  toggleWarmup,
} from '../../core/workout-session';
import { AddExercise } from './add-exercise';
import { ExerciseCard, SetInput } from './exercise-card';
import { ExerciseRow, extraRow, programRow, RowContext, slotChoiceIds } from './exercise-row';
import { WorkoutTimer } from './workout-timer';

/** The Train tab: pick the day's workout, time it and log its sets. */
@Component({
  selector: 'app-train',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ExerciseCard, WorkoutTimer, AddExercise],
  template: `
    <section class="card">
      <h2>
        <span>{{ split().name }} split</span>
        @if (done()) {
          <span class="pill">✓ logged</span>
        }
      </h2>
      <div class="seg" role="group" aria-label="Choose workout">
        @for (w of split().workouts; track w.id) {
          <button
            type="button"
            [attr.aria-pressed]="workout().id === w.id"
            (click)="pick.set(w.id)"
          >
            {{ w.name }}
          </button>
        }
        <button type="button" aria-pressed="false" (click)="clear()">Clear</button>
      </div>
      <p class="note mt10">
        Suggested next: <b>{{ suggested().name }}</b>.
        {{
          split().progression ??
            'Hit the top of the rep range on every set, then add weight next time.'
        }}
        @if (split().id !== store.activeSplitId()) {
          This day was logged with the {{ split().name }} split.
        } @else {
          <a routerLink="/settings">Change split</a>
        }
      </p>
    </section>

    <app-workout-timer [split]="split()" [workout]="workout()" (chosen)="pick.set($event)" />

    @for (block of blocks(); track $index; let b = $index) {
      <section class="card">
        @if (blocks().length > 1) {
          <h2>
            <span>Block {{ b + 1 }} of {{ blocks().length }}</span>
          </h2>
        }
        @for (r of block; track r.slot.id) {
          <app-exercise-card
            [row]="r"
            (swap)="swap(r.slot.id, $event)"
            (addSet)="addSet(r.slot.id)"
            (entry)="enter(r, $event)"
            (warmup)="toggleWarmup(r, $event)"
            (note)="store.setNote(r.noteKey, $event)"
          />
        }
      </section>
    }

    <section class="card extras">
      <h2><span>Extra exercises</span></h2>
      <p class="note mt0">Added by you, on top of the program.</p>
      @for (r of extras(); track r.opt.id) {
        <app-exercise-card
          [row]="r"
          (addSet)="addSet(r.slot.id)"
          (entry)="enter(r, $event)"
          (warmup)="toggleWarmup(r, $event)"
          (note)="store.setNote(r.noteKey, $event)"
          (remove)="removeExtra(r)"
        />
      }
      @if (adding()) {
        <app-add-exercise
          [split]="split().id"
          [workout]="workout()"
          [used]="inUse()"
          (closed)="adding.set(false)"
        />
      } @else {
        <button class="btn ghost" type="button" (click)="adding.set(true)">+ Add exercise</button>
        <p class="note mt10">
          Added exercises come back every time you do {{ workout().name }} in this split, until you
          remove them.
        </p>
      }
    </section>
  `,
})
export class Train {
  protected readonly store = inject(TrackerStore);
  private readonly day = this.store.curDay;

  /** A day already logged keeps its own split; otherwise the active split applies. */
  protected readonly split = computed(() => {
    const w = this.day().workout;
    return w ? findSplit(w.split) : this.store.activeSplit();
  });

  /** A workout picked on screen but not typed into yet; reset when the date changes. */
  protected readonly pick = linkedSignal<string, string | null>({
    source: this.store.cur,
    computation: () => null,
  });

  protected readonly suggested = computed(() =>
    suggestWorkout(this.store.days(), this.store.cur(), this.split()),
  );

  protected readonly workout = computed(
    () =>
      findWorkout(this.split(), this.pick()) ??
      findWorkout(this.split(), this.day().workout?.type) ??
      this.suggested(),
  );

  protected readonly done = computed(() => workoutDone(this.day()));

  /** Identifies the day and workout on screen; per-screen choices reset when it changes. */
  private readonly screen = () => `${this.store.cur()}|${this.workout().id}`;

  /** Exercises swapped in on screen (slot id -> exercise id). */
  private readonly swaps = linkedSignal<string, Record<string, string>>({
    source: this.screen,
    computation: () => ({}),
  });

  /** Set rows added with "+ Set" (slot id -> count). */
  private readonly addedRows = linkedSignal<string, Record<string, number>>({
    source: this.screen,
    computation: () => ({}),
  });

  protected readonly adding = linkedSignal<string, boolean>({
    source: this.screen,
    computation: () => false,
  });

  /** Exercises you added to this workout of the split. */
  private readonly extraDefs = computed(
    () => this.store.extras()[workoutKey(this.split().id, this.workout().id)] ?? [],
  );

  private readonly rowContext = computed<RowContext>(() => {
    const w = this.day().workout;
    return {
      days: this.store.days(),
      date: this.store.cur(),
      split: this.split().id,
      workout: this.workout().id,
      sets: w && isWorkout(w, this.split().id, this.workout().id) ? w.sets : {},
      addedRows: this.addedRows(),
      notes: this.store.notes(),
    };
  });

  protected readonly blocks = computed(() => {
    const ctx = this.rowContext();
    const workout = this.workout();
    const extraIds = this.extraDefs().map((x) => x.id);
    return workout.blocks.map((block) =>
      block.map((slot) => {
        const choices = slotChoices(workout, slot, extraIds);
        const all = [...choices.program, ...choices.similar];
        const id = this.swaps()[slot.id] ?? defaultOption(ctx.days, ctx.date, all);
        const opt = all.find((o) => o.id === id) ?? choices.program[0];
        return programRow(ctx, slot, opt, choices);
      }),
    );
  });

  protected readonly extras = computed(() => {
    const ctx = this.rowContext();
    return this.extraDefs().map((x) => extraRow(ctx, x));
  });

  /** Every exercise in this workout: the program's options, what's shown in each slot, and the extras. */
  protected readonly inUse = computed<ReadonlySet<string>>(
    () =>
      new Set([
        ...this.workout().blocks.flatMap((b) => b.flatMap((s) => s.options.map((o) => o.id))),
        ...this.blocks().flatMap((b) => b.map((r) => r.opt.id)),
        ...this.extraDefs().map((x) => x.id),
      ]),
  );

  protected swap(slotId: string, exerciseId: string) {
    this.swaps.update((c) => ({ ...c, [slotId]: exerciseId }));
  }

  protected addSet(slotId: string) {
    this.addedRows.update((x) => ({ ...x, [slotId]: (x[slotId] ?? 0) + 1 }));
  }

  protected enter(r: ExerciseRow, e: SetInput) {
    const at = this.setTarget(r);
    this.store.update(this.store.cur(), (d) => enterSet(d, at, e.index, e.field, e.value));
  }

  protected toggleWarmup(r: ExerciseRow, index: number) {
    const at = this.setTarget(r);
    this.store.update(this.store.cur(), (d) => toggleWarmup(d, at, index));
  }

  private setTarget(r: ExerciseRow): SetTarget {
    return {
      split: this.split().id,
      type: this.workout().id,
      slotChoices: slotChoiceIds(r),
      exerciseId: r.opt.id,
    };
  }

  protected removeExtra(r: ExerciseRow) {
    const loggedToday = r.mine.some(filled);
    const where = `${r.opt.name} from ${this.workout().name}`;
    const msg = loggedToday
      ? `Remove ${where}? Today's sets for it are deleted; earlier logs stay in your history.`
      : `Remove ${where}? Earlier logs stay in your history.`;
    if (!confirm(msg)) return;
    if (loggedToday) {
      this.store.update(this.store.cur(), (d) => removeExerciseSets(d, r.opt.id));
    }
    this.store.removeExtra(this.split().id, this.workout().id, r.opt.id);
  }

  /** Clears the day's workout; asks first when that throws away logged sets or a timer. */
  protected clear() {
    const w = this.day().workout;
    if (
      (this.done() || w?.startedAt) &&
      !confirm("Clear this day's workout? Its logged sets and timer are removed.")
    ) {
      return;
    }
    this.store.update(this.store.cur(), clearWorkout);
    this.pick.set(null);
  }
}
