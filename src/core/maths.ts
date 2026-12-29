/** Whole-number maths only, so 24 of 32 is exactly 75% and never 74.999%. */
export const ok = (a: number, h: number, t: number) => a * 100 >= t * h;
export const pct = (a: number, h: number) => (h ? (100 * a) / h : null);
/** Rounded for display, but never shown as reaching the target when it has not. */
export function pctText(a: number, h: number, t = 0) {
  if (!h) return 'None yet';
  const r = Math.round((100 * a) / h);
  return `${r >= t && !ok(a, h, t) ? r - 1 : r}%`;
}
/** Classes you can miss in a row and still be at the target. */
export const canSkip = (a: number, h: number, t: number) => Math.max(0, Math.floor((a * 100) / t) - h);
/** Classes you must attend in a row to be back at the target. */
export const mustAttend = (a: number, h: number, t: number) => (ok(a, h, t) ? 0 : Math.ceil((t * h - 100 * a) / (100 - t)));
/** With `left` classes to go: how many can be missed by the end. Negative means the target is out of reach. */
export const canMissByEnd = (a: number, h: number, left: number, t: number) => a + left - Math.ceil((t * (h + left)) / 100);
