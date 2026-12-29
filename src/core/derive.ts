import { addDays, dow, type Now } from './date';
import { canMissByEnd, canSkip, mustAttend, ok } from './maths';
import { compKey, KINDS, type Kind, type State, type Status, type Subject } from './types';

export interface Item {
  key: string; date: string; subject: Subject; kind: Kind; start: string; end: string;
  slotId?: string; extraId?: string; guess?: boolean; status: Status | null; holiday: boolean;
  /** Before the typed-in totals start, so it is already part of them. */
  inTotals: boolean;
}
export interface Comp {
  key: string; subject: Subject; kind: Kind; target: number;
  attended: number; held: number; cancelled: number; streak: number;
  ok: boolean; skip: number; need: number;
  items: Item[]; upcoming: Item[];
  /** Can miss this many of the classes left; negative when the target is out of reach. */
  canMiss: number;
  /** The day you are back at the target if you attend everything. */
  backOn: string | null;
}
export interface Derived { items: Item[]; byDate: Map<string, Item[]>; comps: Comp[]; attended: number; held: number; unmarked: Item[] }

export const targetOf = (s: State, sub: Subject) => sub.target ?? s.settings.target;
const isPast = (i: Item, now: Now) => i.date < now.date || (i.date === now.date && i.end <= now.time);
export const isUpcoming = (i: Item, now: Now) => i.date > now.date || (i.date === now.date && i.start > now.time);

export function derive(s: State, now: Now): Derived {
  const subs = new Map(s.subjects.map((x) => [x.id, x]));
  const items: Item[] = [];
  const before = s.base?.before ?? '';
  const mk = (key: string, date: string, subjectId: string, kind: Kind, start: string, end: string): Item => ({
    key, date, subject: subs.get(subjectId)!, kind, start, end, status: s.marks[key] ?? null,
    holiday: date in s.holidays, inTotals: date < before,
  });
  if (s.setup) {
    for (let d = s.setup.start; d <= s.setup.end; d = addDays(d, 1)) {
      const w = dow(d);
      for (const x of s.slots) {
        if (x.day !== w || !subs.has(x.subjectId) || (x.from && d < x.from) || (x.until && d > x.until) || x.ex?.includes(d)) continue;
        items.push({ ...mk(`${x.id}@${d}`, d, x.subjectId, x.kind, x.start, x.end), slotId: x.id, guess: x.guess });
      }
    }
  }
  for (const x of s.extras) if (subs.has(x.subjectId)) items.push({ ...mk(x.id, x.date, x.subjectId, x.kind, x.start, x.end), extraId: x.id });
  items.sort((a, b) => (a.date + a.start + a.subject.code).localeCompare(b.date + b.start + b.subject.code));

  const byDate = new Map<string, Item[]>();
  const byComp = new Map<string, Item[]>();
  for (const i of items) {
    (byDate.get(i.date) ?? byDate.set(i.date, []).get(i.date)!).push(i);
    const k = compKey(i.subject.id, i.kind);
    (byComp.get(k) ?? byComp.set(k, []).get(k)!).push(i);
  }
  const comps: Comp[] = [];
  for (const subject of s.subjects) for (const kind of KINDS) {
    const key = compKey(subject.id, kind);
    const mine = byComp.get(key) ?? [];
    const base = s.base?.totals[key];
    if (!mine.length && !base?.held) continue;
    const live = mine.filter((i) => !i.inTotals && !i.holiday);
    const target = targetOf(s, subject);
    const attended = (base?.attended ?? 0) + live.filter((i) => i.status === 'P').length;
    const held = (base?.held ?? 0) + live.filter((i) => i.status === 'P' || i.status === 'A').length;
    let streak = 0;
    for (const i of [...live].reverse()) { if (i.status === 'A') break; if (i.status === 'P') streak++; }
    const upcoming = live.filter((i) => !i.status && !isPast(i, now));
    const need = mustAttend(attended, held, target);
    comps.push({
      key, subject, kind, target, attended, held, streak, items: mine, upcoming, need,
      cancelled: live.filter((i) => i.status === 'C').length,
      ok: ok(attended, held, target), skip: canSkip(attended, held, target),
      canMiss: canMissByEnd(attended, held, upcoming.length, target),
      backOn: need && need <= upcoming.length ? upcoming[need - 1].date : null,
    });
  }
  return {
    items, byDate, comps,
    attended: comps.reduce((n, c) => n + c.attended, 0), held: comps.reduce((n, c) => n + c.held, 0),
    unmarked: items.filter((i) => !i.status && !i.holiday && !i.inTotals && isPast(i, now)),
  };
}

export interface PlanRow { comp: Comp; skipped: number; attended: number; held: number; ok: boolean }
/** What each class type looks like after skipping `days` and attending everything else up to the last of them. */
export function planSkip(d: Derived, now: Now, days: string[]) {
  const last = [...days].sort().at(-1) ?? '';
  let attended = d.attended, held = d.held, missed = 0;
  const rows: PlanRow[] = [];
  for (const comp of d.comps) {
    let a = comp.attended, h = comp.held, skipped = 0;
    for (const i of comp.upcoming) {
      if (i.date > last || i.date < now.date) continue;
      h++;
      if (days.includes(i.date)) skipped++; else a++;
    }
    attended += a - comp.attended; held += h - comp.held; missed += skipped;
    if (skipped) rows.push({ comp, skipped, attended: a, held: h, ok: ok(a, h, comp.target) });
  }
  rows.sort((x, y) => x.attended / x.held - y.attended / y.held);
  return { rows, missed, attended, held };
}
