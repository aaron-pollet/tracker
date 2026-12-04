import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { fmtShort } from '../../core/dates';
import { SetEntry } from '../../core/day.model';
import { defaultOption, filled, lastSets, suggestWorkout, workoutDone } from '../../core/day-math';
import { findSplit, findWorkout, Slot } from '../../core/splits';
import { TrackerStore } from '../../core/tracker.store';

@Component({
  selector: 'app-train',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="card">
      <h2>
        <span>{{ split().name }} split</span>
        @if (done()) {
          <span class="pill">✓ logged</span>
        }
      </h2>
      <div class="seg" role="group" aria-label="Choose workout">
        @for (w of split().workouts; track w.id) {
          <button type="button" [attr.aria-pressed]="workout().id === w.id" (click)="pick.set(w.id)">{{ w.name }}</button>
        }
        <button type="button" aria-pressed="false" (click)="clear()">Clear</button>
      </div>
      <p class="note mt10">
        Suggested next: <b>{{ suggested().name }}</b>. Hit the top of the rep range on every set, then add weight next
        time.
        @if (split().id !== store.activeSplitId()) {
          This day was logged with the {{ split().name }} split.
        } @else {
          <a routerLink="/settings">Change split</a>
        }
      </p>
    </section>

    @for (block of blocks(); track $index; let b = $index) {
      <section class="card">
        @if (blocks().length > 1) {
          <h2><span>Block {{ b + 1 }} of {{ blocks().length }}</span></h2>
        }
        @for (s of block; track s.slot.id) {
          <div class="ex">
            <div class="ex-h">
              <b>{{ s.slot.options.length > 1 ? s.slot.label : s.opt.name }}</b>
              <span>{{ s.opt.sets }} × {{ s.opt.reps }}</span>
            </div>
            @if (s.slot.options.length > 1) {
              <select
                class="in sel"
                [attr.aria-label]="'Exercise for ' + s.slot.label"
                (change)="choose(s.slot.id, $any($event.target).value)"
              >
                @for (o of s.slot.options; track o.id) {
                  <option [value]="o.id" [selected]="o.id === s.opt.id">{{ o.name }} · {{ o.sets }}×{{ o.reps }}</option>
                }
              </select>
            }
            <div class="last">{{ s.lastLabel }}</div>
            <div class="sets">
              <span></span><span class="hd">kg</span><span class="hd">reps</span>
              @for (i of s.rows; track i) {
                <span class="sn">{{ i + 1 }}</span>
                <input
                  class="in num"
                  type="number"
                  inputmode="decimal"
                  step="0.5"
                  [value]="s.mine[i]?.kg ?? ''"
                  [placeholder]="s.last?.sets?.[i]?.kg ?? ''"
                  (input)="setValue(s.slot, s.opt.id, i, 'kg', $any($event.target).value)"
                  [attr.aria-label]="s.opt.name + ' set ' + (i + 1) + ' kg'"
                />
                <input
                  class="in num"
                  type="number"
                  inputmode="numeric"
                  [value]="s.mine[i]?.reps ?? ''"
                  [placeholder]="s.last?.sets?.[i]?.reps ?? ''"
                  (input)="setValue(s.slot, s.opt.id, i, 'reps', $any($event.target).value)"
                  [attr.aria-label]="s.opt.name + ' set ' + (i + 1) + ' reps'"
                />
              }
            </div>
          </div>
        }
      </section>
    }
  `,
})
export class Train {
  protected readonly store = inject(TrackerStore);
  private readonly d = this.store.curDay;

  /** A day already logged keeps its own split; otherwise the active split applies. */
  protected readonly split = computed(() => {
    const w = this.d().workout;
    return w ? findSplit(w.split) : this.store.activeSplit();
  });

  /** A workout picked on screen but not typed into yet; reset when the date changes. */
  protected readonly pick = linkedSignal<string, string | null>({ source: this.store.cur, computation: () => null });

  protected readonly suggested = computed(() => suggestWorkout(this.store.days(), this.store.cur(), this.split()));

  protected readonly workout = computed(
    () =>
      findWorkout(this.split(), this.pick()) ??
      findWorkout(this.split(), this.d().workout?.type) ??
      this.suggested(),
  );

  /** Alternatives chosen on screen for this day and workout (slot id -> exercise id). */
  private readonly choices = linkedSignal<string, Record<string, string>>({
    source: () => `${this.store.cur()}|${this.workout().id}`,
    computation: () => ({}),
  });

  protected readonly done = computed(() => workoutDone(this.d()));

  protected readonly blocks = computed(() => {
    const days = this.store.days();
    const cur = this.store.cur();
    const split = this.split();
    const workout = this.workout();
    const w = this.d().workout;
    const sets: Record<string, SetEntry[]> = w?.split === split.id && w.type === workout.id ? w.sets : {};
    const choices = this.choices();

    return workout.blocks.map((block) =>
      block.map((slot) => {
        const optId = choices[slot.id] ?? defaultOption(days, cur, slot);
        const opt = slot.options.find((o) => o.id === optId) ?? slot.options[0];
        const last = lastSets(days, cur, opt.id);
        const lastLabel = last
          ? `Last (${fmtShort(last.date)}): ` +
            last.sets
              .filter(filled)
              .map((x) => `${x.kg != null ? x.kg + 'kg' : 'BW'}×${x.reps ?? '–'}`)
              .join(', ')
          : 'First time: start light, 3–4 reps in reserve.';
        return { slot, opt, last, lastLabel, mine: sets[opt.id] ?? [], rows: Array.from({ length: opt.sets }, (_, i) => i) };
      }),
    );
  });

  choose(slotId: string, optionId: string) {
    this.choices.update((c) => ({ ...c, [slotId]: optionId }));
  }

  /**
   * Typing into a workout other than the one logged replaces the day's workout. Within a slot only one
   * alternative is kept: typing into one drops sets logged for the others that day.
   */
  setValue(slot: Slot, exId: string, i: number, key: keyof SetEntry, raw: string) {
    const split = this.split().id;
    const type = this.workout().id;
    const v = raw === '' ? null : parseFloat(raw.replace(',', '.'));
    this.store.update(this.store.cur(), (d) => {
      if (!d.workout || d.workout.split !== split || d.workout.type !== type) d.workout = { split, type, sets: {} };
      for (const o of slot.options) if (o.id !== exId) delete d.workout.sets[o.id];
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
