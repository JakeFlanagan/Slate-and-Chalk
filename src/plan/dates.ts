// Plain calendar dates as "YYYY-MM-DD" strings, done in UTC so time zones and clock changes
// never shift a day.

export type ISODate = string;

export const toDate = (d: ISODate) => new Date(`${d}T00:00:00Z`);
export const iso = (d: Date): ISODate => d.toISOString().slice(0, 10);

export function addDays(d: ISODate, n: number): ISODate {
  const x = toDate(d);
  x.setUTCDate(x.getUTCDate() + n);
  return iso(x);
}

export function weekday(d: ISODate): number {
  const w = toDate(d).getUTCDay();
  return w === 0 ? 7 : w;
}

export function mondayOf(d: ISODate): ISODate {
  return addDays(d, 1 - weekday(d));
}

export function nextWeekday(d: ISODate, wd: number): ISODate {
  return addDays(d, (wd - weekday(d) + 7) % 7);
}

export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86_400_000);
}

export function* eachDay(from: ISODate, to: ISODate) {
  for (let d = from; d <= to; d = addDays(d, 1)) yield d;
}

export const isISODate = (s: unknown): s is string => typeof s === "string" && /^(19|20|21)\d{2}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toDate(s).getTime()) && toDate(s).toISOString().startsWith(s);

// Western Easter Sunday (Anonymous Gregorian algorithm).
export function easterSunday(year: number): ISODate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
