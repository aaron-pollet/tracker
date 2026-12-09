import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { ChartSpec, chartGeometry, PlacedPoint } from '../core/chart';
import { fmtShort } from '../core/dates';

/**
 * Draws a chart from a spec: lines, dots or bars over dates. Tap a point to read its value.
 * Presentational only: the page builds the spec.
 */
@Component({
  selector: 'app-line-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = geo();
    <svg
      class="chart"
      [attr.viewBox]="'0 0 ' + c.width + ' ' + c.height"
      role="img"
      [attr.aria-label]="label()"
    >
      @for (g of c.grid; track g.v) {
        <line
          [attr.x1]="c.left"
          [attr.x2]="c.width - c.right"
          [attr.y1]="g.y"
          [attr.y2]="g.y"
          stroke="var(--line)"
          stroke-width="1"
        />
        <text
          [attr.x]="c.left - 6"
          [attr.y]="g.y + 4"
          text-anchor="end"
          font-size="10"
          fill="var(--muted)"
        >
          {{ g.v }}
        </text>
      }
      @for (x of c.xLabels; track $index) {
        <text
          [attr.x]="x.x"
          [attr.y]="c.height - 6"
          text-anchor="middle"
          font-size="10"
          fill="var(--muted)"
        >
          {{ x.label }}
        </text>
      }
      @if (c.reference; as ref) {
        <line
          [attr.x1]="c.left"
          [attr.x2]="c.width - c.right"
          [attr.y1]="ref.y"
          [attr.y2]="ref.y"
          stroke="var(--good)"
          stroke-dasharray="3 3"
          stroke-width="1"
        />
        <text
          [attr.x]="c.width - c.right"
          [attr.y]="ref.y - 4"
          text-anchor="end"
          font-size="10"
          fill="var(--good)"
        >
          {{ ref.label }}
        </text>
      }
      @for (s of c.series; track $index) {
        @let colour = s.muted ? 'var(--muted)' : 'var(--accent)';
        @switch (s.style) {
          @case ('bars') {
            @for (p of s.points; track p.date) {
              <rect
                [attr.x]="p.x - s.barWidth / 2"
                [attr.y]="min(p.y, s.baseY)"
                [attr.width]="s.barWidth"
                [attr.height]="abs(s.baseY - p.y)"
                [attr.fill]="colour"
                [attr.fill-opacity]="picked()?.date === p.date ? 0.9 : 0.55"
                rx="2"
                (click)="picked.set(p)"
              />
            }
          }
          @case ('dots') {
            @for (p of s.points; track p.date) {
              <circle
                [attr.cx]="p.x"
                [attr.cy]="p.y"
                r="2.3"
                [attr.fill]="colour"
                fill-opacity=".45"
              />
            }
          }
          @case ('line') {
            @if (s.points.length > 1) {
              <polyline
                [attr.points]="s.path"
                fill="none"
                [attr.stroke]="colour"
                [attr.stroke-width]="s.muted ? 1.5 : 2.2"
                [attr.stroke-opacity]="s.muted ? 0.6 : 1"
                stroke-linejoin="round"
              />
            }
            @if (!s.muted) {
              @for (p of s.points; track p.date) {
                <circle
                  [attr.cx]="p.x"
                  [attr.cy]="p.y"
                  [attr.r]="picked()?.date === p.date ? 4.5 : 3"
                  [attr.fill]="colour"
                />
              }
            }
          }
        }
        @if (!s.muted && s.style !== 'bars') {
          @for (p of s.points; track p.date) {
            <circle
              class="hit"
              [attr.cx]="p.x"
              [attr.cy]="p.y"
              r="10"
              fill="transparent"
              (click)="picked.set(p)"
            />
          }
        }
      }
      @if (c.empty) {
        <text
          [attr.x]="(c.left + c.width - c.right) / 2"
          [attr.y]="c.height / 2"
          text-anchor="middle"
          font-size="12"
          fill="var(--muted)"
        >
          {{ emptyText() }}
        </text>
      }
    </svg>
    <p class="note chart-read" aria-live="polite">
      @if (picked(); as p) {
        {{ day(p.date) }} · <b class="num">{{ format()(p.value) }}</b>
      } @else {
        {{ hint() }}
      }
    </p>
  `,
})
export class LineChart {
  readonly spec = input.required<ChartSpec>();
  /** Describes the chart for screen readers. */
  readonly label = input.required<string>();
  readonly emptyText = input('Nothing logged in this period yet');
  /** Formats a tapped value, e.g. "82.5 kg". */
  readonly format = input<(v: number) => string>((v) => String(v));
  readonly hint = input('Tap a point to see its value.');

  protected readonly geo = computed(() => chartGeometry(this.spec()));
  /** The tapped point; cleared when the chart's data changes. */
  protected readonly picked = linkedSignal<ChartSpec, PlacedPoint | null>({
    source: this.spec,
    computation: () => null,
  });
  protected readonly day = fmtShort;
  protected readonly min = Math.min;
  protected readonly abs = Math.abs;
}
