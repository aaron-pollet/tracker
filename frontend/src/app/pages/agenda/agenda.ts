import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { monthGrid, summarize } from '../../core/agenda';
import { fmtDay, fromStr, todayStr } from '../../core/dates';
import { hasData } from '../../core/day.model';
import { r0, workoutDone } from '../../core/day-math';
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
                [class.today]="cell.date === today"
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
        @if (month().avgWeight != null) {
          · avg {{ month().avgWeight!.toFixed(1) }} kg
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
        @if (!s.weight && !s.food && !s.workout && !s.tennis) {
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
  private readonly store = inject(TrackerStore);
  private readonly router = inject(Router);

  protected readonly today = todayStr();
  protected readonly weekdays = WEEKDAYS;
  protected readonly fmtDay = fmtDay;
  protected readonly r0 = r0;

  /** The month shown, as its first day; starts at the date the header is on. */
  protected readonly monthStart = signal(this.store.cur().slice(0, 8) + '01');
  protected readonly selected = signal(this.store.cur());

  protected readonly monthLabel = computed(() =>
    fromStr(this.monthStart()).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
  );

  protected readonly grid = computed(() => {
    const d = fromStr(this.monthStart());
    const days = this.store.days();
    return monthGrid(d.getFullYear(), d.getMonth()).map((week) =>
      week.map((date) => {
        if (!date) return null;
        const day = days[date];
        const workout = workoutDone(day);
        const food = !!day?.foods.length;
        const weight = day?.weight != null;
        const tennis = !!day?.tennis;
        const done = [
          workout && 'workout',
          food && 'food',
          weight && 'weight',
          tennis && 'tennis',
        ].filter(Boolean);
        return {
          date,
          n: Number(date.slice(8)),
          workout,
          food,
          weight,
          tennis,
          any: hasData(day),
          label: `${fmtDay(date)}: ${done.length ? done.join(', ') : 'nothing logged'}`,
        };
      }),
    );
  });

  protected readonly month = computed(() => {
    const cells = this.grid()
      .flat()
      .filter((c) => !!c);
    const days = this.store.days();
    const weights = cells.map((c) => days[c.date]?.weight).filter((w): w is number => w != null);
    return {
      workouts: cells.filter((c) => c.workout).length,
      foodDays: cells.filter((c) => c.food).length,
      weighIns: weights.length,
      avgWeight: weights.length ? weights.reduce((a, b) => a + b, 0) / weights.length : null,
    };
  });

  protected readonly summary = computed(() => {
    const date = this.selected();
    const day = this.store.days()[date];
    return day
      ? summarize(day, this.store.extras())
      : { date, weight: null, food: null, workout: null, tennis: false };
  });

  protected target(date: string) {
    return targetFor(date).kcal;
  }

  shiftMonth(n: number) {
    const d = fromStr(this.monthStart());
    d.setMonth(d.getMonth() + n, 1);
    const start = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
    this.monthStart.set(start);
    if (!this.selected().startsWith(start.slice(0, 8))) this.selected.set(start);
  }

  /** Jump to the day in the regular screens, to look closer or edit. */
  open(date: string) {
    this.store.cur.set(date);
    this.router.navigate(['/today']);
  }
}
