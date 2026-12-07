import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { AuthError, AuthService } from './core/auth.service';
import { SettingsService } from './core/settings.service';

const MESSAGES: Record<AuthError, string> = {
  invalid: "That email and password don't match.",
  throttled: 'Too many wrong attempts. Wait 15 minutes and try again.',
  unavailable: "The server couldn't sign you in right now. Try again shortly.",
  offline: "Couldn't reach the server. Check your connection and try again.",
  expired: 'Your session has expired. Sign in again.',
};

/** After this long, say the server may be waking up. */
const SLOW_AFTER_MS = 3000;

/** The only thing shown until you're signed in. */
@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 24px max(16px, env(safe-area-inset-right, 0px)) 24px
        max(16px, env(safe-area-inset-left, 0px));
    }
    .card {
      width: min(100%, 380px);
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 22px;
    }
    h1 {
      font-family: var(--display);
      font-size: 28px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin: 0;
    }
    p {
      margin: 0;
    }
    .btn {
      cursor: pointer;
    }
    .btn[disabled] {
      opacity: 0.6;
      cursor: default;
    }
  `,
  template: `
    <section class="card">
      <h1>Tracker</h1>
      <p class="note">Sign in to open your log.</p>

      @if (message(); as m) {
        <p class="note bad" role="alert">{{ m }}</p>
      }

      <form class="stack" (submit)="submit($event)">
        @if (!settings.apiUrl()) {
          <label class="f" for="apiUrl"
            >Server URL
            <input
              class="in"
              id="apiUrl"
              name="apiUrl"
              type="url"
              inputmode="url"
              required
              placeholder="https://tracker-api.onrender.com"
          /></label>
        }
        <label class="f" for="email"
          >Email
          <input class="in" id="email" name="email" type="email" autocomplete="username" required
        /></label>
        <label class="f" for="password"
          >Password
          <input
            class="in"
            id="password"
            name="password"
            type="password"
            autocomplete="current-password"
            required
        /></label>
        <button class="btn" type="submit" [disabled]="busy()">
          {{ busy() ? 'Signing in…' : 'Sign in' }}
        </button>
      </form>
      @if (slow()) {
        <p class="note">Waking the server. This can take up to a minute.</p>
      }
    </section>
  `,
})
export class Login {
  protected readonly auth = inject(AuthService);
  protected readonly settings = inject(SettingsService);
  protected readonly busy = signal(false);
  protected readonly slow = signal(false);
  protected readonly message = computed(() => {
    const e = this.auth.error();
    return e ? MESSAGES[e] : null;
  });

  protected async submit(e: Event) {
    e.preventDefault();
    if (this.busy()) return;
    const form = new FormData(e.target as HTMLFormElement);
    const field = (name: string) => String(form.get(name) ?? '');
    if (form.has('apiUrl')) this.settings.saveApiUrl(field('apiUrl'));
    this.busy.set(true);
    const slow = setTimeout(() => this.slow.set(true), SLOW_AFTER_MS);
    try {
      await this.auth.signIn(this.settings.apiUrl(), field('email').trim(), field('password'));
    } finally {
      clearTimeout(slow);
      this.busy.set(false);
      this.slow.set(false);
    }
  }
}
