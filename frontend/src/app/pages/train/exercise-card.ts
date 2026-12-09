import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { MAX_SETS } from '../../core/day.model';
import { NOTE_MAX } from '../../core/exercises';
import { parseDecimal } from '../../core/numbers';
import { ExerciseHistory } from '../../shared/exercise-history';
import { ExerciseRow } from './exercise-row';

/** One value typed into a set row. */
export interface SetInput {
  index: number;
  field: 'kg' | 'reps';
  value: number | null;
}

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
      <span class="hd">set</span><span class="hd">kg</span><span class="hd">reps</span>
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
          (click)="warmup.emit(r.index)"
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
        [attr.aria-expanded]="showHistory()"
        (click)="showHistory.set(!showHistory())"
      >
        History
      </button>
    </div>
    @if (showTip()) {
      <p class="tip">{{ s.tip }} Tap a set number to mark it as a warm-up: warm-ups don't count.</p>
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
  readonly entry = output<SetInput>();
  readonly note = output<string>();
  readonly remove = output<void>();
  /** The set at this index was tapped: toggle it between warm-up and working set. */
  readonly warmup = output<number>();

  protected readonly maxRows = MAX_SETS;
  protected readonly noteMax = NOTE_MAX;
  protected readonly editingNote = signal(false);
  protected readonly showTip = signal(false);
  protected readonly showHistory = signal(false);

  protected enter(index: number, field: 'kg' | 'reps', e: Event) {
    this.entry.emit({ index, field, value: parseDecimal((e.target as HTMLInputElement).value) });
  }

  protected saveNote(text: string) {
    this.note.emit(text);
    this.editingNote.set(false);
  }
}
