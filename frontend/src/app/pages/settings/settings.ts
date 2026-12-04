import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { todayStr } from '../../core/dates';
import { SettingsService } from '../../core/settings.service';
import { Split, SPLITS } from '../../core/splits';
import { TrackerStore } from '../../core/tracker.store';

@Component({
  selector: 'app-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card">
      <h2><span>Workout split</span><span>active</span></h2>
      <ul class="splits" role="radiogroup" aria-label="Active workout split">
        @for (s of splits; track s.id) {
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
        Days you've already logged keep the split they were logged with. Exercise history ("Last time") carries over
        between splits for exercises they share.
      </p>
    </section>

    <section class="card">
      <h2><span>Server</span></h2>
      <form class="stack" autocomplete="off" (submit)="save($event, url.value, token.value)">
        <label class="f" for="apiUrl"
          >API URL
          <input #url class="in" id="apiUrl" type="url" inputmode="url" placeholder="https://tracker-api.onrender.com" [value]="settings.apiUrl()"
        /></label>
        <label class="f" for="apiToken"
          >API token
          <input #token class="in" id="apiToken" type="password" autocomplete="off" placeholder="Paste the token from Render" [value]="settings.token()"
        /></label>
        <button class="btn" type="submit">Save and sync</button>
      </form>
      <p class="note mt10">
        The token is stored only on this device. Last synced:
        {{ store.lastSynced() ? store.lastSynced()!.toLocaleString('en-GB') : 'never' }}.
      </p>
    </section>

    <section class="card">
      <h2><span>Backup</span></h2>
      <p class="note mt0">
        Download all your entries as a JSON file, or restore from one. Imported days replace the same days on this
        phone and are synced to the server.
      </p>
      <div class="row">
        <button class="btn ghost" type="button" (click)="exportData()">Export JSON</button>
        <label class="btn ghost filebtn"
          >Import JSON<input type="file" accept="application/json,.json" (change)="importData($any($event.target))"
        /></label>
      </div>
      @if (message(); as m) {
        <p class="note mt10" [class.bad]="m.error" role="status">{{ m.text }}</p>
      }
    </section>
  `,
})
export class Settings {
  protected readonly settings = inject(SettingsService);
  protected readonly store = inject(TrackerStore);
  protected readonly splits = SPLITS;
  protected readonly workoutNames = (s: Split) => s.workouts.map((w) => w.name).join(' → ');
  protected readonly message = signal<{ text: string; error?: boolean } | null>(null);

  save(e: Event, url: string, token: string) {
    e.preventDefault();
    this.settings.save(url, token);
    this.store.syncAll();
  }

  exportData() {
    const blob = new Blob([this.store.exportJson()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tracker-backup-${todayStr()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    this.message.set({ text: `Exported ${Object.keys(this.store.days()).length} days.` });
  }

  async importData(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const n = this.store.importDays(JSON.parse(await file.text()));
      this.message.set(n ? { text: `Imported ${n} days.` } : { text: 'No days found in that file.', error: true });
    } catch {
      this.message.set({ text: "That file isn't valid JSON.", error: true });
    }
  }
}
