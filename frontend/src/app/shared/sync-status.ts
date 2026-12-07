import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TrackerStore } from '../core/tracker.store';

/** One line saying whether your entries have reached the server. */
@Component({
  selector: 'app-sync-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <p class="status" [class.err]="isError()" role="status">
      {{ text() }}
      @if (store.sync() === 'error' || store.sync() === 'local') {
        <a routerLink="/settings">Settings</a>
      }
    </p>
  `,
})
export class SyncStatus {
  protected readonly store = inject(TrackerStore);

  protected readonly isError = computed(() =>
    ['unauthorized', 'error'].includes(this.store.sync()),
  );

  protected readonly text = computed(() => {
    const n = this.store.pending();
    const unsynced = n ? ` ${n} day${n === 1 ? '' : 's'} not synced yet.` : '';
    switch (this.store.sync()) {
      case 'local':
        return 'Saved on this phone only. Add your server to sync:';
      case 'syncing':
        return 'Syncing…';
      case 'waking':
        return 'Waking the server (can take up to a minute). Your entries are safe on this phone.';
      case 'synced':
        return 'Synced with your server.';
      case 'offline':
        return 'Offline: saved on this phone, will sync when the server is reachable.' + unsynced;
      case 'unauthorized':
        return 'Your session expired. Sign in again.';
      case 'error':
        return "Couldn't sync: saved on this phone, retrying shortly." + unsynced;
    }
  });
}
