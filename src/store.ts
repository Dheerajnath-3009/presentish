import { useEffect, useMemo, useState } from 'preact/hooks';
import { derive, type Derived } from './core/derive';
import { nowOf, type Now } from './core/date';
import { readState } from './core/backup';
import { emptyState, type State } from './core/types';
import { load, save } from './platform';

let state: State = emptyState();
let now: Now = nowOf();
export let loadFailed = false;
export let saveFailed = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function boot() {
  try { const raw = load(); if (raw) state = readState(JSON.parse(raw)); }
  catch { loadFailed = true; save(load()!, 'unreadable-copy'); } // Keep the original: never overwrite data we could not read without a copy.
  const tick = () => { const n = nowOf(); if (n.date !== now.date || n.time !== now.time) { now = n; emit(); } };
  setInterval(tick, 10000);
  document.addEventListener('visibilitychange', tick);
}
export const getState = () => state;
export const getNow = () => now;
export function update(fn: (s: State) => State) {
  state = fn(state);
  saveFailed = !save(JSON.stringify(state));
  emit();
}
/** Current state, clock and everything worked out from them. */
export function useApp(): { s: State; now: Now; d: Derived } {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return { s: state, now, d: useMemo(() => derived(), [state, now]) };
}
let memo: [State, Now, Derived] | null = null;
export function derived(): Derived {
  if (!memo || memo[0] !== state || memo[1] !== now) memo = [state, now, derive(state, now)];
  return memo[2];
}
