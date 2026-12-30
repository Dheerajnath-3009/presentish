import { isDate, isTime } from './date';
import { defaultSettings, emptyState, KINDS, type State } from './types';

export const toBackup = (s: State) => JSON.stringify({ app: 'attendance-tracker', savedAt: new Date().toISOString(), state: s });

const str = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length < 300;
const count = (x: unknown) => Number.isInteger(x) && (x as number) >= 0 && (x as number) < 10000;
const arr = (x: unknown) => (Array.isArray(x) ? x : fail());
const rec = (x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, any>) : fail());
function fail(): never { throw new Error('bad backup'); }
const need = (c: unknown) => { if (!c) fail(); };
const inTarget = (t: unknown) => Number.isInteger(t) && (t as number) >= 50 && (t as number) <= 95;

/** Reads saved data back, dropping nothing silently: anything malformed throws. */
export function readState(raw: unknown): State {
  const x = rec(raw);
  need(x.v === 1);
  const out = emptyState();
  if (x.setup) {
    const u = rec(x.setup);
    need(isDate(u.start) && isDate(u.end) && u.start <= u.end && str(u.program) && count(u.semester) && str(u.batch) && (u.tt === undefined || str(u.tt)));
    // Guards the day-by-day loop against an absurd range.
    need(Date.parse(u.end) - Date.parse(u.start) < 400 * 86400000);
    out.setup = { program: u.program, semester: u.semester, batch: u.batch, start: u.start, end: u.end, ...(u.tt ? { tt: u.tt } : {}) };
  }
  out.subjects = arr(x.subjects).map((s: any) => { need(str(s.id) && str(s.code) && typeof s.name === 'string' && (s.target === undefined || inTarget(s.target))); return s; });
  const cls = (c: any) => { need(str(c.id) && str(c.subjectId) && KINDS.includes(c.kind) && isTime(c.start) && isTime(c.end)); return c; };
  out.slots = arr(x.slots).map((c: any) => { cls(c); need(c.day >= 0 && c.day <= 6 && (!c.from || isDate(c.from)) && (!c.until || isDate(c.until)) && (!c.ex || arr(c.ex).every(isDate)) && (c.guess === undefined || c.guess === true)); return c; });
  out.extras = arr(x.extras).map((c: any) => { cls(c); need(isDate(c.date)); return c; });
  for (const k of ['marks', 'plans'] as const) { out[k] = rec(x[k] ?? (k === 'plans' ? {} : null)); need(Object.values(out[k]).every((m) => m === 'P' || m === 'A' || m === 'C')); }
  out.holidays = rec(x.holidays); need(Object.entries(out.holidays).every(([d, name]) => isDate(d) && typeof name === 'string'));
  if (x.base) {
    const b = rec(x.base);
    need(isDate(b.before) && Object.values(rec(b.totals)).every((t: any) => count(t.attended) && count(t.held) && t.attended <= t.held));
    out.base = { before: b.before, totals: b.totals };
  }
  out.settings = { ...defaultSettings, ...rec(x.settings) };
  const g = out.settings;
  need(inTarget(g.target) && isTime(g.dailyAt) && ['auto', 'light', 'dark'].includes(g.look));
  return out;
}
export function fromBackup(text: string): State {
  const x = rec(JSON.parse(text));
  need(x.app === 'attendance-tracker');
  return readState(x.state);
}
