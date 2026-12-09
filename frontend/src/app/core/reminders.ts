/** Reminder settings and whether this phone can get push notifications. Mirrors the backend's RemindersDto. */
export interface Reminders {
  /** IANA zone the times are in, e.g. "Europe/Brussels" (this phone's). */
  timeZone: string;
  /** "HH:mm", or null for off. */
  weighIn: string | null;
  workout: string | null;
  /** ISO weekdays: 1 = Monday … 7 = Sunday. */
  workoutDays: number[];
  /** Sundays. */
  checkIn: string | null;
}

export const WEEKDAYS = [
  { n: 1, label: 'Mon' },
  { n: 2, label: 'Tue' },
  { n: 3, label: 'Wed' },
  { n: 4, label: 'Thu' },
  { n: 5, label: 'Fri' },
  { n: 6, label: 'Sat' },
  { n: 7, label: 'Sun' },
] as const;

/** Times a reminder gets when you switch it on. */
export const DEFAULT_TIMES = { weighIn: '07:30', workout: '17:00', checkIn: '19:00' } as const;

/** Whether push works here: yes, only once installed (iPhone in Safari), or not at all. */
export type PushSupport = 'ok' | 'install-first' | 'unsupported';

/** What the browser offers, passed in so the rule stays testable. */
export interface PushEnv {
  pushManager: boolean;
  serviceWorker: boolean;
  /** Opened from the home screen rather than in a browser tab. */
  standalone: boolean;
  iOS: boolean;
}

/** On an iPhone, web push only works in an app added to the home screen. */
export function pushSupport(env: PushEnv): PushSupport {
  if (env.iOS && !env.standalone) return 'install-first';
  return env.pushManager && env.serviceWorker ? 'ok' : 'unsupported';
}

/** Turns a reminder on (with its default time) or off. */
export function toggled(r: Reminders, key: keyof typeof DEFAULT_TIMES): Reminders {
  return { ...r, [key]: r[key] === null ? DEFAULT_TIMES[key] : null };
}

/** Adds or removes a workout weekday, keeping them in order. */
export function toggledDay(r: Reminders, day: number): Reminders {
  const days = r.workoutDays.includes(day)
    ? r.workoutDays.filter((d) => d !== day)
    : [...r.workoutDays, day].sort((a, b) => a - b);
  return { ...r, workoutDays: days };
}
