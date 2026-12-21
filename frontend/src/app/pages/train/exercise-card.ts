import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { MAX_SETS, SetEntry } from '../../core/day.model';
import { NOTE_MAX } from '../../core/exercises';
import { parseDecimal } from '../../core/numbers';
import { fmtKg } from '../../core/progression';
import { platesText } from '../../core/warmup';
import {
  addWarmups,
  enterSet,
  SetEdit,
  toggleTick,
  toggleWarmup,
} from '../../core/workout-session';
import { ExerciseHistory } from '../../shared/exercise-history';
import { ExerciseRow, SetRow } from './exercise-row';

/** One exercise: swap picker, note, last time's sets, what to lift and today's set inputs. Presentational only. */
@Component({
  selector: 'app-exercise-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ExerciseHistory],
  host: { class: 'ex', '[class.ex-extra]': 'row().extra' },
  template: `
    @let s = row();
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
        @if (badge(); as b) {
          <span class="badge">{{ b }}</span>
        }
        <span class="grow"></span>
        <button class="btn ghost small" type="button" (click)="remove.emit()">Remove</button>
      } @else {
        <select
          class="in sel"
          [attr.aria-label]="'Swap ' + s.opt.name + ' for a similar exercise'"
          (change)="swap.emit($any($event.target).value)"
        >
          <optgroup [label]="s.program.length > 1 ? 'In the program (pick one)' : 'In the program'">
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
        [attr.aria-expanded]="editingNote()"
        (click)="editingNote.set(!editingNote())"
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
    @if (editingNote()) {
      <textarea
        class="in note-in"
        rows="2"
        [attr.maxlength]="noteMax"
        [attr.aria-label]="'Note for ' + s.opt.name"
        placeholder="e.g. No chin-up bar at my gym, doing lat pulldown instead"
        [value]="s.note"
        (blur)="saveNote($any($event.target).value)"
      ></textarea>
      <p class="note mt0">
        Saved when you tap outside. Shown every time this exercise comes up in the split.
      </p>
    } @else if (s.note) {
      <p class="ex-note">{{ s.note }}</p>
    }
    <div class="last">{{ s.lastLabel }}</div>
    @if (s.advice; as a) {
      <p class="advice" [class.next]="a.when === 'next'" role="status">
        <b>{{ a.when === 'next' ? 'Next time' : 'Today' }}:</b> {{ a.text }}
      </p>
    }
    @if (s.record !== null) {
      <p class="record" role="status">🏆 <b>New record!</b> {{ s.record }}</p>
    }
    <div class="sets">
      <span class="hd">set</span><span class="hd">kg</span><span class="hd">reps</span
      ><span class="hd">done</span>
      @for (r of s.rows; track r.index) {
        <button
          class="sn"
          type="button"
          [class.warm]="r.warmup"
          [attr.aria-pressed]="r.warmup"
          [attr.aria-label]="
            s.opt.name +
            ' set ' +
            (r.index + 1) +
            (r.warmup ? ': warm-up, tap to make it a working set' : ': tap to mark as warm-up')
          "
          (click)="toggle(r.index)"
        >
          {{ r.label }}
        </button>
        <input
          class="in num"
          [class.warm]="r.warmup"
          type="text"
          inputmode="decimal"
          autocomplete="off"
          [value]="s.mine[r.index]?.kg ?? ''"
          [placeholder]="r.placeholder.kg"
          (input)="enter(r.index, 'kg', $event)"
          [attr.aria-label]="s.opt.name + ' set ' + (r.index + 1) + ' kg'"
        />
        <input
          class="in num"
          [class.warm]="r.warmup"
          type="number"
          inputmode="numeric"
          [value]="s.mine[r.index]?.reps ?? ''"
          [placeholder]="r.placeholder.reps"
          (input)="enter(r.index, 'reps', $event)"
          [attr.aria-label]="s.opt.name + ' set ' + (r.index + 1) + ' reps'"
        />
        <button
          class="tick"
          type="button"
          [class.on]="r.ticked"
          [disabled]="!r.canTick"
          [attr.aria-pressed]="r.ticked"
          [attr.aria-label]="s.opt.name + ' set ' + (r.index + 1) + ': ' + tickHint(r)"
          (click)="tick(r)"
        >
          ✓
        </button>
      }
    </div>
    <div class="ex-foot">
      @if (s.rows.length < maxRows) {
        <button class="btn ghost small addset" type="button" (click)="addSet.emit()">+ Set</button>
      }
      <button
        class="btn ghost small"
        type="button"
        [attr.aria-expanded]="showTip()"
        (click)="showTip.set(!showTip())"
      >
        How to progress
      </button>
      <button
        class="btn ghost small"
        type="button"
        [attr.aria-expanded]="showWarmup()"
        (click)="showWarmup.set(!showWarmup())"
      >
        Warm-up
      </button>
      <button
        class="btn ghost small"
        type="button"
        [attr.aria-expanded]="showHistory()"
        (click)="showHistory.set(!showHistory())"
      >
        History
      </button>
    </div>
    @if (showWarmup()) {
      @let w = s.warmup;
      <div class="warmup">
        @if (w !== null) {
          <b>Warm-up for {{ kg(w.work) }} kg</b>
          @if (w.sets.length) {
            <ul>
              @for (x of w.sets; track $index) {
                <li>
                  {{ kg(x.kg!) }} kg × {{ x.reps }}
                  @if (w.barbell) {
                    <span class="note"> · {{ plates(x.kg!) }}</span>
                  }
                </li>
              }
            </ul>
          } @else {
            <p class="note m0">No warm-up sets needed: make your first set an easy one.</p>
          }
          @if (w.barbell) {
            <p class="note m0">
              Working sets, {{ kg(w.work) }} kg: {{ plates(w.work) }} on a 20 kg bar.
            </p>
          }
          @if (w.sets.length && !w.logged) {
            <button class="btn ghost small" type="button" (click)="addRamp(w.sets)">
              Add as warm-up sets
            </button>
          }
        } @else {
          <p class="note m0">Enter your weight in set 1 and I'll work out the warm-up.</p>
        }
      </div>
    }
    @if (showTip()) {
      <p class="tip">
        {{ s.tip }} Tick ✓ each set when you've done it: only ticked sets count. Tap a set number to
        mark it as a warm-up: warm-ups don't count.
      </p>
    }
    @if (showHistory()) {
      <app-exercise-history class="ex-hist" [exerciseId]="s.opt.id" [name]="s.opt.name" />
    }
  `,
})
export class ExerciseCard {
  readonly row = input.required<ExerciseRow>();
  /** The tag on an added exercise ("Extra" on top of a program); none in a workout you built. */
  readonly badge = input<string | null>('Extra');

