import { pushSupport, Reminders, toggled, toggledDay } from './reminders';

const r: Reminders = {
  timeZone: 'Europe/Brussels',
  weighIn: null,
  workout: '17:00',
  workoutDays: [1, 5],
  checkIn: null,
};

describe('reminders', () => {
  it('only works on an iPhone once the app is on the home screen', () => {
    const base = { pushManager: true, serviceWorker: true, standalone: false, iOS: false };
    expect(pushSupport(base)).toBe('ok');
    expect(pushSupport({ ...base, iOS: true })).toBe('install-first');
    expect(pushSupport({ ...base, iOS: true, standalone: true })).toBe('ok');
    expect(pushSupport({ ...base, pushManager: false })).toBe('unsupported');
    expect(pushSupport({ ...base, serviceWorker: false })).toBe('unsupported');
  });

  it('switches a reminder on at its default time, and off', () => {
    expect(toggled(r, 'weighIn').weighIn).toBe('07:30');
    expect(toggled(r, 'workout').workout).toBeNull();
  });

  it('adds and removes workout days in order', () => {
    expect(toggledDay(r, 3).workoutDays).toEqual([1, 3, 5]);
    expect(toggledDay(r, 1).workoutDays).toEqual([5]);
  });
});
