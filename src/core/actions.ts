// Every change to the data. Each takes the state and returns a new one.
import { addDays, daysBetween } from './date';
import data from '../data/timetables.json';
import type { Extra, Kind, Slot, State, Status, Subject, Total } from './types';

export interface Template { id: string; program: string; semester: number; batch: string; subjects: string[][]; slots: (string | number)[][] }
export const timetables = data as { label: string; test: boolean; start: string; end: string; templates: Template[] };

let n = 0;
export const newId = (p: string) => `${p}${Date.now().toString(36)}${(n++).toString(36)}`;

const slotText = (x: (string | number)[]) => x.join();
export function startSemester(s: State, t: Template): State {
  const others = timetables.templates.filter((x) => x.semester === t.semester && x.program === t.program && x !== t).map((x) => new Set(x.slots.map(slotText)));
  const id = (code: string) => `s-${code}`;
  return {
    ...s, marks: {}, holidays: {}, base: null, extras: [],
    setup: { program: t.program, semester: t.semester, batch: t.batch, start: timetables.start, end: timetables.end },
    subjects: t.subjects.map(([code, name]) => ({ id: id(code), code, name })),
    slots: t.slots.map((x, i) => ({ id: `w${i}`, subjectId: id(String(x[0])), kind: x[1] as Kind, day: x[2] as number, start: String(x[3]), end: String(x[4]), ...(others.every((o) => o.has(slotText(x))) ? {} : { guess: true }) })),
  };
}
/** Classes still coming whose time depends on the batch and has not been confirmed. */
export const guesses = (s: State, today: string) => s.slots.filter((x) => x.guess && (!x.until || x.until >= today));
export const confirmTimes = (s: State): State => ({ ...s, slots: s.slots.map(({ guess: _, ...x }) => x) });
export function mark(s: State, key: string, status: Status | null): State {
  const marks = { ...s.marks };
  if (status) marks[key] = status; else delete marks[key];
  return { ...s, marks };
}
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

const cleanMarks = (s: State, keep: (key: string) => boolean) => Object.fromEntries(Object.entries(s.marks).filter(([k]) => keep(k)));

export function editExtra(s: State, id: string, c: (ClassInput & { date: string }) | null): State {
  if (c) return { ...s, extras: s.extras.map((x) => (x.id === id ? { id, ...c } : x)) };
  return { ...s, extras: s.extras.filter((x) => x.id !== id), marks: cleanMarks(s, (k) => k !== id) };
}
/** Change or remove one date of a weekly class. A changed one becomes a one-off, keeping its mark. */
export function editOnce(s: State, slotId: string, date: string, c: (ClassInput & { date: string }) | null): State {
  const key = `${slotId}@${date}`;
  const next = { ...s, slots: s.slots.map((x) => (x.id === slotId ? { ...x, ex: [...(x.ex ?? []), date] } : x)), marks: cleanMarks(s, (k) => k !== key) };
  if (!c) return next;
  const id = newId('x');
  if (s.marks[key]) next.marks[id] = s.marks[key];
  return { ...next, extras: [...s.extras, { id, ...c }] };
}
/** Change or remove a weekly class from `date` on. Classes before that stay as they were. */
export function editFrom(s: State, slotId: string, date: string, c: (ClassInput & { day: number }) | null): State {
  const old = s.slots.find((x) => x.id === slotId);
  if (!old) return s;
  const later = (k: string) => k.startsWith(`${slotId}@`) && k.slice(slotId.length + 1) >= date;
  const started = (old.from ?? s.setup?.start ?? date) < date;
  const slots = s.slots.flatMap((x) => (x.id !== slotId ? [x] : started ? [{ ...x, until: addDays(date, -1) }] : []));
  const marks = cleanMarks(s, (k) => !later(k));
  if (!c) return { ...s, slots, marks };
  const id = newId('w');
  const shift = c.day - old.day;
  // Same weekday: marks made from this date on move over with the class.
  if (!shift) for (const [k, v] of Object.entries(s.marks)) if (later(k)) marks[`${id}@${k.slice(slotId.length + 1)}`] = v;
  const ex = shift ? undefined : old.ex?.filter((d) => daysBetween(date, d) >= 0);
  return { ...s, marks, slots: [...slots, { id, ...c, from: date, ...(old.until ? { until: old.until } : {}), ...(ex?.length ? { ex } : {}) }] };
}
export function saveSubject(s: State, sub: Subject): State {
  return { ...s, subjects: s.subjects.some((x) => x.id === sub.id) ? s.subjects.map((x) => (x.id === sub.id ? sub : x)) : [...s.subjects, sub] };
}
export function deleteSubject(s: State, id: string): State {
  const gone = new Set([...s.slots, ...s.extras].filter((x) => x.subjectId === id).map((x) => x.id));
  const totals = Object.fromEntries(Object.entries(s.base?.totals ?? {}).filter(([k]) => !k.startsWith(`${id}|`)));
  return {
    ...s, subjects: s.subjects.filter((x) => x.id !== id), slots: s.slots.filter((x) => !gone.has(x.id)), extras: s.extras.filter((x) => !gone.has(x.id)),
    marks: cleanMarks(s, (k) => !gone.has(k.split('@')[0])), base: s.base && { ...s.base, totals },
  };
}
