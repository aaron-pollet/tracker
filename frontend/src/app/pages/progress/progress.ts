import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { addDays, fmtShort, todayStr } from '../../core/dates';
import { avgWeight, latestWeight, r0, totals, workoutDone } from '../../core/day-math';
import { EXPECTED, GOAL_W, KCAL, PROTEIN_FLOOR, START, START_W, targetFor, weekIdx, WEEKS } from '../../core/plan';
import { TrackerStore } from '../../core/tracker.store';
import { WeightChart } from './weight-chart';

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

@Component({
  selector: 'app-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [WeightChart],
  template: `
    <section class="card">
      <h2><span>Overall</span><span>goal {{ goal }} kg · 15%</span></h2>
      <div class="stats">
        <div class="stat"><b>Now (7-day)</b><span class="num">{{ now().toFixed(1) }}</span></div>
        <div class="stat"><b>Lost</b><span class="num" [class.good]="lost() > 0">{{ lost().toFixed(1) }}</span></div>
        <div class="stat"><b>To go</b><span class="num">{{ toGo().toFixed(1) }}</span></div>
      </div>
      <div class="meter mt14"><i [style.width.%]="progressPct()"></i></div>
      <p class="note mt8">
        @if (t().pre) {
          Plan starts Monday 7 December 2026.
        } @else {
          Week {{ min(t().week, weeks) }} of {{ weeks }} · plan says {{ t().expected.toFixed(1) }} kg this week.
        }
      </p>
    </section>

    <section class="card">
      <h2><span>Weight vs plan</span><span>kg</span></h2>
      <app-weight-chart />
      <p class="note mt6">
        <span class="muted">Grey line:</span> plan · <span class="accent">dots:</span> your weigh-ins ·
        <span class="accent">line:</span> 7-day average
      </p>
    </section>

    <section class="card">
      <h2><span>By week</span></h2>
      <div class="tbl">
        <table>
          <thead>
            <tr><th>Week</th><th>Plan kg</th><th>Avg kg</th><th>kcal</th><th>Protein</th><th>Lift/Ten.</th></tr>
          </thead>
          <tbody>
            @for (r of rows(); track r.w) {
              <tr [class.now]="r.w === t().week">
                <td>{{ r.w }} · {{ r.start }}</td>
                <td>{{ r.exp.toFixed(1) }}</td>
                <td [class]="r.avgCls">{{ r.avg == null ? '–' : r.avg.toFixed(1) }}</td>
                <td>{{ r.kcal == null ? '–' : r0(r.kcal) }}<span class="note"> /{{ r.target }}</span></td>
                <td [class]="r.pCls">{{ r.p == null ? '–' : r0(r.p) + ' g' }}</td>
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
        Losing over 1.2 kg/week after week 2: add 150–200 kcal. Two weeks behind plan: check tracking, then add ~2,000
        steps a day or cut 100–150 kcal (never below 1,800). Strength dropping and sleeping badly: 1–2 weeks at
        maintenance.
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

  protected readonly t = computed(() => targetFor(todayStr()));
  protected readonly now = computed(() => {
    const lw = latestWeight(this.store.days());
    return lw ? (avgWeight(this.store.days(), lw.date) ?? lw.w) : START_W;
  });
  protected readonly lost = computed(() => START_W - this.now());
  protected readonly toGo = computed(() => Math.max(0, this.now() - GOAL_W));
  protected readonly progressPct = computed(() => Math.min(100, Math.max(0, (this.lost() / (START_W - GOAL_W)) * 100)));

  protected readonly rows = computed(() => {
    const days = this.store.days();
    const lastWeek = Math.min(WEEKS - 1, Math.max(0, weekIdx(todayStr())));
    const rows = [];
    for (let w = lastWeek; w >= 0; w--) {
      const ws: number[] = [], kc: number[] = [], pr: number[] = [];
      let lifts = 0, tennis = 0;
      for (let i = 0; i < 7; i++) {
        const d = days[addDays(START, w * 7 + i)];
        if (!d) continue;
        if (d.weight) ws.push(d.weight);
        if (workoutDone(d)) lifts++;
        if (d.tennis) tennis++;
        if (d.foods.length) {
          const tt = totals(d.foods);
          kc.push(tt.kcal);
          pr.push(tt.p);
        }
      }
      const avg = mean(ws), p = mean(pr), exp = EXPECTED[w];
      rows.push({
        w: w + 1,
        start: fmtShort(addDays(START, w * 7)),
        exp,
        avg,
        avgCls: avg == null ? '' : avg <= exp + 0.5 ? 'good' : avg <= exp + 1.5 ? 'warn' : 'bad',
        kcal: mean(kc),
        target: KCAL[w],
        p,
        pCls: p == null ? '' : p >= PROTEIN_FLOOR ? 'good' : 'warn',
        lifts,
        tennis,
      });
    }
    return rows;
  });
}
