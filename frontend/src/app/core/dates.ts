/** Dates are handled as local "YYYY-MM-DD" strings; Date objects are pinned to noon to dodge DST edges. */
const pad = (n: number) => String(n).padStart(2, '0');

/** A Date as a local "YYYY-MM-DD". */
export const toStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** A "YYYY-MM-DD" as a Date at local noon. */
export const fromStr = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

/** The date `n` days later (or earlier, when negative). */
export const addDays = (s: string, n: number) => {
  const d = fromStr(s);
  d.setDate(d.getDate() + n);
  return toStr(d);
};

/** Days from `b` to `a`. */
export const diffDays = (a: string, b: string) =>
  Math.round((fromStr(a).getTime() - fromStr(b).getTime()) / 86400000);

/** Today, in local time. */
export const todayStr = () => toStr(new Date());

/** "Monday 7 Dec". */
export const fmtDay = (s: string) =>
  fromStr(s).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });

/** "7 Dec". */
export const fmtShort = (s: string) =>
  fromStr(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** "Mon 7 Dec". */
export const fmtWeekdayShort = (s: string) =>
  fromStr(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** "Monday 7 December 2026". */
export const fmtLong = (s: string) =>
  fromStr(s).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

/** "December 2026". */
export const fmtMonth = (s: string) =>
  fromStr(s).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

/** The first day of the month `n` months after the one `s` is in. */
export const addMonths = (s: string, n: number) => {
  const d = fromStr(s);
  d.setMonth(d.getMonth() + n, 1);
  return toStr(d);
};

/** The Monday of the week `s` is in. */
export const startOfWeek = (s: string) => addDays(s, -((fromStr(s).getDay() + 6) % 7));

/** The first day of the month `s` is in. */
export const startOfMonth = (s: string) => `${s.slice(0, 7)}-01`;
