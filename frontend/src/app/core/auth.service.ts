import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, InjectionToken, signal } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { isLocalHost, LOG_KEYS, readJson, removeKeys, STORAGE, writeJson } from './browser';

const SIGN_IN_TIMEOUT_MS = 90_000; // Render's free tier can take ~1 min to wake

/** Why you aren't signed in. */
export type AuthError = 'invalid' | 'throttled' | 'unavailable' | 'offline' | 'expired';

/** Sign-in failures by HTTP status (0: no response); any other status means the server is unavailable. */
const SIGN_IN_ERRORS: Record<number, AuthError> = {
  0: 'offline',
  401: 'invalid',
  429: 'throttled',
};

/** Why signing in failed, from the HTTP status. */
export const signInError = (status: number): AuthError => SIGN_IN_ERRORS[status] ?? 'unavailable';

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
  factory: () => (isLocalHost() ? 'dev-token' : ''),
});

/** The saved session if it hasn't expired, else `fallback`. */
function loadToken(fallback: string): string {
  const t = readJson<{ token?: unknown }>(STORAGE.auth, {}).token;
  if (typeof t !== 'string') return fallback;
  const s = decodeSession(t);
  if (s && s.expires > Date.now()) return t;
  removeKeys(STORAGE.auth);
  return fallback;
}

/** Signs in and out with the single account on the server, and keeps the session token. */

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
      writeJson(STORAGE.auth, { token: res.token }); // storage blocked: signed in for this visit only
      this.token.set(res.token);
      return true;
    } catch (e) {
      this.error.set(signInError(e instanceof HttpErrorResponse ? e.status : 0));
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
    removeKeys(...LOG_KEYS);
    location.reload();
  }

  private forget() {
    removeKeys(STORAGE.auth);
    this.token.set('');
  }
}
