import { useEffect, useRef, useState } from 'preact/hooks';
import { confirmPlans, guesses, mark, plan, setHoliday } from '../core/actions';
import { aheadLine, compOf, overallLine, todayHero, verdict } from '../core/copy';
import { addDays, clock, dayNum, DAYS, dow, longDate, mondayOf, MONTHS, monthName } from '../core/date';
import { planOf, type Item } from '../core/derive';
import { pctText } from '../core/maths';
import { KIND, type Status } from '../core/types';
import { derived, getNow, getState, update, useApp } from '../store';
import { Bar, Face, Icon, IconButton, Ring, Streak, toast } from './kit';
import { go, setTab, showDay, type Tab } from './nav';

const TABS: [Tab, string][] = [['today', 'Today'], ['subjects', 'Subjects'], ['calendar', 'Calendar']];
export const TabBar = ({ on }: { on: Tab }) => (
  <nav class="tabs">{TABS.map(([k, t]) => <button key={k} type="button" aria-current={k === on ? 'page' : undefined} onClick={() => setTab(k)}><Icon n={k} /><span>{t}</span></button>)}</nav>
);

const WORD: Record<Status, string> = { P: 'Present', A: 'Absent', C: 'Cancelled' };

export function setMark(i: Item, st: Status | null) {
  const now = getNow();
  if (i.date > now.date) return update((s) => plan(s, [i.key], st));
  update((s) => mark(s, i.key, st));
  const today = derived().byDate.get(now.date) ?? [];
  if (st && i.date === now.date && today.every((x) => x.status) && today.some((x) => x.status === 'P') && today.every((x) => x.status !== 'A')) go({ name: 'done', date: i.date });
}
export function markHoliday(date: string) {
  update((s) => setHoliday(s, date, ''));
  go({ name: 'holiday', date });
}

function ClassRow({ i }: { i: Item }) {
  const { d, now } = useApp();
  const c = compOf(d, i), v = verdict(c), future = i.date > now.date;
  const edit = () => go({ name: 'class', date: i.date, slotId: i.slotId, extraId: i.extraId });
  if (i.holiday || i.inTotals) return (
    <div class="row">
      <span class="time">{clock(i.start)}<small>{clock(i.end)}{i.guess ? '?' : ''}</small></span>
      <button type="button" class="rowmain" onClick={edit} aria-label={`Edit ${i.subject.code}, ${clock(i.start)}`}><span><b>{i.subject.code}</b> <small>{KIND[i.kind]}</small></span><small>{c.held ? `${pctText(c.attended, c.held, c.target)}, ${v.text.toLowerCase()}` : v.text}</small></button>
      <span class="chip mute">{i.holiday ? 'Holiday' : 'In totals'}</span>
    </div>
  );
  const x = future ? d.ahead.get(i.key)! : null, line = future ? aheadLine(d, i) : null, on = future ? i.plan : i.status;
  const meant = !future && !i.status && i.plan;
  return (
    <div class="card">
      <button type="button" class="cardtop" onClick={edit} aria-label={`Edit ${i.subject.code}, ${clock(i.start)}`}>
        <span class="who"><b>{i.subject.code}</b> <small>{KIND[i.kind]}, {clock(i.start)} to {clock(i.end)}{i.guess ? '?' : ''}</small>
          {line ? <small class={`verdict ${i.plan === 'C' ? 'mute' : line.bad ? 'bad' : 'good'}`}>{line.text}</small> : <small class={`verdict ${v.tone}`}>{v.text}</small>}</span>
        {x ? <Ring a={i.plan ? x.a1 : x.a0} h={i.plan ? x.h1 : x.h0} target={c.target} note={i.plan ? 'after' : x.h0 !== c.held ? 'by then' : undefined} /> : <Ring a={c.attended} h={c.held} target={c.target} />}
      </button>
      {meant && <p class="meant">You planned: {WORD[meant].toLowerCase()}. What happened?</p>}
      <div class="three">
        {(['P', 'A', 'C'] as Status[]).map((st) => <button key={st} type="button" class={`m${st} ${on === st ? (future ? 'on planned' : 'on') : meant === st ? 'planned' : ''}`} aria-pressed={on === st} onClick={() => setMark(i, on === st ? null : st)}>{WORD[st]}</button>)}
      </div>
    </div>
  );
}

