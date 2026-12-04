import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Progress bar; turns clay-coloured once `value` is more than 3% over `target`. */
@Component({
  selector: 'app-meter',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="meter"><i [class.over]="over()" [style.width.%]="pct()"></i></div>`,
})
export class Meter {
  readonly value = input.required<number>();
  readonly target = input.required<number>();
  protected readonly pct = computed(() => Math.max(0, Math.min(100, this.target() ? (this.value() / this.target()) * 100 : 0)));
  protected readonly over = computed(() => this.value() > this.target() * 1.03);
}
