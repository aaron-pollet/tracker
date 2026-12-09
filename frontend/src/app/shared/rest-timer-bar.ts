import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { chime } from '../core/browser';
import { clock } from '../core/day-math';
import { REST_NUDGE_S, restLeft } from '../core/rest';
import { RestTimer } from '../core/rest-timer.service';

/** How often the countdown redraws. */
const TICK_MS = 250;
/** How long "Rest over" stays up before the bar goes away. */
const DONE_SHOW_MS = 6000;

/**
 * The rest countdown between sets, above the tab bar on every tab. Chimes and buzzes when time is up.
 * Owns the rest-timer feature, so it talks to `RestTimer` directly.
 */
@Component({
  selector: 'app-rest-timer-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let r = timer.rest();
    @if (r !== null) {
      <div class="rest-bar" [class.over]="left() === 0" role="timer" aria-live="off">
        <div class="rest-fill" [style.width.%]="progress()"></div>
        @if (left() === 0) {
          <b class="grow">Rest over · next set of {{ r.after }}</b>
          <button class="btn small" type="button" (click)="timer.stop()">OK</button>
        } @else {
          <span class="grow">
            Rest <b class="num">{{ shown() }}</b>
            <span class="note"> · {{ r.after }}</span>
          </span>
          <button
            class="btn ghost small"
            type="button"
            [attr.aria-label]="'Rest ' + nudge + ' seconds less'"
            (click)="timer.nudge(-nudge)"
          >
            −{{ nudge }}s
          </button>
          <button
            class="btn ghost small"
            type="button"
            [attr.aria-label]="'Rest ' + nudge + ' seconds more'"
            (click)="timer.nudge(nudge)"
          >
            +{{ nudge }}s
          </button>
          <button class="btn ghost small" type="button" (click)="timer.stop()">Skip</button>
        }
      </div>
    }
  `,
})
export class RestTimerBar {
  protected readonly timer = inject(RestTimer);
  protected readonly nudge = REST_NUDGE_S;
  private readonly now = signal(Date.now());

  protected readonly left = computed(() => {
    const r = this.timer.rest();
    return r ? restLeft(r.endsAt, this.now()) : 0;
  });
  protected readonly shown = computed(() => clock(this.left() * 1000));
  protected readonly progress = computed(() => {
    const total = this.timer.rest()?.total ?? 0;
    return total > 0 ? (100 * (total - this.left())) / total : 100;
  });

  constructor() {
    // Ticks only while a rest is running.
    effect((onCleanup) => {
      if (!this.timer.rest()) return;
      untracked(() => this.now.set(Date.now()));
      const id = setInterval(() => this.now.set(Date.now()), TICK_MS);
      onCleanup(() => clearInterval(id));
    });
    // Time's up: chime once, then clear the bar after a moment.
    effect((onCleanup) => {
      const r = this.timer.rest();
      if (!r || this.left() > 0) return;
      untracked(chime);
      const id = setTimeout(() => {
        if (this.timer.rest() === r) this.timer.stop();
      }, DONE_SHOW_MS);
      onCleanup(() => clearTimeout(id));
    });
  }
}
