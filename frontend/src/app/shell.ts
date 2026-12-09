import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { fmtDay, fmtWeekdayShort } from './core/dates';
import { START, targetFor, WEEKS } from './core/plan';
import { TrackerStore } from './core/tracker.store';
import { RestTimerBar } from './shared/rest-timer-bar';
import { SyncStatus } from './shared/sync-status';
import { UpdateBanner } from './shared/update-banner';

/** Where a date falls in the plan, for the header. */
function planPhase(s: string): string {
  const t = targetFor(s);
  if (t.pre) return `Plan starts ${fmtWeekdayShort(START)}`;
  if (t.done) return 'Goal phase done · maintenance';
  return `Week ${t.week} of ${WEEKS}`;
}

/** Signed-in layout: sticky date bar on top, routed page in the middle, tab bar fixed to the bottom. */
@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, SyncStatus, RestTimerBar, UpdateBanner],
  template: `
    <header class="bar">
      <div class="bar-in">
        <button class="iconbtn" type="button" (click)="store.shift(-1)" aria-label="Previous day">
          &#8249;
        </button>
        <h1>
          {{ title() }}<small>{{ subtitle() }}</small>
        </h1>
        @if (!store.isToday()) {
          <button class="todaybtn" type="button" (click)="store.goToday()">Today</button>
        }
        <button class="iconbtn" type="button" (click)="store.shift(1)" aria-label="Next day">
          &#8250;
        </button>
        <a class="iconbtn" routerLink="/settings" aria-label="Settings">
          <svg viewBox="0 0 24 24" class="ico">
            <circle cx="12" cy="12" r="3" />
            <path
              d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"
            />
          </svg>
        </a>
      </div>
    </header>

    <main>
      <div class="wrap">
        <app-update-banner />
        <router-outlet />
        <app-sync-status />
      </div>
    </main>

    <nav class="tabs" aria-label="Sections">
      <app-rest-timer-bar />
      <div class="tabs-in">
        @for (t of tabs; track t.path) {
          <a [routerLink]="t.path" routerLinkActive="active" ariaCurrentWhenActive="page">
            <svg viewBox="0 0 24 24"><path [attr.d]="t.icon" /></svg>
            {{ t.label }}
          </a>
        }
      </div>
    </nav>
  `,
})
export class Shell {
  protected readonly store = inject(TrackerStore);

  protected readonly tabs = [
    { path: '/today', label: 'Today', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2' },
    {
      path: '/food',
      label: 'Food',
      icon: 'M7 3v8a3 3 0 0 0 3 3v7M10 3v6M4 3v6a3 3 0 0 0 3 3M17 3c-2 2-2 6 0 8v10',
    },
    { path: '/train', label: 'Train', icon: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12' },
    {
      path: '/log',
      label: 'Log',
      icon: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2',
    },
    { path: '/progress', label: 'Progress', icon: 'M3 20h18M5 16l5-5 4 3 6-7' },
  ];

  protected readonly title = computed(() =>
    this.store.isToday() ? 'Today' : fmtDay(this.store.cur()).split(' ')[0],
  );

  protected readonly subtitle = computed(() => {
    const s = this.store.cur();
    return `${fmtDay(s)} · ${planPhase(s)}`;
  });
}
