import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import {
  HealthStatus,
  lastImportText,
  SHORTCUT_FIELDS,
  SHORTCUT_SOURCE,
} from '../../core/health-import';
import { SettingsService } from '../../core/settings.service';
import { TrackerStore } from '../../core/tracker.store';

/**
 * Apple Health (Cronometer) import: make the Shortcut's key, and the steps to build the Shortcut.
 * Owns this feature: it talks to the API directly.
 */
@Component({
  selector: 'app-health-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'card' },
  template: `
    <h2><span>Apple Health</span><span>Cronometer</span></h2>
    <p class="note mt0">
      A web app can't read Apple Health, so an iPhone Shortcut sends the day's calories, macros and
      weight here every evening. The day's food then comes from Cronometer.
    </p>
    @if (status(); as s) {
      <p class="note">{{ lastImport(s) }}</p>
    }
    @if (key(); as k) {
      <p class="note good m0" role="status">
        New key: copy it into the Shortcut now. It isn't shown again.
      </p>
      <div class="copy-row">
        <code class="copy-val">{{ k }}</code>
        <button class="btn small ghost" type="button" (click)="copy(k)">Copy key</button>
      </div>
    }
    <div class="copy-row">
      <code class="copy-val">{{ url }}</code>
      <button class="btn small ghost" type="button" (click)="copy(url)">Copy URL</button>
    </div>
    <div class="row flow mt10">
      <button class="btn small" type="button" [disabled]="busy()" (click)="newKey()">
        {{ status()?.hasKey ? 'Make a new key' : 'Make a key' }}
      </button>
      @if (status()?.hasKey) {
        <button class="btn small ghost" type="button" [disabled]="busy()" (click)="revoke()">
          Turn off
        </button>
      }
    </div>
    @if (message(); as m) {
      <p class="note mt10" role="status">{{ m }}</p>
    }

    <details class="mt10">
      <summary>How to set it up</summary>
      <ol class="steps note">
        <li>
          <b>Cronometer:</b> More → Apps &amp; Devices (Settings → Devices on some versions) → Apple
          Health → connect, and allow it to write energy, protein, carbs and fat. Also let your
          scale or Health app record your weight.
        </li>
        <li>
          <b>Shortcuts app</b> → + → name it "Tracker sync". For each of these, add
          <i>Find Health Samples</i> where Type is the Health type and Start Date is Today, Group By
          Day, then <i>Get Details of Health Sample → Value</i> and <i>Set Variable</i>:
          <ul>
            @for (f of fields; track f.key) {
              <li>
                {{ f.health }} → <code>{{ f.key }}</code>
                @if (f.key === 'weight') {
                  (no Group By; Sort by Start Date, Latest First, Limit 1)
                }
              </li>
            }
          </ul>
        </li>
        <li>
          <i>Format Date</i>: Current Date, Custom format <code>yyyy-MM-dd</code> → Set Variable
          <code>date</code>.
        </li>
        <li>
          <i>Get Contents of URL</i>: the URL above, Method POST, Header <code>X-Import-Key</code> =
          your key, Request Body JSON with Text fields <code>date</code>, <code>source</code> = "{{
            source
          }}", and each variable above under its name.
        </li>
        <li>
          Run it once: it should show the day's kcal and weight. Then Automation → + → Time of Day,
          e.g. 21:30 and again at 23:30, Daily, Run Immediately → Run Shortcut "Tracker sync".
          Running it twice covers the free server waking up slowly; resending a day is harmless.
        </li>
      </ol>
    </details>
  `,
})
export class HealthCard {
  private readonly api = inject(ApiService);
  private readonly settings = inject(SettingsService);
  private readonly store = inject(TrackerStore);

  protected readonly url = this.api.healthImportUrl();
  protected readonly fields = SHORTCUT_FIELDS;
  protected readonly source = SHORTCUT_SOURCE;
  protected readonly lastImport = lastImportText;
  protected readonly status = signal<HealthStatus | null>(null);
  /** A key just made; only kept on screen until the page closes. */
  protected readonly key = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly message = signal<string | null>(null);

  constructor() {
    if (this.settings.configured()) void this.load();
  }

  private async load() {
    try {
      this.status.set(await firstValueFrom(this.api.getHealth()));
      void this.store.syncAll(); // pick up what the Shortcut imported
    } catch {
      this.message.set("Couldn't load the Apple Health status: check your connection.");
    }
  }

  protected async newKey() {
    if (
      this.status()?.hasKey &&
      !confirm('Make a new key? The Shortcut stops working until you paste the new one into it.')
    ) {
      return;
    }
    await this.run(async () => {
      const { key } = await firstValueFrom(this.api.newHealthKey());
      this.key.set(key);
      await this.load();
      return null;
    });
  }

  protected async revoke() {
    if (!confirm('Turn off the Apple Health import? Days already imported stay.')) return;
    await this.run(async () => {
      await firstValueFrom(this.api.revokeHealthKey());
      this.key.set(null);
      await this.load();
      return 'Turned off: the Shortcut can no longer send anything.';
    });
  }

  protected async copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      this.message.set('Copied.');
    } catch {
      this.message.set('Copying is blocked here: select the text and copy it.');
    }
  }

  private async run(job: () => Promise<string | null>) {
    this.busy.set(true);
    this.message.set(null);
    try {
      this.message.set(await job());
    } catch {
      this.message.set("That didn't work: try again when you're online.");
    } finally {
      this.busy.set(false);
    }
  }
}
