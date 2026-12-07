import { computed, inject, Injectable, signal } from '@angular/core';
import { AuthService } from './auth.service';
import { isLocalHost, readJson, STORAGE, writeJson } from './browser';

/**
 * Production API URL, filled in after the Render deploy (e.g. https://tracker-api.onrender.com).
 * It is not a secret: your email and password are what protect the data.
 */
export const PROD_API_URL = 'https://tracker-api-h1lg.onrender.com';

interface Stored {
  apiUrl?: string;
}

/** Device settings: which server to talk to, and whether the app can sync. */
@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly auth = inject(AuthService);
  private readonly stored = readJson<Stored>(STORAGE.settings, {});

  /** Falls back to the local backend when running on localhost. */
  readonly apiUrl = signal(
    this.stored.apiUrl ?? (isLocalHost() ? 'http://localhost:8080' : PROD_API_URL),
  );
  readonly token = this.auth.token;
  readonly configured = computed(() => !!this.apiUrl() && !!this.token());

  /** Remembers the server URL (without a trailing slash). Storage blocked: it lasts for this visit. */
  saveApiUrl(apiUrl: string) {
    this.apiUrl.set(apiUrl.trim().replace(/\/+$/, ''));
    writeJson(STORAGE.settings, { apiUrl: this.apiUrl() });
  }
}