  readonly swap = output<string>();
  readonly addSet = output<void>();
  /** A change to this exercise's sets: a value typed, a warm-up marked or warm-ups added. */
  readonly edit = output<SetEdit>();
  /** A set was ticked off: it's done (its index), time to rest. */
  readonly setDone = output<number>();
  readonly note = output<string>();
  readonly remove = output<void>();

  protected readonly maxRows = MAX_SETS;
  protected readonly noteMax = NOTE_MAX;
  protected readonly editingNote = signal(false);
  protected readonly showTip = signal(false);
  protected readonly showWarmup = signal(false);
  protected readonly kg = fmtKg;
  protected readonly plates = platesText;
  protected readonly showHistory = signal(false);

  protected enter(index: number, field: 'kg' | 'reps', e: Event) {
    const value = parseDecimal((e.target as HTMLInputElement).value);
    this.edit.emit((d, at) => enterSet(d, at, index, field, value));
  }

  /** What tapping the tick does, for screen readers. */
  protected tickHint(r: SetRow): string {
    if (r.ticked) return 'done, tap to undo';
    if (!r.canTick) return 'enter it first';
    return r.suggested.kg !== null || r.suggested.reps !== null
      ? 'tap when done, empty boxes take last time'
      : 'tap when done';
  }

  /** Ticks a set off (it counts from now, and the rest starts) or takes the tick back. */
  protected tick(r: SetRow) {
    if (!r.canTick) return;
    this.edit.emit((d, at) => toggleTick(d, at, r.index, r.suggested));
    if (!r.ticked) this.setDone.emit(r.index);
  }

  /** Toggles a set between warm-up and working set. */
  protected toggle(index: number) {
    this.edit.emit((d, at) => toggleWarmup(d, at, index));
  }

  protected addRamp(sets: SetEntry[]) {
    this.edit.emit((d, at) => addWarmups(d, at, sets));
  }

  protected saveNote(text: string) {
    this.note.emit(text);
    this.editingNote.set(false);
  }
}
