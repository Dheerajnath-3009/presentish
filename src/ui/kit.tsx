import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Mood } from '../core/copy';
import { pctText } from '../core/maths';
import type { State } from '../core/types';
import { getState, useApp } from '../store';
import { getDepth, useNav } from './nav';

const PATHS = {
  today: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4M9 15l2 2 4-4"/>',
  subjects: '<path d="M4 7h10M4 12h16M4 17h7"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', chev: '<path d="M9 5l7 7-7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', minus: '<path d="M6 12h12"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>', more: '<path d="M6 9.5l6 6 6-6"/>', addhome: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>',
  share: '<path d="M12 15V4M8 7.5L12 3.5l4 4M6 12H5v8h14v-8h-1"/>', pen: '<path d="M5 19l1-4L16 5l3 3L9 18z"/>', bin: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  fire: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-6 2-10z" fill="currentColor" stroke="none"/>',
};
export type IconName = keyof typeof PATHS;
export const Icon = ({ n, s = 24, w = 2 }: { n: IconName; s?: number; w?: number }) => (
  <svg aria-hidden="true" class="icon" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={w} stroke-linecap="round" stroke-linejoin="round" dangerouslySetInnerHTML={{ __html: PATHS[n] }} />
);
const INK = '#14162b';
export const FACES: Record<Mood, string> = {
  chill: `<g class="shades"><path d="M26 47h48" stroke="${INK}" stroke-width="5"/><path d="M27 46h20v7a10 10 0 0 1-20 0zM53 46h20v7a10 10 0 0 1-20 0z" fill="${INK}"/></g><path d="M38 72q13 10 25-3" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`,
  worry: `<circle cx="37" cy="50" r="5.5" fill="${INK}"/><circle cx="63" cy="50" r="5.5" fill="${INK}"/><path d="M28 38l12-5M72 38l-12-5" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/><path d="M39 74q11-10 22 0" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path class="sweat" d="M82 26q9 12 0 16q-9-4 0-16z" fill="#8fd3ff"/>`,
  happy: `<g class="eyes"><circle cx="37" cy="48" r="5.5" fill="${INK}"/><circle cx="63" cy="48" r="5.5" fill="${INK}"/></g><path d="M35 62q15 17 30 0z" fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`,
};
export const HEAD = 'M50 6C78 6 94 24 94 52S78 95 50 95 6 80 6 52 22 6 50 6z';
/** The percentage of a class type, as a ring that fills up. */
export const Ring = ({ a, h, target, note }: { a: number; h: number; target: number; note?: string }) => {
  const bad = h > 0 && a * 100 < target * h, len = 2 * Math.PI * 23;
  return <span class={`ring ${bad ? 'bad' : ''}`}><svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="23" /><circle class="fill" cx="28" cy="28" r="23" stroke-dasharray={`${h ? (len * a) / h : 0} ${len}`} transform="rotate(-90 28 28)" /></svg><b>{h ? pctText(a, h, target) : '–'}</b>{note && <small>{note}</small>}</span>;
};
/** The little face. Tap it and it jumps. */
export function Face({ mood, size, white }: { mood: Mood; size: number; white?: boolean }) {
  const [n, poke] = useState(0);
  return <svg key={`${mood}${n}`} aria-hidden="true" class={`face ${mood}`} width={size} height={size} viewBox="0 0 100 100" onClick={() => poke(n + 1)}
    dangerouslySetInnerHTML={{ __html: `<path d="${HEAD}" fill="${white ? '#fff' : '#ffcb3d'}"/>${FACES[mood]}` }} />;
}
type Btn = JSX.IntrinsicElements['button'];
export const IconButton = ({ n, label, soft, ...p }: { n: IconName; label: string; soft?: boolean } & Btn) => <button type="button" aria-label={label} class={`iconbtn ${soft ? 'soft' : ''}`} {...p}><Icon n={n} /></button>;
export const Big = ({ kind = 'main', children, ...p }: { kind?: 'main' | 'soft' | 'white' | 'yellow'; children: ComponentChildren } & Btn) => <button type="button" class={`big ${kind}`} {...p}>{children}</button>;
export const Bar = ({ a, h, target, bad, thick }: { a: number; h: number; target: number; bad: boolean; thick?: number }) => (
  <div class="bar" style={{ height: `${thick ?? 10}px` }} aria-hidden="true"><div class={bad ? 'bad' : ''} style={{ width: `${h ? (100 * a) / h : 0}%` }} /><i style={{ left: `${target}%` }} /></div>
);
export const Streak = ({ n }: { n: number }) => (n ? <span class="streak" aria-label={`${n} in a row`}><Icon n="fire" s={15} />{n}</span> : null);
export const Pills = <T extends string | number>({ options, value, onPick, cols, label }: { options: { v: T; t: string }[]; value: T | null; onPick: (v: T) => void; cols: number; label: string }) => (
  <div class="pills" role="group" aria-label={label} style={{ gridTemplateColumns: `repeat(${cols},minmax(0,1fr))` }}>
    {options.map((o) => <button key={o.v} type="button" aria-pressed={o.v === value} class={o.v === value ? 'on' : ''} onClick={() => onPick(o.v)}>{o.t}</button>)}
  </div>
);
export const Field = ({ label, children }: { label: string; children: ComponentChildren }) => <label class="field"><span>{label}</span>{children}</label>;
export const Group = ({ label, children }: { label: string; children: ComponentChildren }) => <div class="field"><span>{label}</span>{children}</div>;
export const Switch = ({ on, onChange, title, sub }: { on: boolean; onChange: (v: boolean) => void; title: string; sub?: string }) => (
  <button type="button" role="switch" aria-checked={on} class="switchrow" onClick={() => onChange(!on)}><span><b>{title}</b>{sub && <small>{sub}</small>}</span><span class={`switch ${on ? 'on' : ''}`}><i /></span></button>
);
export function Confetti() {
  const bits = Array.from({ length: 26 }, (_, i) => ({ left: (i * 37 + 11) % 100, delay: ((i * 53) % 17) / 14, c: ['#ffcb3d', '#ff6a2b', '#ffffff'][i % 3], w: i % 2 ? 22 : 13, r: (i * 71) % 180 }));
  return <div class="confetti" aria-hidden="true">{bits.map((b, i) => <i key={i} style={{ left: `${b.left}%`, background: b.c, width: `${b.w}px`, animationDelay: `${b.delay}s`, '--r': `${b.r}deg` } as Record<string, string>} />)}</div>;
}
/** A message at the bottom of the screen, with an optional undo. */
interface Toast { text: string; undo?: () => void; s: State; depth: number }
let show: ((t: Toast) => void) | null = null;
export const toast = (text: string, undo?: () => void) => show?.({ text, undo, s: getState(), depth: getDepth() });
export function Toasts() {
  const [t, set] = useState<Toast | null>(null);
  const { s } = useApp(), depth = useNav().stack.length;
  useEffect(() => { show = set; return () => { show = null; }; }, []);
  useEffect(() => { if (!t) return; const id = setTimeout(() => set(null), 5000); return () => clearTimeout(id); }, [t]);
  // Undo puts the earlier state back, so it goes away as soon as anything else changes.
  useEffect(() => { if (t && (t.s !== s || depth > t.depth)) set(null); }, [t, s, depth]);
  return <div class="toasts" role="status">{t && <div class="toast" key={t.text}><span>{t.text}</span>{t.undo && <button type="button" onClick={() => { t.undo!(); set(null); }}>Undo</button>}</div>}</div>;
}
