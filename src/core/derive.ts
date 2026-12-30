import { addDays, dow, type Now } from './date';
import { canMissByEnd, canSkip, mustAttend, ok } from './maths';
import { compKey, KINDS, type Kind, type State, type Status, type Subject } from './types';

export interface Item {
  key: string; date: string; subject: Subject; kind: Kind; start: string; end: string;
  slotId?: string; extraId?: string; guess?: boolean; holiday: boolean;
  /** What happened. Always empty on days still to come. */
  status: Status | null;
  /** What you mean to do, or meant to and have not confirmed. */
  plan: Status | null;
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
/** Where a class type stands just before (0) and after (1) a class, following your plans and attending whatever has no plan. */
export interface Ahead { a0: number; h0: number; a1: number; h1: number }
export interface Derived { ahead: Map<string, Ahead>; items: Item[]; byDate: Map<string, Item[]>; comps: Comp[]; attended: number; held: number; unmarked: Item[] }

export const targetOf = (s: State, sub: Subject) => sub.target ?? s.settings.target;
const isPast = (i: Item, now: Now) => i.date < now.date || (i.date === now.date && i.end <= now.time);
export const isUpcoming = (i: Item, now: Now) => i.date > now.date || (i.date === now.date && i.start > now.time);

export function derive(s: State, now: Now): Derived {
  const subs = new Map(s.subjects.map((x) => [x.id, x]));
  const items: Item[] = [];
  const before = s.base?.before ?? '';
  const mk = (key: string, date: string, subjectId: string, kind: Kind, start: string, end: string): Item => ({
    key, date, subject: subs.get(subjectId)!, kind, start, end, ...(date > now.date ? { status: null, plan: s.plans[key] ?? s.marks[key] ?? null } : { status: s.marks[key] ?? null, plan: s.marks[key] ? null : s.plans[key] ?? null }),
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
  const comps: Comp[] = [], ahead: Derived['ahead'] = new Map();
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
    const upcoming = live.filter((i) => !i.status && i.plan !== 'C' && !isPast(i, now));
    let a = attended, h = held;
    for (const i of live) {
      // Over but not marked: only a plan says how it went.
      if (i.status || (!i.plan && isPast(i, now))) continue;
      const a1 = a + (!i.plan || i.plan === 'P' ? 1 : 0), h1 = h + (i.plan === 'C' ? 0 : 1);
      ahead.set(i.key, { a0: a, h0: h, a1, h1 });
      a = a1; h = h1;
    }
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
    items, byDate, comps, ahead,
    attended: comps.reduce((n, c) => n + c.attended, 0), held: comps.reduce((n, c) => n + c.held, 0),
    unmarked: items.filter((i) => !i.status && !i.holiday && !i.inTotals && isPast(i, now)),
  };
}

export interface PlanRow { comp: Comp; attended: number; held: number; ok: boolean }
/** Where your plans leave you at the end of a day still to come: `rows` are the class types you plan to miss that day. */
export function planOf(d: Derived, date: string) {
  let attended = 0, held = 0;
  const rows: PlanRow[] = [];
  for (const comp of d.comps) {
    let a = comp.attended, h = comp.held, miss = false;
    for (const i of comp.items) {
      const x = i.date <= date && d.ahead.get(i.key);
      if (!x) continue;
      a = x.a1; h = x.h1;
      if (i.date === date && i.plan === 'A') miss = true;
    }
    attended += a; held += h;
    if (miss) rows.push({ comp, attended: a, held: h, ok: ok(a, h, comp.target) });
  }
  return { rows, attended, held };
}
