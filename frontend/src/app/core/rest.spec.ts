import { programRest, restLeft, restSeconds } from './rest';

describe('rest between sets', () => {
  it("reads the program's rest from a tip, taking the short end of a range", () => {
    expect(programRest('Warm up 6, 4, 2 reps. Rest 3 min, drop ~10% each set.')).toBe(180);
    expect(programRest('Go a bit heavier each set. Rest 2–3 min.')).toBe(120);
    expect(programRest('rest 90 s between rounds')).toBe(90);
    expect(programRest('Rest 1,5 min')).toBe(90);
    expect(programRest('Drop ~10% for set 2.')).toBeNull();
    expect(programRest(undefined)).toBeNull();
  });

  it('falls back to a usual rest for the kind of exercise', () => {
    expect(restSeconds('squat', 'Squat')).toBe(180);
    expect(restSeconds('dbcurl', 'DB curls')).toBe(120);
    expect(restSeconds('pushdown', 'Rope pushdowns')).toBe(90);
    expect(restSeconds('squat', 'Squat', 'Rest 2–3 min.')).toBe(120);
  });

  it('counts down whole seconds and stops at zero', () => {
    expect(restLeft(10_000, 0)).toBe(10);
    expect(restLeft(10_000, 9_100)).toBe(1);
    expect(restLeft(10_000, 12_000)).toBe(0);
  });
});
