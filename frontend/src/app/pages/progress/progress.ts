import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { fmtLong } from '../../core/dates';
import { r0 } from '../../core/day-math';
import { GOAL_W, START, targetFor, WEEKS } from '../../core/plan';
import { overall, weekRows } from '../../core/plan-progress';
import { TrackerStore } from '../../core/tracker.store';
import { CheckInCard } from './check-in';
import { ExerciseProgress } from './exercise-progress';
import { MeasurementsCard } from './measurements-card';
import { PhotosCard } from './photos-card';
import { Trends } from './trends';
import { WeightChart } from './weight-chart';

/** The Progress tab: weight against the plan overall, as a chart, and week by week. */
@Component({
  selector: 'app-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [WeightChart, ExerciseProgress, Trends, CheckInCard, MeasurementsCard, PhotosCard],
  template: `
    @let o = overall();
    <section class="card">
      <h2>
        <span>Overall</span><span>goal {{ goal }} kg · 15%</span>
      </h2>
      <div class="stats">
        <div class="stat">
          <b>Now (7-day)</b><span class="num">{{ o.now.toFixed(1) }}</span>
        </div>
        <div class="stat">
          <b>Lost</b><span class="num" [class.good]="o.lost > 0">{{ o.lost.toFixed(1) }}</span>
        </div>
        <div class="stat">
          <b>To go</b><span class="num">{{ o.toGo.toFixed(1) }}</span>
        </div>
      </div>
      <div class="meter mt14"><i [style.width.%]="o.pct"></i></div>
      <p class="note mt8">
        @if (t().pre) {
          Plan starts {{ planStart }}.
        } @else {
          Week {{ min(t().week, weeks) }} of {{ weeks }} · plan says
          {{ t().expected.toFixed(1) }} kg this week.
        }
      </p>
    </section>

    <app-check-in />

    <section class="card">
      <h2><span>Weight vs plan</span><span>kg</span></h2>
      <app-weight-chart />
      <p class="note mt6">
        <span class="muted">Grey line:</span> plan · <span class="accent">dots:</span> your
        weigh-ins · <span class="accent">line:</span> 7-day average
      </p>
    </section>

    <app-trends />

    <app-exercise-progress />

    <app-measurements-card />

    <app-photos-card />

    <section class="card">
      <h2><span>By week</span></h2>
      <div class="tbl">
        <table>
          <thead>
            <tr>
              <th>Week</th>
              <th>Plan kg</th>
              <th>Avg kg</th>
              <th>kcal</th>
              <th>Protein</th>
              <th>Lift/Ten.</th>
            </tr>
          </thead>
          <tbody>
            @for (r of rows(); track r.week) {
              <tr [class.now]="r.week === t().week">
                <td>{{ r.week }} · {{ r.start }}</td>
                <td>{{ r.expected.toFixed(1) }}</td>
                <td [class]="r.avgStatus">{{ r.avg === null ? '–' : r.avg.toFixed(1) }}</td>
                <td>
                  {{ r.kcal === null ? '–' : r0(r.kcal) }}<span class="note"> /{{ r.target }}</span>
                </td>
                <td [class]="r.proteinStatus">
                  {{ r.protein === null ? '–' : r0(r.protein) + ' g' }}
                </td>
                <td>{{ r.lifts }} / {{ r.tennis }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    <section class="card">
      <h2><span>If you're off track</span></h2>
      <p class="note m0">
        Losing over 1.2 kg/week after week 2: add 150–200 kcal. Two weeks behind plan: check
        tracking, then add ~2,000 steps a day or cut 100–150 kcal (never below 1,800). Strength
        dropping and sleeping badly: 1–2 weeks at maintenance.
      </p>
    </section>
  `,
})
export class Progress {
  private readonly store = inject(TrackerStore);
  protected readonly r0 = r0;
  protected readonly min = Math.min;
  protected readonly goal = GOAL_W;
  protected readonly weeks = WEEKS;
  protected readonly planStart = fmtLong(START);

  protected readonly t = computed(() => targetFor(this.store.today()));
  protected readonly overall = computed(() => overall(this.store.days()));
  protected readonly rows = computed(() => weekRows(this.store.days(), this.store.today()));
}
