import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { createBarcodeReader } from '../../core/barcode-reader';
import { r0 } from '../../core/day-math';
import { Food, FOOD_NAME_MAX } from '../../core/day.model';
import { isBarcode, portion, Product } from '../../core/food-facts';
import { FoodFactsService } from '../../core/food-facts.service';
import { parseDecimal } from '../../core/numbers';

/** How often a video frame is checked for a barcode. */
const SCAN_EVERY_MS = 250;
/** Grams suggested when the label gives no serving size. */
const DEFAULT_GRAMS = 100;

type Step = 'idle' | 'scanning' | 'looking' | 'found' | 'unknown';

/**
 * Scan a barcode (or type its number), look the product up in Open Food Facts and add the grams you ate.
 * Owns this feature: the camera, the reader and the lookup.
 */
@Component({
  selector: 'app-barcode-scan',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (step()) {
      @case ('idle') {
        <button class="btn ghost" type="button" (click)="start()">Scan a barcode</button>
      }
      @case ('scanning') {
        <div class="scan">
          <video #video class="scan-video" playsinline muted aria-label="Camera"></video>
          <p class="note m0">Hold the barcode inside the frame.</p>
        </div>
      }
      @case ('looking') {
        <p class="note m0" role="status">Looking up {{ code() }}…</p>
      }
      @case ('unknown') {
        <p class="note m0" role="alert">
          Open Food Facts doesn't know {{ code() }} (or has no calories for it). Enter it by hand
          below.
        </p>
      }
      @case ('found') {
        @let p = product()!;
        <div class="scan-found">
          <b>{{ p.name }}</b>
          <span class="note">
            per 100 g: {{ r0(p.per100.kcal) }} kcal · P {{ p.per100.p }} · C {{ p.per100.c }} · F
            {{ p.per100.f }}
          </span>
          <label class="f">
            Grams eaten
            <input
              class="in num"
              type="text"
              inputmode="decimal"
              [value]="grams()"
              (input)="grams.set(parseDecimal($any($event.target).value) ?? 0)"
            />
          </label>
          @let f = food();
          @if (f !== null) {
            <span class="note">
              = {{ f.kcal }} kcal · P {{ f.p }} · C {{ f.c }} · F {{ f.f }}
            </span>
            <button class="btn" type="button" (click)="add(f)">Add</button>
          }
        </div>
      }
    }
    @if (step() !== 'idle') {
      <form class="row scan-code" (submit)="typed($event, codeIn.value)">
        <input
          #codeIn
          class="in num"
          inputmode="numeric"
          autocomplete="off"
          placeholder="Barcode number"
          aria-label="Barcode number"
        />
        <button class="btn ghost small" type="submit">Look up</button>
        <button class="btn ghost small" type="button" (click)="close()">Close</button>
      </form>
    }
    @if (error(); as e) {
      <p class="note bad m0" role="alert">{{ e }}</p>
    }
  `,
})
export class BarcodeScan {
  private readonly facts = inject(FoodFactsService);
  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');

  /** The portion to log. */
  readonly picked = output<Food>();

  protected readonly step = signal<Step>('idle');
  protected readonly code = signal('');
  protected readonly product = signal<Product | null>(null);
  protected readonly grams = signal(DEFAULT_GRAMS);
  protected readonly error = signal<string | null>(null);
  protected readonly r0 = r0;
  protected readonly parseDecimal = parseDecimal;

  protected readonly food = computed(() => {
    const p = this.product();
    const g = this.grams();
    return p && g > 0 ? portion(p, g, FOOD_NAME_MAX) : null;
  });

  private stream: MediaStream | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopCamera());
  }

  protected async start() {
    this.error.set(null);
    this.step.set('scanning');
    try {
      const [reader, stream] = await Promise.all([
        createBarcodeReader(),
        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }),
      ]);
      this.stream = stream;
      const video = this.video()?.nativeElement;
      if (!video || this.step() !== 'scanning') return this.stopCamera();
      video.srcObject = stream;
      await video.play();
      const scan = async () => {
        const found = await reader.detect(video).catch(() => []);
        const code = found.map((b) => b.rawValue).find(isBarcode);
        if (code) void this.lookup(code);
        else if (this.step() === 'scanning') this.timer = setTimeout(scan, SCAN_EVERY_MS);
      };
      void scan();
    } catch {
      this.stopCamera();
      this.error.set("Couldn't open the camera: allow camera access, or type the barcode number.");
    }
  }

  protected typed(e: Event, raw: string) {
    e.preventDefault();
    const code = raw.trim();
    if (!isBarcode(code)) {
      this.error.set('A barcode number has 8 to 14 digits.');
      return;
    }
    void this.lookup(code);
  }

  private async lookup(code: string) {
    this.stopCamera();
    this.error.set(null);
    this.code.set(code);
    this.step.set('looking');
    try {
      const p = await this.facts.lookup(code);
      this.product.set(p);
      this.grams.set(p?.serving ?? DEFAULT_GRAMS);
      this.step.set(p ? 'found' : 'unknown');
    } catch {
      this.step.set('unknown');
      this.error.set("Couldn't reach Open Food Facts: check your connection.");
    }
  }

  protected add(f: Food) {
    this.picked.emit(f);
    this.close();
  }

  protected close() {
    this.stopCamera();
    this.step.set('idle');
    this.product.set(null);
    this.error.set(null);
  }

  private stopCamera() {
    clearTimeout(this.timer);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }
}
