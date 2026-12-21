import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { isCheckInDay } from '../../core/check-in';
import { fmtShort } from '../../core/dates';
import { avgWeight, r0, suggestWorkout, totals, workoutDone } from '../../core/day-math';
import { adaptiveSummary } from '../../core/adaptive';
import { setWeight, toWeight, WEIGHT_MAX, WEIGHT_MIN } from '../../core/day.model';
import { parseDecimal } from '../../core/numbers';
import { macrosFor, PROTEIN_FLOOR, proteinLow, weightStatus } from '../../core/plan';
import { findWorkout } from '../../core/splits';
import { TrackerStore } from '../../core/tracker.store';
import { Meter } from '../../shared/meter';

/** The Today tab: calories and macros left, the morning weigh-in and the day's training. */
@Component({
  selector: 'app-today',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Meter, RouterLink],
  template: `
    @if (checkInDay()) {
      <a class="card checkin-link" routerLink="/progress">
        <b>Weekly check-in</b> <span class="note">See how your week went →</span>
      </a>
    }
    <section class="card">
      <h2>
        <span>Calories</span
        ><span>{{ adaptiveOn() ? 'adaptive' : 'target' }} {{ r0(t().kcal) }}</span>
      </h2>
      <div class="big">
        <span class="num">{{ r0(abs(left())) }}</span><span>{{
          left() >= 0 ? 'kcal left' : 'kcal over'
        }}</span>
      </div>
      <app-meter [value]="tot().kcal" [target]="t().kcal" />
      <div class="macros">
        @for (m of macros(); track m.name) {
          <div class="macro">
            <b>{{ m.name }}</b>
            <span class="num"
              >{{ r0(m.value) }}<small> / {{ m.goal }} g</small></span
            >
            <app-meter [value]="m.value" [target]="m.goal" />
          </div>
        }
      </div>
      @if (adaptiveNote(); as note) {
        <p class="note mt12">{{ note }}</p>
      }
      @if (proteinLow()) {
        <p class="note mt12">
          Protein is under your {{ proteinFloor }} g floor. Prioritise a lean protein in the next
          meal.
        </p>
      }
    </section>

    <section class="card">
      <h2>
        <span>Morning weight</span>
        @if (!t().pre) {
          <span>plan: {{ t().expected.toFixed(1) }} kg</span>
        }
      </h2>
      <form class="weigh" (submit)="saveWeight($event, wIn.value)">
        <label class="f" for="wIn"
          >{{ store.isToday() ? "Today's weight" : 'Weight on ' + fmtShort(store.cur()) }} (kg)
          <input
            #wIn
            class="in num"
            id="wIn"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            placeholder="e.g. 104,6"
            [value]="d().weight ?? ''"
            (change)="setWeight(wIn.value)"
            [attr.aria-invalid]="!!weightError()"
            [attr.aria-describedby]="weightError() ? 'wErr' : null"
        /></label>
        <button class="btn" type="submit">{{ d().weight === null ? 'Save' : 'Update' }}</button>
      </form>
      @if (weightError(); as err) {
        <p id="wErr" class="note bad mt8" role="alert">{{ err }}</p>
      } @else if (d().weight !== null) {
        <p class="note good mt8" role="status">
          ✓ {{ d().weight }} kg {{ d().weightImported ? 'from Apple Health' : 'saved' }}
        </p>
      }
      <p class="note mt10">
        @if (avg(); as a) {
          7-day average <b class="num avg" [class]="gap()?.status">{{ a.toFixed(1) }} kg</b>
          @if (gap(); as g) {
            · {{ g.kg.toFixed(1) }} kg {{ g.ahead ? 'ahead of' : 'behind' }} plan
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
          ><input
            type="checkbox"
            [checked]="d().tennis"
            (change)="setTennis($any($event.target).checked)"
          />
          Played tennis</label
        >
        <a class="btn small ghost" routerLink="/train">{{
          (done() ? 'Open ' : 'Log ') + workoutName()
        }}</a>
      </div>
    </section>
  `,
})
export class Today {
  protected readonly store = inject(TrackerStore);
  protected readonly r0 = r0;
  protected readonly fmtShort = fmtShort;
  protected readonly abs = Math.abs;
  protected readonly proteinFloor = PROTEIN_FLOOR;

  protected readonly d = this.store.curDay;
  protected readonly t = computed(() => this.store.target(this.store.cur()));
  /** The adaptive target is the one in use on this day. */
  protected readonly adaptiveOn = computed(
    () => this.store.kcalMode() === 'adaptive' && this.store.cur() >= this.store.today(),
  );
  /** What the adaptive estimate says, in adaptive mode only. */
  protected readonly adaptiveNote = computed(() =>
    this.adaptiveOn() ? adaptiveSummary(this.store.adaptive()) : null,
  );
  protected readonly tot = computed(() => totals(this.d().foods));
  protected readonly left = computed(() => this.t().kcal - this.tot().kcal);
  protected readonly proteinLow = computed(() => proteinLow(this.tot(), this.t().kcal));
  protected readonly macros = computed(() => {
    const goal = macrosFor(this.t().kcal);
    const tot = this.tot();
    return [
      { name: 'Protein', value: tot.p, goal: goal.protein },
      { name: 'Carbs', value: tot.c, goal: goal.carbs },
      { name: 'Fat', value: tot.f, goal: goal.fat },
    ];
  });
  protected readonly done = computed(() => workoutDone(this.d()));
  protected readonly checkInDay = computed(
    () => this.store.isToday() && isCheckInDay(this.store.cur()),
  );
  /** The day's logged workout, or the next one in the active split's rotation. */
  protected readonly workoutName = computed(() => {
    const w = this.d().workout;
    if (w) return findWorkout(this.store.splitFor(w.split, w.type), w.type)?.name ?? 'workout';
    return suggestWorkout(this.store.days(), this.store.cur(), this.store.activeSplit()).name;
  });
  protected readonly avg = computed(() => avgWeight(this.store.days(), this.store.cur()));
  /** The 7-day average against the plan; null before the plan starts or without weigh-ins. */
  protected readonly gap = computed(() => {
    const a = this.avg();
    const t = this.t();
    if (a == null || t.pre) return null;
    const diff = a - t.expected;
    return { kg: Math.abs(diff), ahead: diff <= 0, status: weightStatus(a, t.expected) };
  });

  /** Why the typed weight wasn't saved; reset when the day changes. */
  protected readonly weightError = linkedSignal<string, string | null>({
    source: this.store.cur,
    computation: () => null,
  });

  protected saveWeight(e: Event, raw: string) {
    e.preventDefault();
    this.setWeight(raw);
  }

  /**
   * Saves the typed weight; empty clears it. Anything else that isn't a plausible weight is not saved.
   * Enter fires both "change" and "submit", so an unchanged weight isn't saved again.
   */
  protected setWeight(raw: string) {
    const typed = raw.trim();
    const weight = toWeight(parseDecimal(typed));
    if (typed && weight == null) {
      this.weightError.set(
        `Not saved: enter your weight in kg between ${WEIGHT_MIN} and ${WEIGHT_MAX}, e.g. 104,6.`,
      );
      return;
    }
    this.weightError.set(null);
    if (weight === this.d().weight) return;
    this.store.update(this.store.cur(), (d) => setWeight(d, weight));
  }

  protected setTennis(on: boolean) {
    this.store.update(this.store.cur(), (d) => (d.tennis = on));
  }
}
