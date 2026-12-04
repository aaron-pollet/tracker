import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { fmtShort } from '../../core/dates';
import { SetEntry } from '../../core/day.model';
import { defaultOption, filled, lastSets, suggestWorkout, workoutDone } from '../../core/day-math';
import {
  customExerciseId,
  EXERCISE_GROUPS,
  EXERCISE_NAMES,
  EXTRA_MAX,
  extraSlotId,
  noteKey,
  slotChoices,
  workoutKey,
} from '../../core/exercises';
import { Days } from '../../core/day.model';
import { ExerciseOption, findSplit, findWorkout, Slot } from '../../core/splits';
import { TrackerStore } from '../../core/tracker.store';

@Component({
  selector: 'app-train',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, NgTemplateOutlet],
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
          <ng-container *ngTemplateOutlet="exercise; context: { $implicit: s }" />
        }
      </section>
    }

    <section class="card extras">
      <h2><span>Extra exercises</span></h2>
      <p class="note mt0">Added by you, on top of the program.</p>
      @for (s of extras(); track s.opt.id) {
        <ng-container *ngTemplateOutlet="exercise; context: { $implicit: s }" />
      }
      @if (adding()) {
        <form class="stack add-ex" (submit)="addExtra($event)">
          <label class="f" for="exPick"
            >Exercise
            <select
              class="in"
              id="exPick"
              name="exercise"
              required
              (change)="picked.set($any($event.target).value)"
            >
              <option value="" selected disabled>Choose an exercise…</option>
              @for (g of addGroups(); track g.label) {
                <optgroup [label]="g.label">
                  @for (x of g.items; track x.id) {
                    <option [value]="x.id">{{ x.name }}</option>
                  }
                </optgroup>
              }
              <option value="custom">Something else (type a name)</option>
            </select>
          </label>
          @if (picked() === 'custom') {
            <label class="f" for="exName"
              >Name
              <input
                class="in"
                id="exName"
                name="name"
                maxlength="60"
                required
                placeholder="e.g. Landmine row"
              />
            </label>
          }
          <div class="row">
            <label class="f grow" for="exSets"
              >Sets
              <input
                class="in num"
                id="exSets"
                name="sets"
                type="number"
                inputmode="numeric"
                min="1"
                max="20"
                value="3"
                required
              />
            </label>
            <label class="f grow" for="exReps"
              >Reps
              <input class="in" id="exReps" name="reps" maxlength="20" value="8–12" />
            </label>
          </div>
          @if (addError(); as err) {
            <p class="note bad m0" role="alert">{{ err }}</p>
          }
          <div class="row">
            <button class="btn" type="submit">Add to {{ workout().name }}</button>
            <button class="btn ghost" type="button" (click)="adding.set(false)">Cancel</button>
          </div>
        </form>
      } @else {
        <button class="btn ghost" type="button" (click)="startAdding()">+ Add exercise</button>
        <p class="note mt10">
          Added exercises come back every time you do {{ workout().name }} in this split, until you
          remove them.
        </p>
      }
    </section>

    <ng-template #exercise let-s>
      <div class="ex" [class.ex-extra]="s.extra">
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
          @if (s.extra) {
            <span class="badge">Extra</span>
            <span class="grow"></span>
            <button class="btn ghost small" type="button" (click)="removeExtra(s)">Remove</button>
          } @else {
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
                    {{ o.name }}{{ s.program.length > 1 ? ' · ' + o.sets + '×' + o.reps : '' }}
                  </option>
                }
              </optgroup>
              <optgroup label="Swap for a similar exercise">
                @for (o of s.similar; track o.id) {
                  <option [value]="o.id" [selected]="o.id === s.opt.id">{{ o.name }}</option>
                }
              </optgroup>
            </select>
          }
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
    </ng-template>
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

    const extraIds = this.extraDefs().map((x) => x.id);

    return workout.blocks.map((block) =>
      block.map((slot) => {
        const { program, similar } = slotChoices(workout, slot, extraIds);
        const all = [...program, ...similar];
        const optId = choices[slot.id] ?? defaultOption(days, cur, all);
        const opt = all.find((o) => o.id === optId) ?? program[0];
        const isSwap = !program.some((o) => o.id === opt.id);
        return this.row(days, cur, sets, extra, notes, slot, opt, program, similar, isSwap, false);
      }),
    );
  });

  /** Exercises you added to this workout of the split. */
  private readonly extraDefs = computed(
    () => this.store.extras()[workoutKey(this.split().id, this.workout().id)] ?? [],
  );

  protected readonly extras = computed(() => {
    const days = this.store.days();
    const cur = this.store.cur();
    const w = this.d().workout;
    const sets: Record<string, SetEntry[]> =
      w?.split === this.split().id && w.type === this.workout().id ? w.sets : {};
    const extra = this.extraSets();
    const notes = this.store.notes();
    return this.extraDefs().map((x) => {
      const opt: ExerciseOption = { id: x.id, name: x.name, sets: x.sets, reps: x.reps || '–' };
      const slot: Slot = { id: extraSlotId(x.id), options: [opt] };
      return this.row(days, cur, sets, extra, notes, slot, opt, [opt], [], false, true);
    });
  });

  private row(
    days: Days,
    cur: string,
    sets: Record<string, SetEntry[]>,
    extraRows: Record<string, number>,
    notes: Record<string, string>,
    slot: Slot,
    opt: ExerciseOption,
    program: ExerciseOption[],
    similar: ExerciseOption[],
    isSwap: boolean,
    extra: boolean,
  ) {
    const key = noteKey(this.split().id, this.workout().id, slot.id);
    const mine = sets[opt.id] ?? [];
    const last = lastSets(days, cur, opt.id);
    const lastLabel = last
      ? `Last (${fmtShort(last.date)}): ` +
        last.sets
          .filter(filled)
          .map((x) => `${x.kg != null ? x.kg + 'kg' : 'BW'}×${x.reps ?? '–'}`)
          .join(', ')
      : 'First time: start light, 3–4 reps in reserve.';
    const rowCount = Math.min(20, Math.max(opt.sets + (extraRows[slot.id] ?? 0), mine.length));
    return {
      slot,
      opt,
      program,
      similar,
      extra,
      ids: [...program, ...similar].map((o) => o.id),
      swappedFor: isSwap ? program.map((o) => o.name).join(' / ') : null,
      key,
      note: notes[key] ?? '',
      last,
      lastLabel,
      mine,
      rows: Array.from({ length: rowCount }, (_, i) => i),
    };
  }

  /* ---------- adding / removing extras ---------- */

  protected readonly adding = linkedSignal<string, boolean>({
    source: () => `${this.store.cur()}|${this.workout().id}`,
    computation: () => false,
  });
  protected readonly picked = signal('');
  protected readonly addError = signal<string | null>(null);

  /** The catalog, minus exercises already in this workout (program, current swaps, extras). */
  protected readonly addGroups = computed(() => {
    const inUse = this.inUse();
    return EXERCISE_GROUPS.map((g) => ({
      label: g.label,
      items: g.items.filter((x) => !inUse.has(x.id)),
    })).filter((g) => g.items.length);
  });

  private inUse() {
    return new Set([
      ...this.workout()
        .blocks.flat()
        .flatMap((s) => s.options.map((o) => o.id)),
      ...this.blocks()
        .flat()
        .map((r) => r.opt.id),
      ...this.extraDefs().map((x) => x.id),
    ]);
  }

  startAdding() {
    this.picked.set('');
    this.addError.set(null);
    this.adding.set(true);
  }

  addExtra(e: Event) {
    e.preventDefault();
    const form = new FormData(e.target as HTMLFormElement);
    const field = (n: string) => String(form.get(n) ?? '').trim();
    const choice = field('exercise');
    const custom = choice === 'custom';
    const name = custom ? field('name') : (EXERCISE_NAMES[choice] ?? '');
    const id = custom ? customExerciseId(name) : choice;
    if (!id || !name) {
      this.addError.set(
        custom ? 'Give the exercise a name with letters or numbers.' : 'Choose an exercise.',
      );
      return;
    }
    if (this.extraDefs().length >= EXTRA_MAX) {
      this.addError.set(`A workout can have up to ${EXTRA_MAX} extra exercises.`);
      return;
    }
    if (this.inUse().has(id)) {
      this.addError.set(`${name} is already in this workout.`);
      return;
    }
    const sets = Math.min(20, Math.max(1, Math.round(Number(field('sets')) || 3)));
    const extra = { id, name, sets, reps: field('reps') };
    if (this.store.addExtra(this.split().id, this.workout().id, extra)) {
      this.adding.set(false);
    } else {
      this.addError.set("Couldn't add that exercise.");
    }
  }

  removeExtra(s: { opt: ExerciseOption; mine: SetEntry[] }) {
    const loggedToday = s.mine.some(filled);
    const where = `${s.opt.name} from ${this.workout().name}`;
    const msg = loggedToday
      ? `Remove ${where}? Today's sets for it are deleted; earlier logs stay in your history.`
      : `Remove ${where}? Earlier logs stay in your history.`;
    if (!confirm(msg)) return;
    if (loggedToday) {
      this.store.update(this.store.cur(), (d) => {
        if (d.workout) delete d.workout.sets[s.opt.id];
      });
    }
    this.store.removeExtra(this.split().id, this.workout().id, s.opt.id);
  }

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
