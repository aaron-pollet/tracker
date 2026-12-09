import { chartGeometry, niceStep, rangeStart } from './chart';

describe('chart geometry', () => {
  it('picks round gridline steps', () => {
    expect(niceStep(0.7)).toBe(1);
    expect(niceStep(1.6)).toBe(2);
    expect(niceStep(2.2)).toBe(2.5);
    expect(niceStep(34)).toBe(50);
    expect(niceStep(0)).toBe(1);
  });

  it('places points in time order inside the window and leaves the rest out', () => {
    const g = chartGeometry({
      from: '2026-01-01',
      to: '2026-01-31',
      series: [
        {
          style: 'line',
          values: [
            { date: '2026-01-31', value: 82 },
            { date: '2025-12-20', value: 90 },
            { date: '2026-01-01', value: 84 },
          ],
        },
      ],
    });
    const pts = g.series[0].points;
    expect(pts.map((p) => p.date)).toEqual(['2026-01-01', '2026-01-31']);
    expect(pts[0].x).toBeLessThan(pts[1].x);
    expect(pts[0].y).toBeLessThan(pts[1].y); // higher value, higher up
    expect(g.grid[0].v).toBeLessThanOrEqual(82);
    expect(g.grid.at(-1)!.v).toBeGreaterThanOrEqual(84);
    expect(g.xLabels).toHaveLength(4);
    expect(g.empty).toBe(false);
  });

  it('starts bars at zero and gives them a width', () => {
    const g = chartGeometry({
      from: '2026-01-01',
      to: '2026-02-28',
      fromZero: true,
      reference: { value: 2000, label: 'target' },
      series: [{ style: 'bars', barDays: 7, values: [{ date: '2026-01-05', value: 2100 }] }],
    });
    expect(g.grid[0].v).toBe(0);
    expect(g.series[0].barWidth).toBeGreaterThan(2);
    expect(g.reference?.label).toBe('target');
  });

  it('says when there is nothing to draw', () => {
    expect(
      chartGeometry({
        from: '2026-01-01',
        to: '2026-01-31',
        series: [{ style: 'line', values: [] }],
      }).empty,
    ).toBe(true);
  });

  it('counts periods back from today; All starts at the first value', () => {
    expect(rangeStart('1m', '2026-03-31', null)).toBe('2026-03-01');
    expect(rangeStart('all', '2026-03-31', '2025-06-01')).toBe('2025-06-01');
    expect(rangeStart('all', '2026-03-31', null)).toBe('2026-03-01');
  });
});
