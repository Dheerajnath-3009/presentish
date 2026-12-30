// The words that change with the "Jokes and slang" switch, and the logic that picks them.
import { clock, clockShort, DAYS, dow, longDate, minusMinutes, toLocalDate, type Now } from './date';
import { planOf, type Comp, type Derived, type Item, type PlanRow } from './derive';
import { ok, pctText } from './maths';
import { compKey, KIND, kindMany, type State } from './types';

export type Mood = 'chill' | 'worry' | 'happy';
export interface Hero { title: string; sub: string; mood: Mood }
const plural = (k: number, one: string, many = one + 's') => `${k} ${k === 1 ? one : many}`;
export const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
export const label = (c: { subject: { code: string }; kind: Comp['kind'] }) => `${c.subject.code} ${kindMany(c.kind)}`;
export const compOf = (d: Derived, i: Item) => d.comps.find((c) => c.key === compKey(i.subject.id, i.kind))!;
const text = (a: number, h: number, c: Comp) => pctText(a, h, c.target);

/** The short verdict beside a class type. */
export function verdict(c: Comp): { text: string; tone: 'good' | 'bad' | 'mute' } {
  if (!c.held) return { text: 'Not started', tone: 'mute' };
  if (!c.ok) return c.upcoming.length < c.need ? { text: 'Out of reach', tone: 'bad' } : { text: `Attend next ${c.need}`, tone: 'bad' };
  return c.skip ? { text: `Can skip ${c.skip}`, tone: 'good' } : { text: 'No skips left', tone: 'bad' };
}

export function todayHero(s: State, d: Derived, now: Now, date: string): Hero {
  const j = s.settings.jokes, items = d.byDate.get(date) ?? [], u = s.setup!;
  const day = date === now.date ? 'today' : `on ${DAYS[dow(date)]}`;
  if (date in s.holidays) return { title: j ? 'Go touch grass' : 'Holiday', sub: `${s.holidays[date] ? s.holidays[date] + '. ' : ''}${items.length ? `${plural(items.length, 'class', 'classes')} off, nothing counted.` : 'Nothing counted.'}`, mood: 'chill' };
  if (!items.length) {
    if (date < u.start) return { title: j ? 'Still on vacation' : 'Not started yet', sub: `Classes start on ${longDate(u.start)}.`, mood: 'chill' };
    if (date > u.end) return { title: j ? 'You survived' : 'Semester over', sub: `The semester ended on ${longDate(u.end)}.`, mood: 'happy' };
    return { title: j ? 'No classes. Go outside.' : 'No classes', sub: `Nothing to attend ${day}.`, mood: 'chill' };
  }
  const open = items.filter((i) => !i.status && !i.inTotals);
  if (date > now.date) {
    const live = items.filter((i) => i.plan !== 'C').length;
    if (!live) return { title: j ? 'Everything’s cancelled' : 'All classes cancelled', sub: `Nothing left ${day}.`, mood: 'chill' };
    const { rows } = planOf(d, date);
    if (rows.length) return planVerdict(s, rows);
    return { title: `${plural(live, 'class', 'classes')} on ${DAYS[dow(date)]}`, sub: j ? 'Thinking of skipping? Mark it and see the damage.' : 'Mark a class to see where it would take you.', mood: 'happy' };
  }
  const next = date === now.date ? open.find((i) => i.end > now.time) : undefined;
  if (next) return nextHero(compOf(d, next), next, j);
  if (open.length) return { title: j ? 'Did you go or nah?' : 'Mark your classes', sub: `${plural(open.length, 'class', 'classes')} still ${open.length === 1 ? 'needs' : 'need'} marking.`, mood: 'worry' };
  if (items.every((i) => i.inTotals)) return { title: 'Already counted', sub: 'This day is part of the totals you typed in.', mood: 'happy' };
  const p = items.filter((i) => i.status === 'P').length, a = items.filter((i) => i.status === 'A').length;
  if (!p && !a) return { title: j ? 'Everything’s cancelled' : 'All classes cancelled', sub: j ? 'The universe said rest.' : 'Nothing counted.', mood: 'chill' };
  if (!a) return { title: j ? 'Ate. Left no crumbs.' : 'All marked', sub: `Present in ${p === 1 ? 'your only class' : `all ${p} classes`} ${day}.`, mood: 'happy' };
  if (!p) return { title: j ? 'Ghosted the whole day' : 'All marked', sub: `Absent from ${plural(a, 'class', 'classes')} ${day}.`, mood: 'worry' };
  return { title: j ? 'Showed up. Mostly.' : 'All marked', sub: `Present in ${p} of ${p + a} ${day}.`, mood: 'happy' };
}
function nextHero(c: Comp, i: Item, j: boolean): Hero {
  const what = `${i.subject.code}${i.kind === 'L' ? '' : ' ' + KIND[i.kind].toLowerCase()} at ${clockShort(i.start)}`;
  const miss = (k: number) => text(c.attended, c.held + k, c);
  if (!c.held) return { title: j ? `Pull up to ${what}` : `Next: ${what}`, sub: `Your first ${KIND[i.kind].toLowerCase()} here, so there’s nothing to skip with yet.`, mood: 'happy' };
  if (!c.ok) {
    if (c.upcoming.length < c.need) return { title: j ? `${i.subject.code} is cooked` : `Attend ${what}`, sub: `${c.target}% is out of reach. Attend all ${c.upcoming.length} left to finish at ${text(c.attended + c.upcoming.length, c.held + c.upcoming.length, c)}.`, mood: 'worry' };
    return { title: j ? `Lock in for ${what}` : `Attend ${what}`, sub: `You’re at ${text(c.attended, c.held, c)}. Attend the next ${c.need === 1 ? 'one' : c.need} to get back to ${c.target}%.`, mood: 'worry' };
  }
  if (!c.skip) return { title: j ? `Don’t you dare skip ${what}` : `Don’t skip ${what}`, sub: j ? `No skips left. Miss it and it’s giving ${miss(1)}.` : `No skips left. Missing it takes you to ${miss(1)}.`, mood: 'worry' };
  return {
    title: j ? `Skip ${what}, no cap` : `You can skip ${what}`, mood: 'chill',
    sub: c.skip === 1 ? (j ? `You get one. Then it’s giving ${miss(2)}.` : `Just once. A second takes you to ${miss(2)}.`) : `${c.skip} skips in the bank. This one takes you to ${miss(1)}.`,
  };
}

