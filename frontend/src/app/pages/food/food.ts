import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, viewChild } from '@angular/core';
import { fmtShort } from '../../core/dates';
import { Food as FoodItem } from '../../core/day.model';
import { r0, recentFoods, totals } from '../../core/day-math';
import { targetFor } from '../../core/plan';
import { TrackerStore } from '../../core/tracker.store';
import { Meter } from '../../shared/meter';

@Component({
  selector: 'app-food',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Meter],
  template: `
    <section class="card">
      <h2><span>Eaten</span><span>{{ r0(tot().kcal) }} / {{ r0(t().kcal) }} kcal</span></h2>
      <app-meter [value]="tot().kcal" [target]="t().kcal" />
      <p class="note mt8">P {{ r0(tot().p) }} g · C {{ r0(tot().c) }} g · F {{ r0(tot().f) }} g</p>
    </section>

    <section class="card">
      <h2><span>Add food</span></h2>
      <form class="stack" autocomplete="off" (submit)="add($event, name, kcal, p, c, f)">
        <label class="f" for="fName">Name<input #name class="in" id="fName" placeholder="Greek yoghurt 250 g" maxlength="80" /></label>
        <div class="row">
          <label class="f" for="fK">kcal<input #kcal class="in num" id="fK" type="number" inputmode="decimal" min="0" required /></label>
          <label class="f" for="fP">Protein g<input #p class="in num" id="fP" type="number" inputmode="decimal" min="0" /></label>
        </div>
        <div class="row">
          <label class="f" for="fC">Carbs g<input #c class="in num" id="fC" type="number" inputmode="decimal" min="0" /></label>
          <label class="f" for="fF">Fat g<input #f class="in num" id="fF" type="number" inputmode="decimal" min="0" /></label>
        </div>
        <button class="btn" type="submit">Add to {{ store.isToday() ? 'today' : fmtShort(store.cur()) }}</button>
      </form>
      @if (recent().length) {
        <p class="note mt14 mb8">Tap to add again</p>
        <div class="chips">
          @for (r of recent(); track r.name) {
            <button class="chip" type="button" (click)="push(r)">{{ r.name }} · {{ r0(r.kcal) }}</button>
          }
        </div>
      }
    </section>

    <section class="card">
      <h2><span>Logged</span><span>{{ d().foods.length }} items</span></h2>
      @if (d().foods.length) {
        <ul class="foods">
          @for (item of d().foods; track $index) {
            <li>
              <div class="fn">
                <b>{{ item.name }}</b><span>P {{ r0(item.p) }} · C {{ r0(item.c) }} · F {{ r0(item.f) }}</span>
              </div>
              <span class="kc">{{ r0(item.kcal) }}</span>
              <button class="del" type="button" (click)="remove($index)" [attr.aria-label]="'Remove ' + item.name">&times;</button>
            </li>
          }
        </ul>
      } @else {
        <p class="note m0">Nothing logged yet for this day.</p>
      }
    </section>
  `,
})
export class Food {
  protected readonly store = inject(TrackerStore);
  protected readonly r0 = r0;
  protected readonly fmtShort = fmtShort;
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('name');

  protected readonly d = this.store.curDay;
  protected readonly t = computed(() => targetFor(this.store.cur()));
  protected readonly tot = computed(() => totals(this.d().foods));
  protected readonly recent = computed(() => recentFoods(this.store.days()));

  add(e: Event, ...inputs: HTMLInputElement[]) {
    e.preventDefault();
    const [name, kcal, p, c, f] = inputs;
    if (!kcal.value) return;
    const num = (el: HTMLInputElement) => {
      const n = parseFloat(el.value.replace(',', '.'));
      return Number.isFinite(n) && n >= 0 ? n : 0;
    };
    this.push({ name: name.value.trim() || 'Food', kcal: num(kcal), p: num(p), c: num(c), f: num(f) });
    inputs.forEach((el) => (el.value = ''));
    this.nameInput()?.nativeElement.focus();
  }

  push(item: FoodItem) {
    this.store.update(this.store.cur(), (d) => d.foods.push({ ...item }));
  }

  remove(i: number) {
    this.store.update(this.store.cur(), (d) => d.foods.splice(i, 1));
  }
}
