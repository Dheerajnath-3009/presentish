import { useEffect, useState } from 'preact/hooks';
export type Tab = 'today' | 'subjects' | 'plan' | 'calendar';
export type Route =
  | { name: 'settings' } | { name: 'totals'; first?: boolean } | { name: 'setup' } | { name: 'timetable' } | { name: 'share' }
  | { name: 'subject'; id: string } | { name: 'editSubject'; id?: string }
  | { name: 'class'; date?: string; slotId?: string; extraId?: string; subjectId?: string; weekly?: boolean }
  | { name: 'done'; date: string } | { name: 'holiday'; date: string };
let tab: Tab = 'today', stack: Route[] = [], day: string | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export const getDepth = () => stack.length;
export const go = (r: Route) => { stack = [...stack, r]; emit(); };
export const back = () => { stack = stack.slice(0, -1); emit(); };
export const backTo = (n: number) => { stack = stack.slice(0, n); emit(); };
export const setTab = (t: Tab) => { if (t === 'today' && tab === 'today') day = null; tab = t; stack = []; emit(); };
/** The day shown on Today; null means the current day. */
export const showDay = (d: string | null) => { day = d; tab = 'today'; stack = []; emit(); };
export function useNav() {
  const [, f] = useState(0);
  useEffect(() => { const g = () => f((n) => n + 1); subs.add(g); return () => { subs.delete(g); }; }, []);
  return { tab, stack, day };
}
