/** Dates are handled as local "YYYY-MM-DD" strings; Date objects are pinned to noon to dodge DST edges. */
const pad = (n: number) => String(n).padStart(2, '0');

export const toStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const fromStr = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

export const addDays = (s: string, n: number) => {
  const d = fromStr(s);
  d.setDate(d.getDate() + n);
  return toStr(d);
};

export const diffDays = (a: string, b: string) => Math.round((fromStr(a).getTime() - fromStr(b).getTime()) / 86400000);

export const todayStr = () => toStr(new Date());

export const fmtDay = (s: string) =>
  fromStr(s).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });

export const fmtShort = (s: string) => fromStr(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
