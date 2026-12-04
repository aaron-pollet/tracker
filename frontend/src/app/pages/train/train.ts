import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { fmtShort } from '../../core/dates';
import { SetEntry } from '../../core/day.model';
import { defaultOption, filled, lastSets, suggestWorkout, workoutDone } from '../../core/day-math';
import { noteKey, slotChoices } from '../../core/exercises';
import { findSplit, findWorkout } from '../../core/splits';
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
          <button
            type="button"
            [attr.aria-pressed]="workout().id === w.id"
            (click)="pick.set(w.id)"
          >
            {{ w.name }}
          </button>
        }
        <button type="button" aria-pressed="false" (click)="clear()">Clear</button>
      </div>
      <p class="note mt10">
        Suggested next: <b>{{ suggested().name }}</b>.
        {{
          split().progression ??
            'Hit the top of the rep range on every set, then add weight next time.'
        }}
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
          <h2>
            <span>Block {{ b + 1 }} of {{ blocks().length }}</span>
          </h2>
        }
        @for (s of block; track s.slot.id) {
          <div class="ex">
            <div class="ex-h">
              <b>
                @if (s.slot.label) {
                  <small>{{ s.slot.label }}</small>
                }
                {{ s.opt.name }}
              </b>
              <span>{{ s.opt.sets }} × {{ s.opt.reps }}</span>
            </div>
            <div class="ex-tools">
              <select
                class="in sel"
                [attr.aria-label]="'Swap ' + s.opt.name + ' for a similar exercise'"
                (change)="choose(s.slot.id, $any($event.target).value)"
              >
                <optgroup
                  [label]="s.program.length > 1 ? 'In the program (pick one)' : 'In the program'"
                >
                  @for (o of s.program; track o.id) {
                    <option [value]="o.id" [selected]="o.id === s.opt.id">
                      {{ o.name }}{{ s.program.length > 1 ? " · " + o.sets + "×" + o.reps : "" }}
                    </option>
                  }
                </optgroup>
                <optgroup label="Swap for a similar exercise">
                  @for (o of s.similar; track o.id) {
                    <option [value]="o.id" [selected]="o.id === s.opt.id">{{ o.name }}</option>
                  }
                </optgroup>
              </select>
              <button
                class="btn ghost small"
                type="button"
                [attr.aria-expanded]="editing() === s.key"
                (click)="editing.set(editing() === s.key ? null : s.key)"
              >
                {{ s.note ? 'Edit note' : '+ Note' }}
              </button>
            </div>
            @if (s.swappedFor) {
              <div class="tip">Swapped in for {{ s.swappedFor }}.</div>
            }
            @if (s.opt.tip) {
              <div class="tip">{{ s.opt.tip }}</div>
            }
            @if (editing() === s.key) {
              <textarea
                class="in note-in"
                rows="2"
                maxlength="300"
                [attr.aria-label]="'Note for ' + s.opt.name"
                placeholder="e.g. No chin-up bar at my gym, doing lat pulldown instead"
                [value]="s.note"
                (blur)="saveNote(s.key, $any($event.target).value)"
              ></textarea>
              <p class="note mt0">
                Saved when you tap outside. Shown every time this exercise comes up in the split.
              </p>
            } @else if (s.note) {
              <p class="ex-note">{{ s.note }}</p>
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
                  (input)="setValue(s.ids, s.opt.id, i, 'kg', $any($event.target).value)"
                  [attr.aria-label]="s.opt.name + ' set ' + (i + 1) + ' kg'"
                />
                <input
                  class="in num"
                  type="number"
                  inputmode="numeric"
                  [value]="s.mine[i]?.reps ?? ''"
                  [placeholder]="s.last?.sets?.[i]?.reps ?? ''"
                  (input)="setValue(s.ids, s.opt.id, i, 'reps', $any($event.target).value)"
                  [attr.aria-label]="s.opt.name + ' set ' + (i + 1) + ' reps'"
                />
              }
            </div>
            @if (s.rows.length < 20) {
              <button class="btn ghost small addset" type="button" (click)="addSet(s.slot.id)">
                + Set
              </button>
            }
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
  protected readonly pick = linkedSignal<string, string | null>({
    source: this.store.cur,
    computation: () => null,
  });

  protected readonly suggested = computed(() =>
    suggestWorkout(this.store.days(), this.store.cur(), this.split()),
  );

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

  /** Extra set rows added with "+ Set" (slot id -> count), for this day and workout. */
  private readonly extraSets = linkedSignal<string, Record<string, number>>({
    source: () => `${this.store.cur()}|${this.workout().id}`,
    computation: () => ({}),
  });

  /** The note being edited (its key), if any. */
  protected readonly editing = signal<string | null>(null);

  protected readonly done = computed(() => workoutDone(this.d()));

  protected readonly blocks = computed(() => {
    const days = this.store.days();
    const cur = this.store.cur();
    const split = this.split();
    const workout = this.workout();
    const w = this.d().workout;
    const sets: Record<string, SetEntry[]> =
      w?.split === split.id && w.type === workout.id ? w.sets : {};
    const choices = this.choices();
    const extra = this.extraSets();
    const notes = this.store.notes();

    return workout.blocks.map((block) =>
      block.map((slot) => {
        const { program, similar } = slotChoices(workout, slot);
        const all = [...program, ...similar];
        const optId = choices[slot.id] ?? defaultOption(days, cur, all);
        const opt = all.find((o) => o.id === optId) ?? program[0];
        const isSwap = !program.some((o) => o.id === opt.id);
        const key = noteKey(split.id, workout.id, slot.id);
        const mine = sets[opt.id] ?? [];
        const last = lastSets(days, cur, opt.id);
        const lastLabel = last
          ? `Last (${fmtShort(last.date)}): ` +
            last.sets
              .filter(filled)
              .map((x) => `${x.kg != null ? x.kg + 'kg' : 'BW'}×${x.reps ?? '–'}`)
              .join(', ')
          : 'First time: start light, 3–4 reps in reserve.';
        const rowCount = Math.min(20, Math.max(opt.sets + (extra[slot.id] ?? 0), mine.length));
        return {
          slot,
          opt,
          program,
          similar,
          ids: all.map((o) => o.id),
          swappedFor: isSwap ? program.map((o) => o.name).join(' / ') : null,
          key,
          note: notes[key] ?? '',
          last,
          lastLabel,
          mine,
          rows: Array.from({ length: rowCount }, (_, i) => i),
        };
      }),
    );
  });

  choose(slotId: string, optionId: string) {
    this.choices.update((c) => ({ ...c, [slotId]: optionId }));
  }

  addSet(slotId: string) {
    this.extraSets.update((x) => ({ ...x, [slotId]: (x[slotId] ?? 0) + 1 }));
  }

  saveNote(key: string, text: string) {
    this.store.setNote(key, text);
    this.editing.set(null);
  }

  /**
   * Typing into a workout other than the one logged replaces the day's workout. Within a slot only one
   * exercise is kept (program option or swap): typing into one drops sets logged for the others that day.
   */
  setValue(slotIds: string[], exId: string, i: number, key: keyof SetEntry, raw: string) {
    const split = this.split().id;
    const type = this.workout().id;
    const v = raw === '' ? null : parseFloat(raw.replace(',', '.'));
    this.store.update(this.store.cur(), (d) => {
      if (!d.workout || d.workout.split !== split || d.workout.type !== type)
        d.workout = { split, type, sets: {} };
      for (const id of slotIds) if (id !== exId) delete d.workout.sets[id];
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
