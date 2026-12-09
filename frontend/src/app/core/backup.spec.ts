import { backupJson, parseBackup } from './backup';
import { emptyDay } from './day.model';

describe('backup files', () => {
  it('round-trips an export', () => {
    const d = { ...emptyDay('2026-12-07'), weight: 104.6 };
    const json = backupJson(
      {
        activeSplit: 'mysplit',
        notes: { 'gzclp/d1/squat': 'Safety bars' },
        extras: { 'gzclp/d1': [{ id: 'facepull', name: 'Face pulls', sets: 3, reps: '15' }] },
        customWorkouts: [{ id: 'w-push', name: 'Push day' }],
        splitDays: [{ id: 'd-upper', name: 'Upper' }],
        meals: [
          { id: 'm-shake', name: 'Shake', foods: [{ name: 'Whey', kcal: 120, p: 24, c: 3, f: 1 }] },
        ],
        days: { [d.date]: d },
      },
      new Date('2026-12-07T08:00:00Z'),
    );
    expect(JSON.parse(json)).toMatchObject({ app: 'tracker', version: 2 });
    expect(parseBackup(JSON.parse(json))).toEqual({
      activeSplit: 'mysplit',
      notes: { 'gzclp/d1/squat': 'Safety bars' },
      extras: { 'gzclp/d1': [{ id: 'facepull', name: 'Face pulls', sets: 3, reps: '15' }] },
      customWorkouts: [{ id: 'w-push', name: 'Push day' }],
      splitDays: [{ id: 'd-upper', name: 'Upper' }],
      meals: [
        { id: 'm-shake', name: 'Shake', foods: [{ name: 'Whey', kcal: 120, p: 24, c: 3, f: 1 }] },
      ],
      days: [d],
    });
  });

  it('reads a bare map or array of days and drops anything malformed', () => {
    const map = { '2026-12-07': { date: '2026-12-07', weight: 104 }, junk: { date: 'x' } };
    expect(parseBackup(map).days.map((d) => d.date)).toEqual(['2026-12-07']);
    expect(parseBackup([{ date: '2026-12-08' }, 42]).days.map((d) => d.date)).toEqual([
      '2026-12-08',
    ]);
    expect(parseBackup({ activeSplit: 'nope', days: [] })).toEqual({
      activeSplit: null,
      notes: {},
      extras: {},
      customWorkouts: [],
      splitDays: [],
      meals: [],
      days: [],
    });
    expect(parseBackup('not a backup').days).toEqual([]);
  });
});