/** On a day still to come: skip all of it, and what your plans for it do to the overall percentage. */
function DayPlan({ date, items }: { date: string; items: Item[] }) {
  const { d } = useApp();
  const live = items.filter((i) => !i.holiday && !i.inTotals && i.plan !== 'C');
  if (!live.length) return null;
  const all = live.every((i) => i.plan === 'A'), keys = live.map((i) => i.key), p = planOf(d, date);
  const flip = () => { const before = getState(); update((s) => plan(s, keys, all ? null : 'A')); toast(all ? 'Skip day called off.' : `${DAYS[dow(date)]} planned as a skip day.`, () => update(() => before)); };
  return <>
    <button type="button" class="big soft skipday" onClick={flip}>{all ? 'Don’t skip this day' : live.length === 1 ? 'Skip this class' : 'Skip this day'}</button>
    {items.some((i) => i.plan) && <p class="overplan"><b>Overall</b> {d.held ? `${pctText(d.attended, d.held)} now, ` : ''}<b>{pctText(p.attended, p.held)} after {DAYS[dow(date)]}</b><small>If you attend everything you haven’t marked before then. Plans don’t change your real percentage.</small></p>}
  </>;
}

export function Today({ day }: { day: string | null }) {
  const { s, d, now } = useApp();
  const date = day ?? now.date, items = d.byDate.get(date) ?? [], hero = todayHero(s, d, now, date);
  const mon = mondayOf(date), holiday = date in s.holidays;
  const older = d.unmarked.filter((i) => i.date !== date && i.date < now.date);
  const settle = date <= now.date ? items.filter((i) => !i.status && i.plan && !i.holiday && !i.inTotals && (date < now.date || i.end <= now.time)) : [];
  const swipe = useRef(0);
  return (
    <div class="screen tabbed">
      <header class={`hero ${holiday ? 'sunny' : hero.mood === 'worry' ? 'warn' : ''}`}>
        <div class="herobar"><b class="month">{monthName(date)}</b>
          <span class="tools">
            <IconButton n="calendar" label="Pick a date" onClick={() => setTab('calendar')} />
            <IconButton n="sun" label={holiday ? 'Not a holiday' : 'Mark as holiday'} aria-pressed={holiday} onClick={() => (holiday ? update((x) => setHoliday(x, date, null)) : markHoliday(date))} />
            <IconButton n="plus" label="Add a class" onClick={() => go({ name: 'class', date })} />
            <IconButton n="gear" label="Settings" onClick={() => go({ name: 'settings' })} />
          </span></div>
        <div class="week" onTouchStart={(e) => { swipe.current = e.touches[0].clientX; }} onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - swipe.current; if (Math.abs(dx) > 60) showDay(addDays(date, dx < 0 ? 7 : -7)); }}>
          {Array.from({ length: 7 }, (_, n) => addDays(mon, n)).map((x) => {
            const its = d.byDate.get(x) ?? [];
            const todo = its.some((i) => d.unmarked.includes(i));
            return <button key={x} type="button" aria-label={longDate(x)} aria-current={x === date ? 'date' : undefined} class={x === now.date ? 'now' : ''} onClick={() => showDay(x === now.date ? null : x)}><span>{DAYS[dow(x)].slice(0, 3)}</span><b>{dayNum(x)}</b>{todo ? <i /> : x > now.date && !(x in s.holidays) && its.some((i) => i.plan === 'A') && <i class="meant" />}</button>;
          })}
        </div>
        <div class="herotext"><div><h1 class={hero.title.length > 24 ? 'long' : ''}>{hero.title}</h1><p>{hero.sub}</p></div><Face mood={hero.mood} size={92} white={holiday} /></div>
      </header>
      <main class="pad list">
        {older.length > 0 && <button type="button" class="nudge" onClick={() => showDay(older[0].date)}><span><b>{older.length} older {older.length === 1 ? 'class needs' : 'classes need'} marking</b><small>Start with {longDate(older[0].date)}</small></span><Icon n="chev" s={18} /></button>}
        {guesses(s, now.date).length > 0 && <button type="button" class="nudge" onClick={() => go({ name: 'timetable' })}><span><b>Check your lab and tutorial times</b><small>They depend on your batch, so these may be off.</small></span><Icon n="chev" s={18} /></button>}
        {date > now.date && !holiday && <DayPlan date={date} items={items} />}
        {settle.length > 0 && <button type="button" class="big soft skipday" onClick={() => { const before = getState(); update((x) => confirmPlans(x, settle.map((i) => i.key))); toast('Marked as planned.', () => update(() => before)); }}>It went as planned</button>}
        {items.map((i) => <ClassRow key={i.key} i={i} />)}
        {!items.length && <button type="button" class="big soft" onClick={() => go({ name: 'class', date })}>Add a class</button>}
        {date !== now.date && <button type="button" class="link" onClick={() => showDay(null)}>Back to today</button>}
      </main>
    </div>
  );
}

