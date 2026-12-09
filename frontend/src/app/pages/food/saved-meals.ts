import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { r0, totals } from '../../core/day-math';
import { SavedMeal } from '../../core/meals';
import { TrackerStore } from '../../core/tracker.store';

/** Your saved meals as chips: tap one to log all its foods on the day; Manage to delete. */
@Component({
  selector: 'app-saved-meals',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (meals().length) {
      <p class="note mt14 mb8">
        Meals
        <button class="linkbtn" type="button" (click)="managing.set(!managing())">
          {{ managing() ? 'Done' : 'Manage' }}
        </button>
      </p>
      <div class="chips">
        @for (m of meals(); track m.meal.id) {
          @if (managing()) {
            <button
              class="chip"
              type="button"
              [attr.aria-label]="'Delete meal ' + m.meal.name"
              (click)="remove(m.meal)"
            >
              × {{ m.meal.name }}
            </button>
          } @else {
            <button class="chip meal" type="button" (click)="log(m.meal)">
              🍽 {{ m.meal.name }} · {{ r0(m.kcal) }}
            </button>
          }
        }
      </div>
    }
  `,
})
export class SavedMeals {
  private readonly store = inject(TrackerStore);
  protected readonly r0 = r0;
  protected readonly managing = signal(false);
  protected readonly meals = computed(() =>
    this.store.meals().map((meal) => ({ meal, kcal: totals(meal.foods).kcal })),
  );

  protected log(meal: SavedMeal) {
    this.store.update(this.store.cur(), (d) => d.foods.push(...meal.foods.map((f) => ({ ...f }))));
  }

  protected remove(meal: SavedMeal) {
    if (confirm(`Delete the meal "${meal.name}"? Days you logged it on keep their foods.`)) {
      this.store.deleteMeal(meal.id);
    }
  }
}
