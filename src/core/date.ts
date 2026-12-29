// Dates are plain 'YYYY-MM-DD' strings and times are 'HH:MM', always in the phone's own time zone.
const DAY = 86400000;
const utc = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const pad = (n: number) => String(n).padStart(2, '0');

export const addDays = (iso: string, n: number) => new Date(utc(iso) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / DAY);
/** 0 = Sunday */
export const dow = (iso: string) => new Date(utc(iso)).getUTCDay();
export const mondayOf = (iso: string) => addDays(iso, -((dow(iso) + 6) % 7));
export const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(utc(s)) && addDays(s, 0) === s;
export const isTime = (s: unknown): s is string => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

export interface Now { date: string; time: string }
export const nowOf = (d = new Date()): Now => ({
  date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
  time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
});
export const toLocalDate = (iso: string, time: string) =>
  new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10), +time.slice(0, 2), +time.slice(3, 5));

export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dayNum = (iso: string) => +iso.slice(8, 10);
export const monthName = (iso: string) => MONTHS[+iso.slice(5, 7) - 1];
/** Monday, 5 October */
export const longDate = (iso: string) => `${DAYS[dow(iso)]}, ${dayNum(iso)} ${monthName(iso)}`;
/** Mon 5 Oct */
export const shortDate = (iso: string) => `${DAYS[dow(iso)].slice(0, 3)} ${dayNum(iso)} ${monthName(iso).slice(0, 3)}`;
/** 3:00 */
export const clock = (t: string) => `${(+t.slice(0, 2) + 11) % 12 + 1}:${t.slice(3, 5)}`;
/** 3:00 PM */
export const clock12 = (t: string) => `${clock(t)} ${+t.slice(0, 2) < 12 ? 'AM' : 'PM'}`;
/** 12 or 2:30, for headlines */
export const clockShort = (t: string) => clock(t).replace(':00', '');
export const minusMinutes = (t: string, m: number) => {
  const v = Math.max(0, +t.slice(0, 2) * 60 + +t.slice(3, 5) - m);
  return `${pad(Math.floor(v / 60))}:${pad(v % 60)}`;
};
