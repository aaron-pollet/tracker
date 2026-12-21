import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { r0, workoutDone } from '../../core/day-math';
import { workoutSummary } from '../../core/exercise-history';
import { exerciseName } from '../../core/exercises';
import { Split, WorkoutDef } from '../../core/splits';
import { TrackerStore } from '../../core/tracker.store';
import {
  CANCEL_WINDOW_MS,
  clearWorkout,
  finishTimer,
  isWorkout,
  resumeTimer,
  startTimer,
  untickedSets,
  workoutTimer,
} from '../../core/workout-session';

/**
 * Start / Finish for the workout on screen, with a running clock. Finishing within 20 seconds of starting
 * asks whether to cancel the workout instead.
 */
@Component({
  selector: 'app-workout-timer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'card timer-card' },
  template: `
    @let t = timer();
    @switch (t.state) {
      @case ('idle') {
        <div class="timer">
          <button class="btn" type="button" (click)="start()">Start workout</button>
          <span class="note">Starts the timer for {{ workout().name }}.</span>
        </div>
      }
      @case ('running') {
        <div class="timer">
          <span class="clock num" role="timer" aria-label="Workout time">{{ t.clock }}</span>
          <span class="note grow">since {{ t.from }}</span>
          <button class="btn" type="button" (click)="finish()">Finish workout</button>
        </div>
      }
      @case ('done') {
        <div class="timer">
          <span class="grow">
            <b>✓ Finished</b> in <span class="num">{{ t.clock }}</span>
            <span class="note"> · {{ t.from }}–{{ t.to }}</span>
          </span>
          <button class="btn ghost small" type="button" (click)="resume()">Resume</button>
        </div>
        @let sum = summary();
        @if (sum.sets) {
          <div class="summary">
            <span class="note">
              {{ sum.sets }} working sets · {{ r0(sum.volume) }} kg moved ·
              {{ sum.records.length }} record{{ sum.records.length === 1 ? '' : 's' }}
            </span>
            @if (sum.records.length) {
              <ul>
                @for (r of sum.records; track r.name) {
                  <li>
                    🏆 <b>{{ r.name }}</b>: {{ r.text }}
                  </li>
                }
              </ul>
            }
          </div>
        }
      }
    }
    @let seconds = askCancel();
    @if (seconds !== null) {
      <div class="cancel-q" role="alertdialog" aria-labelledby="cancelQ">
        <p id="cancelQ" class="m0">
          <b>You started this workout {{ seconds }} second{{ seconds === 1 ? '' : 's' }} ago.</b>
          Do you want to cancel it?
          @if (logged()) {
            The sets you logged today are removed.
          }
        </p>
        <div class="row flow">
          <button class="btn danger" type="button" (click)="cancel()">Cancel workout</button>
          <button class="btn ghost" type="button" (click)="finishNow()">Finish anyway</button>
          <button class="btn ghost" type="button" (click)="askCancel.set(null)">Keep going</button>
        </div>
      </div>
    }
  `,
})
export class WorkoutTimer {
  private readonly store = inject(TrackerStore);

  readonly split = input.required<Split>();
  readonly workout = input.required<WorkoutDef>();
  /** The day now holds this workout (the page should keep showing it). */
  readonly chosen = output<string>();

  /** Current time; only ticks while the clock runs. */
  private readonly now = signal(Date.now());

  /** The day's workout, if it's the one on screen. */
  private readonly session = computed(() => {
    const w = this.store.curDay().workout;
    return isWorkout(w, this.split().id, this.workout().id) ? w : null;
  });

  private readonly running = computed(
    () => !!this.session()?.startedAt && !this.session()?.finishedAt,
  );
  protected readonly timer = computed(() => workoutTimer(this.session(), this.now()));
  protected readonly logged = computed(() => workoutDone(this.store.curDay()));
  protected readonly r0 = r0;

  /** The finished workout in numbers: sets, kg moved and personal records. */
  protected readonly summary = computed(() => {
    const extras = this.store.extras();
    return workoutSummary(this.store.days(), this.store.cur(), (id) => exerciseName(id, extras));
  });

  /** Seconds since the start, while asking whether to cancel; reset when the day or workout changes. */
  protected readonly askCancel = linkedSignal<string, number | null>({
    source: () => `${this.store.cur()}|${this.workout().id}`,
    computation: () => null,
  });

  constructor() {
    effect((onCleanup) => {
      if (!this.running()) return;
      const id = setInterval(() => this.now.set(Date.now()), 1000);
      onCleanup(() => clearInterval(id));
    });
  }

  protected start() {
    const split = this.split().id;
    const type = this.workout().id;
    const day = this.store.curDay();
    const replacesAnother = workoutDone(day) && !isWorkout(day.workout, split, type);
    if (
      replacesAnother &&
      !confirm(
        `Another workout is already logged on this day. Start ${this.workout().name} instead? Its sets are removed.`,
      )
    ) {
      return;
    }
    this.now.set(Date.now());
    this.edit((d) => startTimer(d, split, type, new Date()));
    this.chosen.emit(type);
  }

  /** Finishes the workout; asks first when some sets aren't ticked off, as they won't count. */
  protected finish() {
    const open = untickedSets(this.session());
    if (
      open &&
      !confirm(
        `${open} set${open === 1 ? " isn't" : "s aren't"} ticked off and won't count. Finish anyway?`,
      )
    ) {
      return;
    }
    this.now.set(Date.now());
    const t = this.timer();
    if (t.state === 'running' && t.elapsedMs < CANCEL_WINDOW_MS) {
      this.askCancel.set(Math.floor(t.elapsedMs / 1000));
    } else {
      this.finishNow();
    }
  }

  protected finishNow() {
    this.askCancel.set(null);
    this.edit((d) => finishTimer(d, new Date()));
  }

  protected cancel() {
    this.askCancel.set(null);
    this.chosen.emit(this.workout().id);
    this.edit(clearWorkout);
  }

  protected resume() {
    this.edit(resumeTimer);
  }

  private edit(fn: Parameters<TrackerStore['update']>[1]) {
    this.store.update(this.store.cur(), fn);
  }
}
