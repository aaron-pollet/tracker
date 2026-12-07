import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { calendarDay, monthGrid, monthStats, summarize } from '../../core/agenda';
import { addMonths, fmtDay, fmtMonth, fromStr } from '../../core/dates';
import { emptyDay } from '../../core/day.model';
import { r0 } from '../../core/day-math';
import { targetFor } from '../../core/plan';
import { TrackerStore } from '../../core/tracker.store';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Agenda: a month calendar marking what you logged each day, and the details of the day you tap. */
@Component({
  selector: 'app-agenda',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card">
      <div class="cal-h">
        <button class="iconbtn" type="button" (click)="shiftMonth(-1)" aria-label="Previous month">
          &#8249;
        </button>
        <h2 class="m0">
          <span>{{ monthLabel() }}</span>
        </h2>
        <button class="iconbtn" type="button" (click)="shiftMonth(1)" aria-label="Next month">
          &#8250;
        </button>
      </div>
      <div class="cal" role="grid" [attr.aria-label]="monthLabel()">
        @for (d of weekdays; track d) {
          <span class="cal-wd" role="columnheader">{{ d }}</span>
        }
        @for (week of grid(); track $index) {
          @for (cell of week; track $index) {
            @if (cell) {
              <button
                type="button"
                class="cal-day"
                role="gridcell"
                [class.today]="cell.date === store.today()"
                [class.sel]="cell.date === selected()"
                [class.empty]="!cell.any"
                [attr.aria-label]="cell.label"
                [attr.aria-selected]="cell.date === selected()"
                (click)="selected.set(cell.date)"
              >
                <span class="cal-n">{{ cell.n }}</span>
                <span class="dots" aria-hidden="true">
                  @if (cell.workout) {
                    <i class="dot lift"></i>
                  }
                  @if (cell.food) {
                    <i class="dot food"></i>
                  }
                  @if (cell.weight) {
                    <i class="dot weight"></i>
                  }
                  @if (cell.tennis) {
                    <i class="dot tennis"></i>
                  }
                </span>
              </button>
            } @else {
              <span class="cal-pad"></span>
            }
          }
        }
      </div>
      <p class="legend">
        <span><i class="dot lift"></i> Workout</span>
        <span><i class="dot food"></i> Food</span>
        <span><i class="dot weight"></i> Weight</span>
        <span><i class="dot tennis"></i> Tennis</span>
      </p>
      <p class="note m0">
        This month: {{ month().workouts }} workout{{ month().workouts === 1 ? '' : 's' }} · food on
        {{ month().foodDays }} day{{ month().foodDays === 1 ? '' : 's' }} ·
        {{ month().weighIns }} weigh-in{{ month().weighIns === 1 ? '' : 's' }}
        @let avg = month().avgWeight;
        @if (avg !== null) {
          · avg {{ avg.toFixed(1) }} kg
        }
      </p>
    </section>

    @if (summary(); as s) {
      <section class="card">
        <h2>
          <span>{{ fmtDay(s.date) }}</span>
          <button class="btn ghost small" type="button" (click)="open(s.date)">
            Open this day
          </button>
        </h2>
        @if (s.empty) {
          <p class="note m0">Nothing logged on this day.</p>
        }
        @if (s.weight) {
          <div class="ag-row">
            <i class="dot weight"></i><b>Weight</b
            ><span class="num">{{ s.weight.toFixed(1) }} kg</span>
          </div>
        }
        @if (s.food; as f) {
          <div class="ag-row">
            <i class="dot food"></i><b>Food</b>
            <span>
              <span class="num">{{ r0(f.kcal) }}</span> / {{ target(s.date) }} kcal · P
              {{ r0(f.p) }} g · C {{ r0(f.c) }} g · F {{ r0(f.f) }} g
              <span class="muted">({{ f.items }} item{{ f.items === 1 ? '' : 's' }})</span>
            </span>
          </div>
        }
        @if (s.tennis) {
          <div class="ag-row"><i class="dot tennis"></i><b>Tennis</b><span>Played</span></div>
        }
        @if (s.workout; as w) {
          <div class="ag-row">
            <i class="dot lift"></i><b>Workout</b>
            <span
              >{{ w.title }}
              @if (w.time) {
                <span class="muted"> · {{ w.time }}</span>
              }
            </span>
          </div>
          <ul class="ag-ex">
            @for (x of w.exercises; track x.name) {
              <li>
                <b>{{ x.name }}</b><span>{{ x.sets }}</span>
              </li>
            }
          </ul>
        }
      </section>
    }
  `,
})
export class Agenda {
  protected readonly store = inject(TrackerStore);
  private readonly router = inject(Router);

  protected readonly weekdays = WEEKDAYS;
  protected readonly fmtDay = fmtDay;
  protected readonly r0 = r0;

  /** The month shown, as its first day; starts at the date the header is on. */
  protected readonly monthStart = signal(this.store.cur().slice(0, 8) + '01');
  protected readonly selected = signal(this.store.cur());

  protected readonly monthLabel = computed(() => fmtMonth(this.monthStart()));

  protected readonly grid = computed(() => {
    const d = fromStr(this.monthStart());
    const days = this.store.days();
    return monthGrid(d.getFullYear(), d.getMonth()).map((week) =>
      week.map((date) => (date ? calendarDay(date, days[date]) : null)),
    );
  });

  protected readonly month = computed(() => {
    const dates = this.grid()
      .flat()
      .flatMap((c) => (c ? [c.date] : []));
    return monthStats(this.store.days(), dates);
  });

  protected readonly summary = computed(() => {
    const date = this.selected();
    return summarize(
      this.store.days()[date] ?? emptyDay(date),
      this.store.extras(),
      this.store.customWorkouts(),
    );
  });

  protected target(date: string) {
    return targetFor(date).kcal;
  }

  protected shiftMonth(n: number) {
    const start = addMonths(this.monthStart(), n);
    this.monthStart.set(start);
    if (!this.selected().startsWith(start.slice(0, 8))) this.selected.set(start);
  }

  /** Jump to the day in the regular screens, to look closer or edit. */
  protected open(date: string) {
    this.store.cur.set(date);
    this.router.navigate(['/today']);
  }
}
