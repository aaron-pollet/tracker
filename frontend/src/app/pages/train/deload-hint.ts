import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { readText, STORAGE, writeText } from '../../core/browser';
import { deloadDue, STALL_SESSIONS } from '../../core/deload';
import { exerciseName } from '../../core/exercises';
import { TrackerStore } from '../../core/tracker.store';

/**
 * Suggests a lighter week when several lifts have stalled. "Done" or "Not now" hides it for four weeks on
 * this device. Owns this feature, so it reads the store itself.
 */
@Component({
  selector: 'app-deload-hint',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let names = stalled();
    @if (names !== null) {
      <section class="card deload" role="status">
        <h2><span>Time for a deload week?</span></h2>
        <p class="m0">
          {{ names.length }} lifts haven't gone up in their last {{ sessions }} sessions:
          {{ names.join(', ') }}.
        </p>
        <p class="note">
          For one week, use about 10% less weight (or do half the sets) on everything, and stop each
          set well short of failure. The week after, go back to your normal weights: you'll usually
          beat them.
        </p>
        <div class="row flow">
          <button class="btn small" type="button" (click)="dismiss()">Done, I'll deload</button>
          <button class="btn ghost small" type="button" (click)="dismiss()">Not now</button>
        </div>
      </section>
    }
  `,
})
export class DeloadHint {
  private readonly store = inject(TrackerStore);
  protected readonly sessions = STALL_SESSIONS;
  private readonly dismissedOn = signal(readText(STORAGE.deloadDismissed));

  protected readonly stalled = computed(() => {
    const ids = deloadDue(this.store.days(), this.store.today(), this.dismissedOn());
    const extras = this.store.extras();
    return ids && ids.map((id) => exerciseName(id, extras));
  });

  protected dismiss() {
    const today = this.store.today();
    writeText(STORAGE.deloadDismissed, today);
    this.dismissedOn.set(today);
  }
}