export function overallLine(s: State, d: Derived): { title: string; sub: string } {
  const j = s.settings.jokes, low = d.comps.filter((c) => c.held && !c.ok);
  if (!d.held) return { title: j ? 'Clean slate.' : 'Nothing marked yet', sub: 'Mark a class to get going.' };
  if (!low.length) return { title: j ? 'Ate. All of them.' : 'All on track', sub: `${d.attended} of ${d.held} classes.` };
  const who = low.length <= 2 ? list(low.map(label)) : `${low.length} class types`;
  if (!j) return { title: `${low.length} below target`, sub: who };
  return low.length === 1 ? { title: 'Lowkey ate.', sub: `${who} did not.` } : { title: 'It’s giving chaos.', sub: `${who} need you.` };
}

/** The headline on a subject's page. */
export function subjectHero(s: State, comps: Comp[]): Hero & { bold: string; bad: boolean } {
  const j = s.settings.jokes, live = comps.filter((c) => c.held), low = live.filter((c) => !c.ok);
  if (!live.length) return { title: j ? 'Fresh start' : 'Not started', bold: '', sub: 'Nothing marked yet.', mood: 'happy', bad: false };
  if (low.length) {
    const lost = low.find((c) => c.upcoming.length < c.need);
    if (lost) return { title: j ? 'It’s cooked' : 'Out of reach', bold: `${KIND[lost.kind]}s can’t reach ${lost.target}% any more.`, sub: lost.upcoming.length ? `Attend all ${lost.upcoming.length} left to finish at ${text(lost.attended + lost.upcoming.length, lost.held + lost.upcoming.length, lost)}.` : 'None are left this semester.', mood: 'worry', bad: true };
    const c = low.reduce((a, b) => (b.need > a.need ? b : a));
    return { title: j ? 'Time to lock in' : 'Below target', bold: `Attend the next ${c.need === 1 ? kindMany(c.kind, 1) : `${c.need} ${kindMany(c.kind)}`}`, sub: `and you’re back at ${c.target}% by ${longDate(c.backOn!)}.`, mood: 'worry', bad: true };
  }
  const skips = live.filter((c) => c.skip);
  if (!skips.length) return { title: j ? 'Living on the edge' : 'No skips left', bold: 'No skips left.', sub: j ? 'One miss and it’s a whole situation.' : 'One miss takes you below target.', mood: 'worry', bad: false };
  return { title: j ? 'Main character attendance' : 'On track', bold: `You can skip ${list(skips.map((c) => `${c.skip} ${kindMany(c.kind, c.skip)}`))}.`, sub: j ? 'Don’t let it go to your head.' : '', mood: 'chill', bad: false };
}

