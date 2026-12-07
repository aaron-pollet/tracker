import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { MAX_SETS, SetEntry } from '../../core/day.model';
import { NOTE_MAX } from '../../core/exercises';
import { parseDecimal } from '../../core/numbers';
import { ExerciseRow } from './exercise-row';

/** One value typed into a set row. */
export interface SetInput {
  index: number;
  field: keyof SetEntry;
  value: number | null;
}

/** One exercise: swap picker, note, last time's sets and today's set inputs. Presentational only. */
@Component({
  selector: 'app-exercise-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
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
        <span class="badge">Extra</span>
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
    <div class="sets">
      <span></span><span class="hd">kg</span><span class="hd">reps</span>
      @for (i of s.rows; track i) {
        <span class="sn">{{ i + 1 }}</span>
        <input
          class="in num"
          type="text"
          inputmode="decimal"
          autocomplete="off"
          [value]="s.mine[i]?.kg ?? ''"
          [placeholder]="s.last?.sets?.[i]?.kg ?? ''"
          (input)="enter(i, 'kg', $event)"
          [attr.aria-label]="s.opt.name + ' set ' + (i + 1) + ' kg'"
        />
        <input
          class="in num"
          type="number"
          inputmode="numeric"
          [value]="s.mine[i]?.reps ?? ''"
          [placeholder]="s.last?.sets?.[i]?.reps ?? ''"
          (input)="enter(i, 'reps', $event)"
          [attr.aria-label]="s.opt.name + ' set ' + (i + 1) + ' reps'"
        />
      }
    </div>
    @if (s.rows.length < maxRows) {
      <button class="btn ghost small addset" type="button" (click)="addSet.emit()">+ Set</button>
    }
  `,
})
export class ExerciseCard {
  readonly row = input.required<ExerciseRow>();

  readonly swap = output<string>();
  readonly addSet = output<void>();
  readonly entry = output<SetInput>();
  readonly note = output<string>();
  readonly remove = output<void>();

  protected readonly maxRows = MAX_SETS;
  protected readonly noteMax = NOTE_MAX;
  protected readonly editingNote = signal(false);

  protected enter(index: number, field: keyof SetEntry, e: Event) {
    this.entry.emit({ index, field, value: parseDecimal((e.target as HTMLInputElement).value) });
  }

  protected saveNote(text: string) {
    this.note.emit(text);
    this.editingNote.set(false);
  }
}
