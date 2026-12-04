import { computed, inject, Injectable, signal } from '@angular/core';
import { AuthService } from './auth.service';

/**
 * Production API URL, filled in after the Render deploy (e.g. https://tracker-api.onrender.com).
 * It is not a secret: your email and password are what protect the data.
 */
export const PROD_API_URL = 'https://tracker-api-h1lg.onrender.com';

const KEY = 'tracker-settings-v1';
const isLocal = () => ['localhost', '127.0.0.1'].includes(location.hostname);

interface Stored {
  apiUrl?: string;
}

function load(): Stored {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  } catch {
    return {};
  }
}

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly auth = inject(AuthService);
  private readonly stored = load();

  /** Falls back to the local backend when running on localhost. */
  readonly apiUrl = signal(
    this.stored.apiUrl ?? (isLocal() ? 'http://localhost:8080' : PROD_API_URL),
  );
  readonly token = this.auth.token;
  readonly configured = computed(() => !!this.apiUrl() && !!this.token());

  saveApiUrl(apiUrl: string) {
    this.apiUrl.set(apiUrl.trim().replace(/\/+$/, ''));
    try {
      localStorage.setItem(KEY, JSON.stringify({ apiUrl: this.apiUrl() }));
    } catch {
      /* storage full or blocked: settings last for this session only */
    }
  }
}
