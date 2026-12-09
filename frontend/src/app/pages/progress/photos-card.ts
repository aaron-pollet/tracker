import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { firstAndLatest, PhotoInfo, Pose, POSES } from '../../core/body';
import { fmtShort } from '../../core/dates';
import { shrinkPhoto } from '../../core/images';
import { SettingsService } from '../../core/settings.service';
import { TrackerStore } from '../../core/tracker.store';

/** Photos shown before "Show all". */
const FIRST_SHOWN = 9;

/**
 * Progress photos: take or pick one (shrunk on the phone, then uploaded), see them by date, and compare
 * your first and latest of a pose side by side. Photos live on the server only, so this needs a connection.
 */
@Component({
  selector: 'app-photos-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'card photos-card' },
  template: `
    <h2><span>Progress photos</span></h2>
    <div class="chips" role="group" aria-label="Pose">
      @for (p of poses; track p.id) {
        <button
          class="chip"
          type="button"
          [attr.aria-pressed]="p.id === pose()"
          (click)="pose.set(p.id)"
        >
          {{ p.label }}
        </button>
      }
    </div>
    <label class="btn" [class.disabled]="busy()">
      {{ busy() ? 'Uploading…' : '+ Add ' + pose() + ' photo for ' + day() }}
      <input
        class="visually-hidden"
        type="file"
        accept="image/*"
        [disabled]="busy()"
        (change)="upload($event)"
      />
    </label>
    <p class="note m0">Same spot, same light, same time of day: once a month is plenty.</p>
    @if (error(); as e) {
      <p class="note bad m0" role="alert">{{ e }}</p>
    }

    @let pair = compare();
    @if (pair !== null) {
      <div class="compare">
        @for (p of [pair.first, pair.latest]; track p.id) {
          <figure>
            <img [src]="urls()[p.id] ?? ''" [alt]="p.pose + ' photo, ' + p.date" />
            <figcaption class="note">{{ date(p.date) }}</figcaption>
          </figure>
        }
      </div>
    }

    @if (open(); as o) {
      <figure class="photo-view">
        <img [src]="urls()[o.id] ?? ''" [alt]="o.pose + ' photo, ' + o.date" />
        <figcaption class="row flow">
          <span class="grow note">{{ date(o.date) }} · {{ o.pose }}</span>
          <button class="btn danger small" type="button" (click)="remove(o)">Delete</button>
          <button class="btn ghost small" type="button" (click)="open.set(null)">Close</button>
        </figcaption>
      </figure>
    }

    @if (shown().length) {
      <div class="photo-grid">
        @for (p of shown(); track p.id) {
          <button type="button" class="thumb" (click)="open.set(p)">
            <img [src]="urls()[p.id] ?? ''" [alt]="p.pose + ' photo, ' + p.date" loading="lazy" />
            <span>{{ date(p.date) }}</span>
          </button>
        }
      </div>
      @if (photos().length > shown().length) {
        <button class="btn ghost small" type="button" (click)="all.set(true)">
          Show all {{ photos().length }}
        </button>
      }
    } @else if (loaded()) {
      <p class="note m0">No photos yet.</p>
    }
  `,
})
export class PhotosCard {
  private readonly api = inject(ApiService);
  private readonly settings = inject(SettingsService);
  private readonly store = inject(TrackerStore);

  protected readonly poses = POSES;
  protected readonly pose = signal<Pose>('front');
  protected readonly photos = signal<PhotoInfo[]>([]);
  protected readonly loaded = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly all = signal(false);
  protected readonly open = signal<PhotoInfo | null>(null);
  /** Object URLs of the images fetched so far, by photo id. */
  protected readonly urls = signal<Record<string, string>>({});
  protected readonly day = computed(() => fmtShort(this.store.cur()));
  protected readonly date = fmtShort;

  protected readonly shown = computed(() =>
    this.all() ? this.photos() : this.photos().slice(0, FIRST_SHOWN),
  );
  protected readonly compare = computed(() => firstAndLatest(this.photos(), this.pose()));

  constructor() {
    if (this.settings.configured()) void this.load();
    // Fetch the images on screen that aren't fetched yet.
    effect(() => {
      const pair = this.compare();
      const wanted = [...this.shown(), ...(pair ? [pair.first, pair.latest] : [])];
      for (const p of wanted) if (!(p.id in this.urls())) void this.fetchImage(p.id);
    });
    inject(DestroyRef).onDestroy(() => Object.values(this.urls()).forEach(URL.revokeObjectURL));
  }

  private async load() {
    try {
      this.photos.set(await firstValueFrom(this.api.listPhotos()));
    } catch {
      this.error.set("Couldn't load your photos: check your connection and try again later.");
    }
    this.loaded.set(true);
  }

  private async fetchImage(id: string) {
    this.urls.update((u) => ({ ...u, [id]: '' }));
    try {
      const blob = await firstValueFrom(this.api.photo(id));
      this.urls.update((u) => ({ ...u, [id]: URL.createObjectURL(blob) }));
    } catch {
      /* stays blank; the next visit tries again */
    }
  }

  protected async upload(e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      const small = await shrinkPhoto(file);
      const saved = await firstValueFrom(this.api.addPhoto(small, this.store.cur(), this.pose()));
      this.urls.update((u) => ({ ...u, [saved.id]: URL.createObjectURL(small) }));
      this.photos.update((ps) => [saved, ...ps].sort((a, b) => b.date.localeCompare(a.date)));
    } catch {
      this.error.set(
        "Couldn't save the photo: photos need a connection. Try again when you're online.",
      );
    }
    this.busy.set(false);
  }

  protected async remove(p: PhotoInfo) {
    if (!confirm(`Delete this ${p.pose} photo from ${fmtShort(p.date)}?`)) return;
    try {
      await firstValueFrom(this.api.deletePhoto(p.id));
      this.photos.update((ps) => ps.filter((x) => x.id !== p.id));
      this.open.set(null);
    } catch {
      this.error.set("Couldn't delete the photo: try again when you're online.");
    }
  }
}
