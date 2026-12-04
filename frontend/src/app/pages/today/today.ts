import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { avgWeight, r0, suggestWorkout, totals, workoutDone } from '../../core/day-math';
import { MACROS, PROTEIN_FLOOR, targetFor } from '../../core/plan';
import { findSplit, findWorkout } from '../../core/splits';
import { TrackerStore } from '../../core/tracker.store';
import { Meter } from '../../shared/meter';

@Component({
  selector: 'app-today',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Meter, RouterLink],
  template: `
    <section class="card">
      <h2><span>Calories</span><span>target {{ r0(t().kcal) }}</span></h2>
      <div class="big">
        <span class="num">{{ r0(abs(left())) }}</span><span>{{ left() >= 0 ? 'kcal left' : 'kcal over' }}</span>
      </div>
      <app-meter [value]="tot().kcal" [target]="t().kcal" />
      <div class="macros">
        @for (m of macros(); track m.name) {
          <div class="macro">
            <b>{{ m.name }}</b>
            <span class="num">{{ r0(m.value) }}<small> / {{ m.goal }} g</small></span>
            <app-meter [value]="m.value" [target]="m.goal" />
          </div>
        }
      </div>
      @if (tot().p < proteinFloor && tot().kcal > t().kcal * 0.7) {
        <p class="note mt12">Protein is under your {{ proteinFloor }} g floor. Prioritise a lean protein in the next meal.</p>
      }
    </section>

    <section class="card">
      <h2>
        <span>Morning weight</span>
        @if (!t().pre) {
          <span>plan: {{ t().expected.toFixed(1) }} kg</span>
        }
      </h2>
      <label class="f" for="wIn"
        >Weight (kg)
        <input
          class="in num"
          id="wIn"
          type="number"
          inputmode="decimal"
          step="0.1"
          min="40"
          max="250"
          placeholder="e.g. 104.6"
          [value]="d().weight ?? ''"
          (change)="setWeight($any($event.target).value)"
      /></label>
      <p class="note mt10">
        @if (avg(); as a) {
          7-day average <b class="num avg" [class]="avgClass()">{{ a.toFixed(1) }} kg</b>
          @if (!t().pre) {
            @if (a - t().expected <= 0) {
              · {{ abs(a - t().expected).toFixed(1) }} kg ahead of plan
            } @else {
              · {{ (a - t().expected).toFixed(1) }} kg behind plan
            }
          }
        } @else {
          Weigh in after the toilet, before eating. The 7-day average is what counts.
        }
      </p>
    </section>

    <section class="card">
      <h2>
        <span>Training</span>
        <span class="pills">
          @if (done()) {
            <span class="pill">✓ {{ workoutName() }}</span>
          }
          @if (d().tennis) {
            <span class="pill clay">✓ Tennis</span>
          }
          @if (!done() && !d().tennis) {
            <span class="pill rest">Next: {{ workoutName() }}</span>
          }
        </span>
      </h2>
      <div class="row spread">
        <label class="toggle"
          ><input type="checkbox" [checked]="d().tennis" (change)="setTennis($any($event.target).checked)" /> Played
          tennis</label
        >
        <a class="btn small ghost" routerLink="/train">{{
          done() ? 'Open ' + workoutName() : 'Log ' + workoutName()
        }}</a>
      </div>
    </section>
  `,
})
export class Today {
  private readonly store = inject(TrackerStore);
  protected readonly r0 = r0;
  protected readonly abs = Math.abs;
  protected readonly proteinFloor = PROTEIN_FLOOR;

  protected readonly d = this.store.curDay;
  protected readonly t = computed(() => targetFor(this.store.cur()));
  protected readonly tot = computed(() => totals(this.d().foods));
  protected readonly left = computed(() => this.t().kcal - this.tot().kcal);
  protected readonly macros = computed(() => {
    const [p, f, c] = MACROS[this.t().kcal];
    const tot = this.tot();
    return [
      { name: 'Protein', value: tot.p, goal: p },
      { name: 'Carbs', value: tot.c, goal: c },
      { name: 'Fat', value: tot.f, goal: f },
    ];
  });
  protected readonly done = computed(() => workoutDone(this.d()));
  /** The day's logged workout, or the next one in the active split's rotation. */
  protected readonly workoutName = computed(() => {
    const w = this.d().workout;
    if (w) return findWorkout(findSplit(w.split), w.type)?.name ?? 'workout';
    return suggestWorkout(this.store.days(), this.store.cur(), this.store.activeSplit()).name;
  });
  protected readonly avg = computed(() => avgWeight(this.store.days(), this.store.cur()));
  protected readonly avgClass = computed(() => {
    const a = this.avg();
    if (a == null || this.t().pre) return 'num avg';
    const diff = a - this.t().expected;
    return 'num avg ' + (diff <= 0.5 ? 'good' : diff <= 1.5 ? 'warn' : 'bad');
  });

  setWeight(v: string) {
    const w = parseFloat(String(v).replace(',', '.'));
    this.store.update(this.store.cur(), (d) => (d.weight = w > 30 && w < 300 ? Math.round(w * 10) / 10 : null));
  }

  setTennis(on: boolean) {
    this.store.update(this.store.cur(), (d) => (d.tennis = on));
  }
}
