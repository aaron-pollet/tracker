import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { SwPush } from '@angular/service-worker';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import {
  DEFAULT_TIMES,
  pushSupport,
  Reminders,
  toggled,
  toggledDay,
  WEEKDAYS,
} from '../../core/reminders';
import { SettingsService } from '../../core/settings.service';

type Kind = keyof typeof DEFAULT_TIMES;

/** The reminders a phone can get, and their labels. */
const KINDS: { key: Kind; label: string; note: string }[] = [
  {
    key: 'weighIn',
    label: 'Weigh-in',
    note: 'every morning, unless you already logged your weight',
  },
  { key: 'workout', label: 'Workout', note: 'on the days below, unless you already trained' },
  { key: 'checkIn', label: 'Weekly check-in', note: 'on Sundays' },
];

/**
 * Reminders by push notification: turn them on for this phone, pick times and days, send a test.
 * Owns this feature: it talks to the service worker and the API directly.
 */
@Component({
  selector: 'app-reminders-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'card reminders' },
  template: `
    <h2><span>Reminders</span></h2>
    @switch (support()) {
      @case ('install-first') {
        <p class="note m0">
          On iPhone, reminders only work in the installed app: in Safari tap Share → Add to Home
          Screen, then open Tracker from your home screen and come back here.
        </p>
      }
      @case ('unsupported') {
        <p class="note m0">This browser can't show notifications from the app.</p>
      }
      @default {
        @if (serverKey() === '') {
          <p class="note m0">
            Reminders aren't set up on the server yet (see "Reminders" in the README).
          </p>
        } @else if (!subscribed()) {
          <button class="btn" type="button" [disabled]="busy()" (click)="turnOn()">
            Turn on notifications on this phone
          </button>
        } @else {
          @let r = reminders();
          @for (k of kinds; track k.key) {
            <div class="rem-row">
              <label class="check">
                <input type="checkbox" [checked]="r[k.key] !== null" (change)="toggle(k.key)" />
                <span
                  ><b>{{ k.label }}</b> <small class="note">{{ k.note }}</small></span
                >
              </label>
              @if (r[k.key] !== null) {
                <input
                  class="in num rem-time"
                  type="time"
                  [value]="r[k.key]"
                  [attr.aria-label]="k.label + ' time'"
                  (change)="setTime(k.key, $any($event.target).value)"
                />
              }
            </div>
            @if (k.key === 'workout' && r.workout !== null) {
              <div class="chips" role="group" aria-label="Workout days">
                @for (d of weekdays; track d.n) {
                  <button
                    class="chip"
                    type="button"
                    [attr.aria-pressed]="r.workoutDays.includes(d.n)"
                    (click)="toggleDay(d.n)"
                  >
                    {{ d.label }}
                  </button>
                }
              </div>
            }
          }
          <div class="row flow">
            <button class="btn small" type="button" [disabled]="busy()" (click)="save()">
              Save reminders
            </button>
            <button class="btn ghost small" type="button" [disabled]="busy()" (click)="test()">
              Send a test
            </button>
            <button class="btn ghost small" type="button" [disabled]="busy()" (click)="turnOff()">
              Turn off here
            </button>
          </div>
          <p class="note m0">
            Times are in your time zone ({{ r.timeZone }}). They can arrive up to half an hour late:
            the free server is woken every 30 minutes, from about 6:00 to 22:30 Belgian time (an
            hour later in summer).
          </p>
        }
      }
    }
    @if (message(); as m) {
      <p class="note m0" role="status">{{ m }}</p>
    }
  `,
})
export class RemindersCard {
  private readonly api = inject(ApiService);
  private readonly settings = inject(SettingsService);
  /** Missing in tests and dev builds, where no service worker runs. */
  private readonly swPush = inject(SwPush, { optional: true });

  protected readonly kinds = KINDS;
  protected readonly weekdays = WEEKDAYS;
  protected readonly serverKey = signal<string | null>(null);
  protected readonly endpoint = signal<string | null>(null);
  protected readonly subscribed = computed(() => this.endpoint() !== null);
  protected readonly busy = signal(false);
  protected readonly message = signal<string | null>(null);
  protected readonly reminders = signal<Reminders>({
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    weighIn: null,
    workout: null,
    workoutDays: [1, 3, 5],
    checkIn: null,
  });

  protected readonly support = computed(() =>
    pushSupport({
      pushManager: typeof window !== 'undefined' && 'PushManager' in window,
      serviceWorker: !!this.swPush?.isEnabled,
      standalone: !!window.matchMedia?.('(display-mode: standalone)').matches,
      iOS: /iPad|iPhone|iPod/.test(navigator.userAgent),
    }),
  );

  constructor() {
    if (this.support() === 'ok' && this.settings.configured()) void this.load();
  }

  private async load() {
    try {
      const [{ publicKey }, saved, sub] = await Promise.all([
        firstValueFrom(this.api.pushKey()),
        firstValueFrom(this.api.getReminders()),
        firstValueFrom(this.swPush!.subscription),
      ]);
      this.serverKey.set(publicKey);
      this.endpoint.set(sub?.endpoint ?? null);
      // Saved times, in this phone's zone (it may have travelled).
      this.reminders.update((r) => ({ ...saved, timeZone: r.timeZone }));
    } catch {
      this.message.set("Couldn't load your reminders: check your connection.");
    }
  }

  protected async turnOn() {
    await this.run(async () => {
      const sub = await this.swPush!.requestSubscription({ serverPublicKey: this.serverKey()! });
      await firstValueFrom(
        this.api.subscribePush(sub.toJSON(), new URL('./', document.baseURI).href),
      );
      this.endpoint.set(sub.endpoint);
      return 'Notifications are on for this phone. Now pick your reminders.';
    }, "Notifications weren't turned on: allow them for Tracker in your phone's settings.");
  }

  protected async turnOff() {
    const endpoint = this.endpoint();
    await this.run(async () => {
      await this.swPush!.unsubscribe();
      if (endpoint) await firstValueFrom(this.api.unsubscribePush(endpoint));
      this.endpoint.set(null);
      return 'This phone gets no more reminders.';
    }, "Couldn't turn them off: try again when you're online.");
  }

  protected toggle(key: Kind) {
    this.reminders.update((r) => toggled(r, key));
  }

  protected toggleDay(day: number) {
    this.reminders.update((r) => toggledDay(r, day));
  }

  protected setTime(key: Kind, value: string) {
    if (value) this.reminders.update((r) => ({ ...r, [key]: value }));
  }

  protected async save() {
    await this.run(async () => {
      this.reminders.set(await firstValueFrom(this.api.putReminders(this.reminders())));
      return 'Reminders saved.';
    }, "Couldn't save: try again when you're online.");
  }

  protected async test() {
    await this.run(async () => {
      const { sent } = await firstValueFrom(this.api.testPush());
      return sent
        ? 'Test sent: it should arrive in a few seconds.'
        : 'No phone got it: turn notifications off and on again.';
    }, "Couldn't send a test: try again when you're online.");
  }

  /** Runs an action with the buttons disabled, showing its result or `failed`. */
  private async run(action: () => Promise<string>, failed: string) {
    this.busy.set(true);
    try {
      this.message.set(await action());
    } catch {
      this.message.set(failed);
    }
    this.busy.set(false);
  }
}
