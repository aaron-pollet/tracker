import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, InjectionToken, signal } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';

const KEY = 'tracker-auth-v1';
/** Everything the app keeps about your log on this device; removed on sign-out. */
const DATA_KEYS = [
  'tracker-days-v1',
  'tracker-dirty-v1',
  'tracker-prefs-v1',
  'tracker-notes-v1',
  'tracker-extras-v1',
];
const isLocal = () => ['localhost', '127.0.0.1'].includes(location.hostname);
const SIGN_IN_TIMEOUT_MS = 90_000; // Render's free tier can take ~1 min to wake

export type AuthError = 'invalid' | 'throttled' | 'unavailable' | 'offline' | 'expired';

/** Reads the account and expiry from a session token (v1.<base64url("email:exp")>.<sig>); the server checks the signature. */
export function decodeSession(token: string): { login: string; expires: number } | null {
  const part = token.split('.')[1];
  if (!token.startsWith('v1.') || !part) return null;
  try {
    const text = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
    const sep = text.lastIndexOf(':');
    const expires = Number(text.slice(sep + 1)) * 1000;
    return sep > 0 && Number.isFinite(expires) ? { login: text.slice(0, sep), expires } : null;
  } catch {
    return null;
  }
}

/**
 * Used when no one is signed in. On localhost it's the backend `local` profile's static token,
 * so development needs no sign-in; everywhere else it's empty, so you get the sign-in screen.
 */
export const FALLBACK_TOKEN = new InjectionToken<string>('FALLBACK_TOKEN', {
  providedIn: 'root',
  factory: () => (isLocal() ? 'dev-token' : ''),
});

function loadToken(fallback: string): string {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) || '{}')?.token;
    if (typeof t === 'string') {
      const s = decodeSession(t);
      if (s && s.expires > Date.now()) return t;
      localStorage.removeItem(KEY);
    }
  } catch {
    /* unreadable: treat as signed out */
  }
  return fallback;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  readonly token = signal(loadToken(inject(FALLBACK_TOKEN)));
  readonly error = signal<AuthError | null>(null);
  readonly signedIn = computed(() => !!this.token());
  readonly login = computed(
    () => decodeSession(this.token())?.login ?? (this.token() ? 'local dev' : ''),
  );

  /** Exchanges email + password for a session token. Resolves true when signed in. */
  async signIn(apiUrl: string, email: string, password: string): Promise<boolean> {
    this.error.set(null);
    try {
      const res = await firstValueFrom(
        this.http
          .post<{ token: string }>(`${apiUrl}/auth/login`, { email, password })
          .pipe(timeout(SIGN_IN_TIMEOUT_MS)),
      );
      try {
        localStorage.setItem(KEY, JSON.stringify({ token: res.token }));
      } catch {
        /* storage blocked: signed in for this visit only */
      }
      this.token.set(res.token);
      return true;
    } catch (e) {
      const status = e instanceof HttpErrorResponse ? e.status : 0;
      this.error.set(
        status === 401
          ? 'invalid'
          : status === 429
            ? 'throttled'
            : status === 0
              ? 'offline'
              : 'unavailable',
      );
      return false;
    }
  }

  /** The server refused the session (expired or revoked). Unsynced entries stay on this device for next time. */
  expire() {
    this.forget();
    this.error.set('expired');
  }

  /** Signs out and removes your log from this device. Reloads so nothing stays in memory. */
  signOut() {
    this.forget();
    try {
      DATA_KEYS.forEach((k) => localStorage.removeItem(k));
    } catch {
      /* storage blocked */
    }
    location.reload();
  }

  private forget() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* storage blocked */
    }
    this.token.set('');
  }
}
