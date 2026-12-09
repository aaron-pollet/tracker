import {
  firstAndLatest,
  measurementSeries,
  partSummaries,
  PhotoInfo,
  setMeasurement,
} from './body';
import { Days, emptyDay, normalizeDay } from './day.model';

const days: Days = {
  '2026-12-01': { ...emptyDay('2026-12-01'), measurements: { waist: 104, arm: 38 } },
  '2026-12-15': { ...emptyDay('2026-12-15'), measurements: { waist: 101.5 } },
};

describe('body measurements', () => {
  it('lists a part over time and sums up every part', () => {
    expect(measurementSeries(days, 'waist')).toEqual([
      { date: '2026-12-01', value: 104 },
      { date: '2026-12-15', value: 101.5 },
    ]);
    const [waist, , , arm, , neck] = partSummaries(days);
    expect(waist).toMatchObject({ latest: { date: '2026-12-15', cm: 101.5 }, change: -2.5 });
    expect(arm).toMatchObject({ latest: { date: '2026-12-01', cm: 38 }, change: null });
    expect(neck.latest).toBeNull();
  });

  it('sets and clears a measurement on a day', () => {
    const d = emptyDay('2026-12-20');
    setMeasurement(d, 'hips', 110);
    expect(d.measurements).toEqual({ hips: 110 });
    setMeasurement(d, 'hips', null);
    expect(d.measurements).toEqual({});
  });

  it('keeps only known parts with plausible sizes from outside data', () => {
    const d = normalizeDay({
      date: '2026-12-20',
      measurements: { waist: '98,46', tail: 20, neck: 5, arm: 'x' },
    });
    expect(d?.measurements).toEqual({ waist: 98.5 });
    expect(normalizeDay({ date: '2026-12-20' })?.measurements).toEqual({});
  });
});

describe('progress photos', () => {
  it('pairs the first and latest photo of a pose', () => {
    const photos: PhotoInfo[] = [
      { id: 'c', date: '2027-02-01', pose: 'front' },
      { id: 'a', date: '2026-12-01', pose: 'front' },
      { id: 'b', date: '2027-01-01', pose: 'side' },
    ];
    expect(firstAndLatest(photos, 'front')).toEqual({ first: photos[1], latest: photos[0] });
    expect(firstAndLatest(photos, 'side')).toBeNull();
  });
});
