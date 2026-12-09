import { Injectable, signal } from '@angular/core';
import { unlockSound } from './browser';

/** A rest running between sets. */
export interface Rest {
  /** When it ends (ms since epoch). */
  endsAt: number;
  /** Its full length (s), for the progress bar. */
  total: number;
  /** The exercise you just did. */
  after: string;
}

/**
 * The rest timer between sets, for this device only. It keeps an end time rather than counting down, so it
 * stays right when the phone puts the app to sleep mid-rest.
 */
@Injectable({ providedIn: 'root' })
export class RestTimer {
  readonly rest = signal<Rest | null>(null);

  /** Starts a rest (replacing a running one). Called from a tap, so it can also ready the chime. */
  start(seconds: number, after: string, now = Date.now()) {
    unlockSound();
    this.rest.set({ endsAt: now + seconds * 1000, total: seconds, after });
  }

  /** Makes the running rest longer or shorter. */
  nudge(seconds: number) {
    this.rest.update(
      (r) => r && { ...r, endsAt: r.endsAt + seconds * 1000, total: r.total + seconds },
    );
  }

  stop() {
    this.rest.set(null);
  }
}
