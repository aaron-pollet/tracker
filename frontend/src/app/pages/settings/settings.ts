import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { todayStr } from '../../core/dates';
import { AuthService } from '../../core/auth.service';
import { OWN_SPLIT } from '../../core/custom-workouts';
import { SettingsService } from '../../core/settings.service';
import { Split, SPLITS } from '../../core/splits';
import { THEMES, ThemeService } from '../../core/theme.service';
import { TrackerStore } from '../../core/tracker.store';
import { CalorieTargetCard } from './calorie-target-card';
import { HealthCard } from './health-card';
import { RemindersCard } from './reminders-card';
import { SplitBuilder } from './split-builder';

/** The Settings tab: split, calorie target, Apple Health, reminders, appearance, account, server and backups. */
@Component({
  selector: 'app-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SplitBuilder, RemindersCard, CalorieTargetCard, HealthCard],
  template: `
    <section class="card">
      <h2><span>Workout split</span><span>active</span></h2>
      <ul class="splits" role="radiogroup" aria-label="Active workout split">
        @for (s of splits(); track s.id) {
          <li>
            <label class="split-opt">
              <input
                type="radio"
                name="split"
                [value]="s.id"
                [checked]="store.activeSplitId() === s.id"
                (change)="store.setActiveSplit(s.id)"
              />
              <div>
                <b>{{ s.name }}</b>
                <span>{{ s.description }}</span>
                <span class="block">{{ workoutNames(s) }}</span>
              </div>
            </label>
          </li>
        }
      </ul>
      <p class="note mt10">
        Days you've already logged keep the split they were logged with. Exercise history ("Last
        time") carries over between splits for exercises they share.
      </p>
    </section>

    @if (store.activeSplitId() === own) {
      <app-split-builder />
    }

    <app-calorie-target-card />

    <app-health-card />

    <app-reminders-card />

    <section class="card">
      <h2><span>Appearance</span></h2>
      <div class="seg" role="group" aria-label="Appearance">
        @for (t of themes; track t.id) {
          <button
            type="button"
            [attr.aria-pressed]="theme.theme() === t.id"
            (click)="theme.set(t.id)"
          >
            {{ t.label }}
          </button>
        }
      </div>
      <p class="note mt10">System follows your phone's light or dark setting.</p>
    </section>

    <section class="card">
      <h2><span>Account</span></h2>
      <p class="note mt0">
        @let synced = store.lastSynced();
        Signed in as <b>{{ auth.login() }}</b>. Last synced:
        {{ synced ? synced.toLocaleString('en-GB') : 'never' }}.
      </p>
      <button class="btn ghost" type="button" (click)="signOut()">Sign out</button>
      <p class="note mt10">
        Signing out removes your log from this device. It stays on your server.
      </p>
    </section>

    <section class="card">
      <h2><span>Server</span></h2>
      <form class="stack" autocomplete="off" (submit)="save($event, url.value)">
        <label class="f" for="apiUrl"
          >API URL
          <input
            #url
            class="in"
            id="apiUrl"
            type="url"
            inputmode="url"
            placeholder="https://tracker-api.onrender.com"
            [value]="settings.apiUrl()"
        /></label>
        <button class="btn" type="submit">Save and sync</button>
      </form>
    </section>

    <section class="card">
      <h2><span>Backup</span></h2>
      <p class="note mt0">
        Download all your entries as a JSON file, or restore from one. Imported days replace the
        same days on this phone and are synced to the server.
      </p>
      <div class="row">
        <button class="btn ghost" type="button" (click)="exportData()">Export JSON</button>
        <label class="btn ghost filebtn"
          >Import JSON<input
            type="file"
            accept="application/json,.json"
            (change)="importData($any($event.target))"
        /></label>
      </div>
      @if (message(); as m) {
        <p class="note mt10" [class.bad]="m.error" role="status">{{ m.text }}</p>
      }
    </section>
  `,
})
export class Settings {
  protected readonly auth = inject(AuthService);
  protected readonly settings = inject(SettingsService);
  protected readonly store = inject(TrackerStore);
  protected readonly theme = inject(ThemeService);
  protected readonly themes = THEMES;
  protected readonly own = OWN_SPLIT;
  /** The programs, and last your own split. */
  protected readonly splits = computed(() => [...SPLITS, this.store.splitFor(OWN_SPLIT)]);
  protected readonly workoutNames = (s: Split) => s.workouts.map((w) => w.name).join(' → ');
  protected readonly message = signal<{ text: string; error?: boolean } | null>(null);

  protected save(e: Event, url: string) {
    e.preventDefault();
    this.settings.saveApiUrl(url);
    this.store.syncAll();
  }

  protected async signOut() {
    await this.store.syncAll(); // last chance to push unsynced days
    const n = this.store.pending();
    if (
      n &&
      !confirm(
        `${n} day${n === 1 ? ' has' : 's have'} not reached the server yet and will be lost. Sign out anyway?`,
      )
    ) {
      return;
    }
    this.auth.signOut();
  }

  protected exportData() {
    const blob = new Blob([this.store.exportJson()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tracker-backup-${todayStr()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    this.message.set({ text: `Exported ${Object.keys(this.store.days()).length} days.` });
  }

  protected async importData(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const n = this.store.importDays(JSON.parse(await file.text()));
      this.message.set(
        n ? { text: `Imported ${n} days.` } : { text: 'No days found in that file.', error: true },
      );
    } catch {
      this.message.set({ text: "That file isn't valid JSON.", error: true });
    }
  }
}
