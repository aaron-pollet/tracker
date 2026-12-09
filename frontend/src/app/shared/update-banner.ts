import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';

/**
 * "New version available": the service worker has downloaded a newer app, and one tap switches to it
 * (otherwise the phone keeps the old one until the app is fully closed). Checks again whenever the app
 * comes back to the foreground.
 */
@Component({
  selector: 'app-update-banner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (ready()) {
      <div class="card update-banner" role="status">
        <span class="grow"><b>New version available.</b></span>
        <button class="btn small" type="button" (click)="update()">Update</button>
      </div>
    }
  `,
})
export class UpdateBanner {
  /** Missing in tests and dev builds, where no service worker is registered. */
  private readonly sw = inject(SwUpdate, { optional: true });
  protected readonly ready = signal(false);

  constructor() {
    const sw = this.sw;
    if (!sw?.isEnabled) return;
    sw.versionUpdates
      .pipe(
        filter((e): e is VersionReadyEvent => e.type === 'VERSION_READY'),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.ready.set(true));
    const check = () => {
      if (document.visibilityState === 'visible') void sw.checkForUpdate().catch(() => false);
    };
    document.addEventListener('visibilitychange', check);
    inject(DestroyRef).onDestroy(() => document.removeEventListener('visibilitychange', check));
  }

  protected async update() {
    await this.sw?.activateUpdate().catch(() => false);
    location.reload();
  }
}
