import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { fmtShort } from '../../core/dates';
import { r0, recentFoods, totals } from '../../core/day-math';
import { Food as FoodItem, FOOD_NAME_MAX, ownFoods } from '../../core/day.model';
import { FoodFields, parseFood } from '../../core/food-entry';
import { TrackerStore } from '../../core/tracker.store';
import { Meter } from '../../shared/meter';
import { BarcodeScan } from './barcode-scan';
import { SavedMeals } from './saved-meals';
import { SaveMeal } from './save-meal';

/** The Food tab: what you ate on the day, adding food, and quick re-adds of recent foods. */
@Component({
  selector: 'app-food',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Meter, BarcodeScan, SavedMeals, SaveMeal],
  template: `
    <section class="card">
      <h2>
        <span>Eaten</span><span>{{ r0(tot().kcal) }} / {{ r0(t().kcal) }} kcal</span>
      </h2>
      <app-meter [value]="tot().kcal" [target]="t().kcal" />
      <p class="note mt8">P {{ r0(tot().p) }} g · C {{ r0(tot().c) }} g · F {{ r0(tot().f) }} g</p>
      @if (imported()) {
        <p class="note mt8">
          This day's food comes from Cronometer through Apple Health. Log food there: anything added
          here counts on top.
        </p>
      }
    </section>

    <section class="card">
      <h2><span>Add food</span></h2>
      <app-barcode-scan class="scan-box" (picked)="push($event)" />
      <form class="stack" autocomplete="off" (submit)="add($event, form)" #form>
        <label class="f" for="fName"
          >Name<input
            #name
            class="in"
            id="fName"
            name="name"
            placeholder="Greek yoghurt 250 g"
            [attr.maxlength]="nameMax"
        /></label>
        <div class="row">
          <label class="f" for="fK"
            >kcal<input class="in num" id="fK" name="kcal" type="text" inputmode="decimal" required
          /></label>
          <label class="f" for="fP"
            >Protein g<input class="in num" id="fP" name="p" type="text" inputmode="decimal"
          /></label>
        </div>
        <div class="row">
          <label class="f" for="fC"
            >Carbs g<input class="in num" id="fC" name="c" type="text" inputmode="decimal"
          /></label>
          <label class="f" for="fF"
            >Fat g<input class="in num" id="fF" name="f" type="text" inputmode="decimal"
          /></label>
        </div>
        @if (foodError(); as err) {
          <p class="note bad m0" role="alert">{{ err }}</p>
        }
        <button class="btn" type="submit">
          Add to {{ store.isToday() ? 'today' : fmtShort(store.cur()) }}
        </button>
      </form>
      @if (recent().length) {
        <p class="note mt14 mb8">Tap to add again</p>
        <div class="chips">
          @for (r of recent(); track r.name) {
            <button class="chip" type="button" (click)="push(r)">
              {{ r.name }} · {{ r0(r.kcal) }}
            </button>
          }
        </div>
      }
      <app-saved-meals />
    </section>

    <section class="card">
      <h2>
        <span>Logged</span><span>{{ d().foods.length }} items</span>
      </h2>
      @if (d().foods.length) {
        <ul class="foods">
          @for (item of d().foods; track $index) {
            <li>
              <div class="fn">
                <b>{{ item.name }}</b><span
                  >P {{ r0(item.p) }} · C {{ r0(item.c) }} · F {{ r0(item.f) }}</span
                >
              </div>
              <span class="kc">{{ r0(item.kcal) }}</span>
              @if (item.imported) {
                <span class="pill" title="Imported from Apple Health">Health</span>
              } @else {
                <button
                  class="del"
                  type="button"
                  (click)="remove($index)"
                  [attr.aria-label]="'Remove ' + item.name"
                >
                  &times;
                </button>
              }
            </li>
          }
        </ul>
        @if (own().length) {
          <app-save-meal [foods]="own()" />
        }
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
  protected readonly nameMax = FOOD_NAME_MAX;
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>('name');

  protected readonly d = this.store.curDay;
  protected readonly t = computed(() => this.store.target(this.store.cur()));
  /** Food logged in the app; imported totals can't be saved as a meal or removed here. */
  protected readonly own = computed(() => ownFoods(this.d().foods));
  protected readonly imported = computed(() => this.d().foods.some((f) => f.imported));
  protected readonly tot = computed(() => totals(this.d().foods));
  protected readonly recent = computed(() => recentFoods(this.store.days()));
  /** Why the last "Add" didn't add anything. */
  protected readonly foodError = signal<string | null>(null);

  protected add(e: Event, form: HTMLFormElement) {
    e.preventDefault();
    const field = (name: keyof FoodFields) => form.elements.namedItem(name) as HTMLInputElement;
    const entry = parseFood({
      name: field('name').value,
      kcal: field('kcal').value,
      p: field('p').value,
      c: field('c').value,
      f: field('f').value,
    });
    if (entry.wrong) {
      this.foodError.set('Not added: use plain numbers, e.g. 250 or 12,5. kcal is required.');
      field(entry.wrong).focus();
      return;
    }
    this.foodError.set(null);
    this.push(entry.food);
    form.reset();
    this.nameInput().nativeElement.focus();
  }

  protected push(item: FoodItem) {
    this.store.update(this.store.cur(), (d) => d.foods.push({ ...item }));
  }

  protected remove(i: number) {
    this.store.update(this.store.cur(), (d) => d.foods.splice(i, 1));
  }
}
