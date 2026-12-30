// Every change to the data. Each takes the state and returns a new one.
import { addDays, daysBetween } from './date';
import data from '../data/timetables.json';
import type { Extra, Kind, Slot, State, Status, Subject, Total } from './types';

export interface Template { program: string; semester: number; subjects: string[][]; slots: (string | number)[][] }
export const timetables = data as { id: string; test: boolean; start: string; end: string; endGuess: boolean; templates: Template[] };
/** Set up with the made-up test classes the app had before the real timetable came out. */
export const onTestClasses = (s: State) => !!s.setup && !s.setup.tt;

let n = 0;
export const newId = (p: string) => `${p}${Date.now().toString(36)}${(n++).toString(36)}`;

export function startSemester(s: State, t: Template): State {
  const id = (code: string) => `s-${code}`;
  return {
    ...s, marks: {}, plans: {}, holidays: {}, base: null, extras: [],
    setup: { program: t.program, semester: t.semester, batch: 'ALL', tt: timetables.id, start: timetables.start, end: timetables.end },
    subjects: t.subjects.map(([code, name]) => ({ id: id(code), code, name })),
    slots: t.slots.map((x, i) => ({ id: `w${i}`, subjectId: id(String(x[0])), kind: x[1] as Kind, day: x[2] as number, start: String(x[3]), end: String(x[4]), ...(x[5] ? { guess: true } : {}) })),
  };
}
/** Classes still coming whose time depends on the batch and has not been confirmed. */
export const guesses = (s: State, today: string) => s.slots.filter((x) => x.guess && (!x.until || x.until >= today));
export const confirmTimes = (s: State): State => ({ ...s, slots: s.slots.map(({ guess: _, ...x }) => x) });
const without = <T,>(m: Record<string, T>, keys: string[]) => Object.fromEntries(Object.entries(m).filter(([k]) => !keys.includes(k)));
/** What happened. It settles any plan for that class. */
export function mark(s: State, key: string, status: Status | null): State {
  return { ...s, marks: status ? { ...s.marks, [key]: status } : without(s.marks, [key]), plans: without(s.plans, [key]) };
}
/** What you mean to do on a day still to come. */
export function plan(s: State, keys: string[], status: Status | null): State {
  const plans = without(s.plans, keys);
  if (status) for (const k of keys) plans[k] = status;
  return { ...s, marks: without(s.marks, keys), plans };
}
/** It went as planned: the plans for these classes become marks. */
export const confirmPlans = (s: State, keys: string[]): State => keys.reduce((x, k) => (x.plans[k] ? mark(x, k, x.plans[k]) : x), s);
export function setHoliday(s: State, date: string, name: string | null): State {
  const holidays = { ...s.holidays };
  if (name === null) delete holidays[date]; else holidays[date] = name;
  return { ...s, holidays };
}
export const setTotals = (s: State, before: string, totals: Record<string, Total> | null): State =>
  ({ ...s, base: totals && Object.values(totals).some((t) => t.held) ? { before, totals } : null });

export type ClassInput = { subjectId: string; kind: Kind; start: string; end: string };
export const addExtra = (s: State, c: ClassInput & { date: string }): State => ({ ...s, extras: [...s.extras, { id: newId('x'), ...c } as Extra] });
export const addWeekly = (s: State, c: ClassInput & { day: number; from?: string }): State => ({ ...s, slots: [...s.slots, { id: newId('w'), ...c } as Slot] });

const pickKeys = (m: Record<string, Status>, keep: (key: string) => boolean) => Object.fromEntries(Object.entries(m).filter(([k]) => keep(k)));
const cleanMarks = (s: State, keep: (key: string) => boolean) => ({ marks: pickKeys(s.marks, keep), plans: pickKeys(s.plans, keep) });

export function editExtra(s: State, id: string, c: (ClassInput & { date: string }) | null): State {
  if (c) return { ...s, extras: s.extras.map((x) => (x.id === id ? { id, ...c } : x)) };
  return { ...s, extras: s.extras.filter((x) => x.id !== id), ...cleanMarks(s, (k) => k !== id) };
}
/** Change or remove one date of a weekly class. A changed one becomes a one-off, keeping its mark. */
export function editOnce(s: State, slotId: string, date: string, c: (ClassInput & { date: string }) | null): State {
  const key = `${slotId}@${date}`;
  const next = { ...s, slots: s.slots.map((x) => (x.id === slotId ? { ...x, ex: [...(x.ex ?? []), date] } : x)), ...cleanMarks(s, (k) => k !== key) };
  if (!c) return next;
  const id = newId('x');
  if (s.marks[key]) next.marks[id] = s.marks[key];
  if (s.plans[key]) next.plans[id] = s.plans[key];
  return { ...next, extras: [...s.extras, { id, ...c }] };
}
/** Change or remove a weekly class from `date` on. Classes before that stay as they were. */
export function editFrom(s: State, slotId: string, date: string, c: (ClassInput & { day: number }) | null): State {
  const old = s.slots.find((x) => x.id === slotId);
  if (!old) return s;
  const later = (k: string) => k.startsWith(`${slotId}@`) && k.slice(slotId.length + 1) >= date;
  const started = (old.from ?? s.setup?.start ?? date) < date;
  const slots = s.slots.flatMap((x) => (x.id !== slotId ? [x] : started ? [{ ...x, until: addDays(date, -1) }] : []));
  const kept = cleanMarks(s, (k) => !later(k));
  if (!c) return { ...s, slots, ...kept };
  const id = newId('w');
  const shift = c.day - old.day;
  // Same weekday: marks made from this date on move over with the class.
  if (!shift) for (const m of ['marks', 'plans'] as const) for (const [k, v] of Object.entries(s[m])) if (later(k)) kept[m][`${id}@${k.slice(slotId.length + 1)}`] = v;
  const ex = shift ? undefined : old.ex?.filter((d) => daysBetween(date, d) >= 0);
  return { ...s, ...kept, slots: [...slots, { id, ...c, from: date, ...(old.until ? { until: old.until } : {}), ...(ex?.length ? { ex } : {}) }] };
}
export function saveSubject(s: State, sub: Subject): State {
  return { ...s, subjects: s.subjects.some((x) => x.id === sub.id) ? s.subjects.map((x) => (x.id === sub.id ? sub : x)) : [...s.subjects, sub] };
}
export function deleteSubject(s: State, id: string): State {
  const gone = new Set([...s.slots, ...s.extras].filter((x) => x.subjectId === id).map((x) => x.id));
  const totals = Object.fromEntries(Object.entries(s.base?.totals ?? {}).filter(([k]) => !k.startsWith(`${id}|`)));
  return {
    ...s, subjects: s.subjects.filter((x) => x.id !== id), slots: s.slots.filter((x) => !gone.has(x.id)), extras: s.extras.filter((x) => !gone.has(x.id)),
    ...cleanMarks(s, (k) => !gone.has(k.split('@')[0])), base: s.base && { ...s.base, totals },
  };
}
