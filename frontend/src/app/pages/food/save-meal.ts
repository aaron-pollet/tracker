import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { r0 } from '../../core/day-math';
import { Food } from '../../core/day.model';
import { MEAL_NAME_MAX } from '../../core/meals';
import { TrackerStore } from '../../core/tracker.store';

/** "Save as meal": pick some of the day's foods and name them, to log them again in one tap. */
@Component({
  selector: 'app-save-meal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!open()) {
      <button class="btn ghost small mt10" type="button" (click)="open.set(true)">
        Save as meal
      </button>
    } @else {
      <form class="save-meal" (submit)="save($event, nameIn.value)">
        <p class="note m0">Which foods are in the meal?</p>
        @for (f of foods(); track $index) {
          <label class="check">
            <input type="checkbox" [checked]="picked()[$index]" (change)="toggle($index)" />
            {{ f.name }} <span class="note">· {{ r0(f.kcal) }} kcal</span>
          </label>
        }
        <input
          #nameIn
          class="in"
          placeholder="Meal name, e.g. Breakfast"
          aria-label="Meal name"
          [attr.maxlength]="nameMax"
          required
        />
        @if (error(); as e) {
          <p class="note bad m0" role="alert">{{ e }}</p>
        }
        <div class="row flow">
          <button class="btn small" type="submit">Save meal</button>
          <button class="btn ghost small" type="button" (click)="open.set(false)">Cancel</button>
        </div>
      </form>
    }
  `,
})
export class SaveMeal {
  private readonly store = inject(TrackerStore);
  /** The day's foods to choose from. */
  readonly foods = input.required<Food[]>();

  protected readonly r0 = r0;
  protected readonly nameMax = MEAL_NAME_MAX;
  protected readonly open = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Which foods are ticked: all, whenever the list changes. */
  protected readonly picked = linkedSignal(() => this.foods().map(() => true));

  protected toggle(i: number) {
    this.picked.update((p) => p.map((x, j) => (j === i ? !x : x)));
  }

  protected save(e: Event, name: string) {
    e.preventDefault();
    const chosen = this.foods().filter((_, i) => this.picked()[i]);
    if (!chosen.length) {
      this.error.set('Tick at least one food.');
      return;
    }
    if (!this.store.saveMeal(name, chosen)) {
      this.error.set('Not saved: give it a name (you can keep up to 50 meals).');
      return;
    }
    this.error.set(null);
    this.open.set(false);
  }
}