export function Subjects() {
  const { s, d } = useApp();
  const line = overallLine(s, d);
  return (
    <div class="screen tabbed safe">
      <main class="pad">
        <div class="bar2"><b>Overall</b><span class="tools gap"><IconButton n="share" label="Share" soft onClick={() => (d.held ? go({ name: 'share' }) : toast('Mark a class first, then you can share.'))} /><IconButton n="plus" label="Add a subject" soft onClick={() => go({ name: 'editSubject' })} /></span></div>
        <div class="overall"><strong>{d.held ? pctText(d.attended, d.held) : '0%'}</strong><p><b>{line.title}</b><br />{line.sub}</p></div>
        {s.subjects.map((x) => {
          const cs = d.comps.filter((c) => c.subject.id === x.id);
          return (
            <button key={x.id} type="button" class="subject" onClick={() => go({ name: 'subject', id: x.id })}>
              <b>{x.code}</b>
              {cs.map((c) => { const v = verdict(c); return <span key={c.key} class="comp"><span class="kind">{KIND[c.kind]}<Streak n={c.streak} /></span><Bar a={c.attended} h={c.held} target={c.target} bad={!c.ok} /><strong>{c.held ? pctText(c.attended, c.held, c.target) : ''}</strong><em class={v.tone}>{v.text}</em></span>; })}
              {!cs.length && <small class="mute">No classes yet. Tap to add some.</small>}
            </button>
          );
        })}
        {!s.subjects.length && <p class="mute">No subjects. Tap + to add one.</p>}
      </main>
    </div>
  );
}

export function Calendar() {
  const { s, d, now } = useApp();
  const [sel, setSel] = useState(now.date);
  const [ym, setYm] = useState(now.date.slice(0, 7));
  useEffect(() => setYm(sel.slice(0, 7)), [sel]);
  const first = `${ym}-01`, lead = (dow(first) + 6) % 7;
  const shift = (n: number) => { const m = +ym.slice(0, 4) * 12 + +ym.slice(5) - 1 + n; setYm(`${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}`); };
  const days: string[] = [];
  for (let x = first; x.startsWith(ym); x = addDays(x, 1)) days.push(x);
  const dot = (x: string) => {
    const its = (d.byDate.get(x) ?? []).filter((i) => !i.inTotals);
    if (its.some((i) => i.status === 'A')) return 'bad';
    if (its.some((i) => d.unmarked.includes(i))) return 'todo';
    if (its.some((i) => i.date > now.date && !i.holiday && i.plan === 'A')) return 'meant';
    return its.some((i) => i.status === 'P') ? 'good' : '';
  };
  const items = d.byDate.get(sel) ?? [], holiday = sel in s.holidays;
  return (
    <div class="screen tabbed safe">
      <main class="pad cal">
        <div class="bar2"><h1>{MONTHS[+ym.slice(5) - 1]}{ym.slice(0, 4) !== now.date.slice(0, 4) && <small> {ym.slice(0, 4)}</small>}</h1><span class="tools"><IconButton n="back" label="Previous month" onClick={() => shift(-1)} /><IconButton n="chev" label="Next month" onClick={() => shift(1)} /></span></div>
        <div class="month7">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w) => <span key={w}>{w}</span>)}
          {Array.from({ length: lead }, (_, i) => <span key={`l${i}`} />)}
          {days.map((x) => <button key={x} type="button" aria-label={longDate(x)} aria-pressed={x === sel} class={`${x === now.date ? 'now' : ''} ${x === sel ? 'sel' : ''} ${x in s.holidays ? 'hol' : ''} ${d.byDate.has(x) ? '' : 'free'}`} onClick={() => setSel(x)}>{dayNum(x)}<i class={x in s.holidays ? '' : dot(x)} /></button>)}
        </div>
        <div class="key"><span><i class="good" />Went to all</span><span><i class="bad" />Missed some</span><span><i class="todo" />Not marked</span><span><i class="hol" />Holiday</span><span><i class="meant" />Planning to miss</span></div>
        <div class="daylist"><h2>{longDate(sel)}</h2>
          {items.map((i) => <button key={i.key} type="button" onClick={() => showDay(sel === now.date ? null : sel)}><span class="mute">{clock(i.start)}</span><b>{i.subject.code} <small>{i.kind === 'L' ? '' : KIND[i.kind]}</small></b><em class={i.holiday || i.inTotals ? '' : `s${i.status ?? ''}`}>{i.holiday ? 'Holiday' : i.inTotals ? 'In totals' : i.status ? WORD[i.status] : i.date > now.date ? (i.plan ? `Plan: ${WORD[i.plan].toLowerCase()}` : 'Coming up') : 'Not marked'}</em></button>)}
          {!items.length && <p class="mute">No classes.</p>}
        </div>
        <div class="two"><button type="button" class="big soft" onClick={() => { if (!holiday) return markHoliday(sel); const old = getState().holidays[sel]; update((x) => setHoliday(x, sel, null)); toast('Holiday removed.', () => update((x) => setHoliday(x, sel, old))); }}>{holiday ? 'Not a holiday' : 'Mark as holiday'}</button><button type="button" class="big soft" onClick={() => go({ name: 'class', date: sel })}>Add extra class</button></div>
      </main>
    </div>
  );
}