/** What you would get for missing the classes you plan to miss on a day. */
export function planVerdict(s: State, rows: PlanRow[]): Hero {
  const j = s.settings.jokes;
  const fell = rows.filter((r) => !r.ok && (r.comp.ok || !r.comp.held)), low = rows.filter((r) => !r.ok && !r.comp.ok && r.comp.held);
  const name = (r: PlanRow) => label(r.comp);
  if (fell.length) return { title: j ? 'Be so for real' : 'Not a good idea', sub: `${fell.length > 3 ? `${fell.length} class types` : list(fell.map(name))} would drop below target${low.length ? ' too' : ''}.`, mood: 'worry' };
  if (low.length) return { title: j ? 'Bold of you' : 'Already below target', sub: `${low.length > 3 ? `${low.length} class types` : list(low.map(name))} would sink further.`, mood: 'worry' };
  return { title: j ? 'Valid. Go live a little.' : 'You can afford it', sub: 'Everything you’d miss stays at or above target.', mood: 'chill' };
}
/** The line under the name of a class on a day still to come. */
export function aheadLine(d: Derived, i: Item): { text: string; bad: boolean } {
  const c = compOf(d, i), x = d.ahead.get(i.key)!;
  const nowText = c.held ? `${text(c.attended, c.held, c)} now, ` : '';
  if (i.plan === 'C') return { text: 'Cancelled, so nothing changes', bad: false };
  if (i.plan) return { text: nowText ? `${nowText}${text(x.a1, x.h1, c)} after this` : `${text(x.a1, x.h1, c)} after this`, bad: !ok(x.a1, x.h1, c.target) };
  return { text: `Skip it and you’re at ${text(x.a0, x.h0 + 1, c)}`, bad: !ok(x.a0, x.h0 + 1, c.target) };
}

export function shareText(s: State, d: Derived): string {
  const lines = d.comps.filter((c) => c.held).map((c) => `${c.subject.code} ${KIND[c.kind]}: ${text(c.attended, c.held, c)} (${c.attended}/${c.held}), ${verdict(c).text.toLowerCase()}`);
  return [`${s.settings.jokes ? 'My attendance, exposed' : 'My attendance'}: ${pctText(d.attended, d.held)} overall (${d.attended}/${d.held})`, '', ...lines].join('\n');
}

export interface Reminder { at: Date; title: string; body: string }
/** iOS keeps at most 64 pending reminders per app, so this looks a few weeks ahead and is redone on every change. */
export function reminders(s: State, d: Derived, now: Now): Reminder[] {
  const { jokes: j, daily, dailyAt, warn } = s.settings, out: Reminder[] = [];
  const future = (date: string, time: string) => date > now.date || (date === now.date && time > now.time);
  if (daily) {
    let left = 24;
    for (const [date, items] of [...d.byDate].sort(([a], [b]) => a.localeCompare(b))) {
      const open = items.filter((i) => !i.status && !i.holiday && !i.inTotals);
      if (!left || !future(date, dailyAt) || !open.length) continue;
      left--;
      out.push({ at: toLocalDate(date, dailyAt), title: j ? 'Did you go or nah?' : 'Mark today’s classes', body: open.length > 3 ? `${open.length} classes still need marking.` : `${list(open.map((i) => i.subject.code + (i.kind === 'L' ? '' : ' ' + KIND[i.kind].toLowerCase())))} still ${open.length === 1 ? 'needs' : 'need'} marking.` });
    }
  }
  if (warn) for (const c of d.comps) {
    if (!c.held || (c.ok && c.skip > 1)) continue;
    // Only the next class of each type: later ones depend on what happens in this one.
    const i = c.upcoming.find((x) => future(x.date, minusMinutes(x.start, 30)));
    if (!i) continue;
    const what = `${c.subject.code} ${KIND[c.kind].toLowerCase()}`, at = text(c.attended, c.held, c);
    out.push({
      at: toLocalDate(i.date, minusMinutes(i.start, 30)),
      title: !c.ok ? (j ? `${what} is on thin ice` : `${what} is below target`) : c.skip ? `${what}: last skip` : `${what}: no skips left`,
      body: !c.ok ? `It’s at ${at}, and there’s one at ${clock(i.start)}. ${j ? 'Pull up.' : 'Try to attend.'}` : c.skip ? (j ? 'One more is fine. Two is a plot twist.' : `You can miss one more. Class is at ${clock(i.start)}.`) : `Class is at ${clock(i.start)}. ${j ? 'Be there or be 74%.'.replace('74%', text(c.attended, c.held + 1, c)) : `Missing it takes you to ${text(c.attended, c.held + 1, c)}.`}`,
    });
  }
  return out.sort((a, b) => +a.at - +b.at).slice(0, 60);
}
