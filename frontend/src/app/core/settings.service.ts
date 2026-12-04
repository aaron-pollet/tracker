import { computed, Injectable, signal } from '@angular/core';

/**
 * Production API URL, filled in after the Render deploy (e.g. https://tracker-api.onrender.com).
 * It is not a secret: the token is what protects the API, and it lives only on your device.
 */
export const PROD_API_URL = '';

const KEY = 'tracker-settings-v1';
const isLocal = () => ['localhost', '127.0.0.1'].includes(location.hostname);

interface Stored {
  apiUrl?: string;
  token?: string;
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
  private readonly stored = load();

  /** Falls back to the local backend + its dev token when running on localhost. */
  readonly apiUrl = signal(this.stored.apiUrl ?? (isLocal() ? 'http://localhost:8080' : PROD_API_URL));
  readonly token = signal(this.stored.token ?? (isLocal() ? 'dev-token' : ''));
  readonly configured = computed(() => !!this.apiUrl() && !!this.token());

  save(apiUrl: string, token: string) {
    this.apiUrl.set(apiUrl.trim().replace(/\/+$/, ''));
    this.token.set(token.trim());
    try {
      localStorage.setItem(KEY, JSON.stringify({ apiUrl: this.apiUrl(), token: this.token() }));
    } catch {
      /* storage full or blocked: settings last for this session only */
    }
  }
}
