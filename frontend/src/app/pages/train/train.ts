import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { fmtShort, fromStr } from '../../core/dates';
import { SetEntry } from '../../core/day.model';
import { filled, lastSets, suggestType } from '../../core/day-math';
import { DOW_PLAN, WORKOUTS, WorkoutType } from '../../core/plan';
import { TrackerStore } from '../../core/tracker.store';

@Component({
  selector: 'app-train',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card">
      <h2>
        <span>Workout</span>
        <span>{{ planLabel() }}</span>
      </h2>
      <div class="seg" role="group" aria-label="Choose workout">
        <button type="button" [attr.aria-pressed]="type() === 'A'" (click)="pick.set('A')">Workout A</button>
        <button type="button" [attr.aria-pressed]="type() === 'B'" (click)="pick.set('B')">Workout B</button>
        <button type="button" aria-pressed="false" (click)="clear()">Clear</button>
      </div>
      <p class="note mt10">
        Suggested next: <b>{{ suggested() }}</b>. Hit the top of the rep range on every set, then add weight next time.
      </p>
    </section>

    <section class="card">
      @for (ex of exercises(); track ex.id) {
        <div class="ex">
          <div class="ex-h">
            <b>{{ ex.name }}</b><span>{{ ex.sets }} × {{ ex.reps }}</span>
          </div>
          <div class="last">{{ ex.lastLabel }}</div>
          <div class="sets">
            <span></span><span class="hd">kg</span><span class="hd">reps</span>
            @for (i of ex.rows; track i) {
              <span class="sn">{{ i + 1 }}</span>
              <input
                class="in num"
                type="number"
                inputmode="decimal"
                step="0.5"
                [value]="ex.mine[i]?.kg ?? ''"
                [placeholder]="ex.last?.sets?.[i]?.kg ?? ''"
                (input)="setValue(ex.id, i, 'kg', $any($event.target).value)"
                [attr.aria-label]="ex.name + ' set ' + (i + 1) + ' kg'"
              />
              <input
                class="in num"
                type="number"
                inputmode="numeric"
                [value]="ex.mine[i]?.reps ?? ''"
                [placeholder]="ex.last?.sets?.[i]?.reps ?? ''"
                (input)="setValue(ex.id, i, 'reps', $any($event.target).value)"
                [attr.aria-label]="ex.name + ' set ' + (i + 1) + ' reps'"
              />
            }
          </div>
        </div>
      }
    </section>
  `,
})
export class Train {
  private readonly store = inject(TrackerStore);
  private readonly d = this.store.curDay;

  /** A workout picked on screen but not typed into yet; reset when the date changes. */
  protected readonly pick = linkedSignal<string, WorkoutType | null>({ source: this.store.cur, computation: () => null });

  protected readonly suggested = computed(() => suggestType(this.store.days(), this.store.cur()));
  protected readonly type = computed<WorkoutType>(() => this.pick() ?? this.d().workout?.type ?? this.suggested());

  protected readonly planLabel = computed(() => {
    const p = DOW_PLAN[fromStr(this.store.cur()).getDay()];
    return p === 'lift' ? 'scheduled lifting day' : p === 'tennis' ? 'tennis day' : 'rest day';
  });

  protected readonly exercises = computed(() => {
    const type = this.type();
    const w = this.d().workout;
    const sets: Record<string, SetEntry[]> = w?.type === type ? w.sets : {};
    return WORKOUTS[type].map((ex) => {
      const last = lastSets(this.store.days(), this.store.cur(), type, ex.id);
      const lastLabel = last
        ? `Last (${fmtShort(last.date)}): ` +
          last.sets
            .filter(filled)
            .map((s) => `${s.kg != null ? s.kg + 'kg' : 'BW'}×${s.reps ?? '–'}`)
            .join(', ')
        : 'First time: start light, 3–4 reps in reserve.';
      return { ...ex, last, lastLabel, mine: sets[ex.id] ?? [], rows: Array.from({ length: ex.sets }, (_, i) => i) };
    });
  });

  /** Typing into the other workout replaces the day's logged workout, as in the original app. */
  setValue(exId: string, i: number, key: keyof SetEntry, raw: string) {
    const type = this.type();
    const v = raw === '' ? null : parseFloat(raw.replace(',', '.'));
    this.store.update(this.store.cur(), (d) => {
      if (!d.workout || d.workout.type !== type) d.workout = { type, sets: {} };
      const arr = (d.workout.sets[exId] ??= []);
      while (arr.length <= i) arr.push({ kg: null, reps: null });
      arr[i][key] = v != null && Number.isFinite(v) ? v : null;
    });
  }

  clear() {
    this.store.update(this.store.cur(), (d) => (d.workout = null));
    this.pick.set(null);
  }
}
