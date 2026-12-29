import { useEffect, useRef, useState } from 'preact/hooks';
import { guesses, mark, setHoliday } from '../core/actions';
import { compOf, overallLine, planVerdict, todayHero, verdict } from '../core/copy';
import { addDays, clock, dayNum, DAYS, dow, longDate, mondayOf, MONTHS, monthName } from '../core/date';
import { planSkip, type Item } from '../core/derive';
import { pctText } from '../core/maths';
import { KIND, type Status } from '../core/types';
import { derived, getNow, getState, update, useApp } from '../store';
import { Bar, Face, Icon, IconButton, Streak, toast } from './kit';
import { go, setTab, showDay, type Tab } from './nav';

const TABS: [Tab, string][] = [['today', 'Today'], ['subjects', 'Subjects'], ['plan', 'Plan a skip'], ['calendar', 'Calendar']];
export const TabBar = ({ on }: { on: Tab }) => (
  <nav class="tabs">{TABS.map(([k, t]) => <button key={k} type="button" aria-current={k === on ? 'page' : undefined} onClick={() => setTab(k)}><Icon n={k} /><span>{t}</span></button>)}</nav>
);

const WORD: Record<Status, string> = { P: 'Present', A: 'Absent', C: 'Cancelled' };
const ICON = { P: 'check', A: 'x', C: 'minus' } as const;

export function setMark(i: Item, st: Status | null) {
  update((s) => mark(s, i.key, st));
  const now = getNow(), today = derived().byDate.get(now.date) ?? [];
  if (st && i.date === now.date && today.every((x) => x.status) && today.some((x) => x.status === 'P') && today.every((x) => x.status !== 'A')) go({ name: 'done', date: i.date });
}
export function markHoliday(date: string) {
  update((s) => setHoliday(s, date, ''));
  go({ name: 'holiday', date });
}

function ClassRow({ i }: { i: Item }) {
  const { d, now } = useApp();
  const [open, setOpen] = useState(false);
  const c = compOf(d, i), v = verdict(c), future = i.date > now.date;
  const pick = (st: Status | null) => { setOpen(false); setMark(i, st); };
  const edit = () => go({ name: 'class', date: i.date, slotId: i.slotId, extraId: i.extraId });
  const locked = i.holiday || i.inTotals;
  if (!locked && !future && (open || !i.status)) return (
    <div class="card">
      <button type="button" class="cardtop" onClick={edit} aria-label={`Edit ${i.subject.code}, ${clock(i.start)}`}>
        <span><b>{i.subject.code}</b> <small>{KIND[i.kind]}, {clock(i.start)} to {clock(i.end)}{i.guess ? '?' : ''}</small></span>
        <small class={`verdict ${v.tone}`}>{c.held ? `${pctText(c.attended, c.held, c.target)}, ` : ''}{v.text.toLowerCase().replace('can ', '').replace('attend next', 'need')}</small>
      </button>
      <div class="three">
        {(['P', 'A', 'C'] as Status[]).map((st) => <button key={st} type="button" class={`m${st} ${i.status === st ? 'on' : ''}`} aria-pressed={i.status === st} onClick={() => pick(i.status === st ? null : st)}>{WORD[st]}</button>)}
      </div>
    </div>
  );
  return (
    <div class="row">
      <span class="time">{clock(i.start)}<small>{clock(i.end)}{i.guess ? '?' : ''}</small></span>
      <button type="button" class="rowmain" onClick={edit} aria-label={`Edit ${i.subject.code}, ${clock(i.start)}`}><span><b>{i.subject.code}</b> <small>{KIND[i.kind]}</small></span><small>{c.held ? `${pctText(c.attended, c.held, c.target)}, ${v.text.toLowerCase()}` : v.text}</small></button>
      {i.holiday ? <span class="chip mute">Holiday</span> : i.inTotals ? <span class="chip mute">In totals</span>
        : i.status ? <button type="button" class={`chip s${i.status}`} aria-label={`${WORD[i.status]}, change`} onClick={() => (future ? pick(null) : setOpen(true))}><Icon n={ICON[i.status]} s={18} w={2.8} />{WORD[i.status]}</button>
        : <button type="button" class="chip mute" onClick={() => pick('C')}>Cancel it</button>}
    </div>
  );
}

export function Today({ day }: { day: string | null }) {
  const { s, d, now } = useApp();
  const date = day ?? now.date, items = d.byDate.get(date) ?? [], hero = todayHero(s, d, now, date);
  const mon = mondayOf(date), holiday = date in s.holidays;
  const older = d.unmarked.filter((i) => i.date !== date && i.date < now.date);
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
            return <button key={x} type="button" aria-label={longDate(x)} aria-current={x === date ? 'date' : undefined} class={x === now.date ? 'now' : ''} onClick={() => showDay(x === now.date ? null : x)}><span>{DAYS[dow(x)].slice(0, 3)}</span><b>{dayNum(x)}</b>{todo && <i />}</button>;
          })}
        </div>
        <div class="herotext"><div><h1 class={hero.title.length > 24 ? 'long' : ''}>{hero.title}</h1><p>{hero.sub}</p></div><Face mood={hero.mood} size={92} white={holiday} /></div>
      </header>
      <main class="pad list">
        {older.length > 0 && <button type="button" class="nudge" onClick={() => showDay(older[0].date)}><span><b>{older.length} older {older.length === 1 ? 'class needs' : 'classes need'} marking</b><small>Start with {longDate(older[0].date)}</small></span><Icon n="chev" s={18} /></button>}
        {guesses(s, now.date).length > 0 && <button type="button" class="nudge" onClick={() => go({ name: 'timetable' })}><span><b>Check your lab and tutorial times</b><small>They depend on your batch, so these may be off.</small></span><Icon n="chev" s={18} /></button>}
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

export function Plan() {
  const { s, d, now } = useApp();
  const days: string[] = [];
  for (const [x, its] of [...d.byDate].sort(([a], [b]) => a.localeCompare(b))) if (x >= now.date && days.length < 20 && its.some((i) => !i.status && !i.holiday && !i.inTotals && (x > now.date || i.end > now.time))) days.push(x);
  const [picked, setPicked] = useState<string[]>([]);
  const on = picked.filter((x) => days.includes(x));
  const p = planSkip(d, now, on), v = planVerdict(s, on, p.rows);
  return (
    <div class="screen tabbed safe">
      <main class="pad plan">
        <h1>{s.settings.jokes ? 'Delulu check' : 'What if I skip…'}</h1>
        <p class="mute">{s.settings.jokes ? 'Pick your days. We’ll tell you the truth.' : 'Pick the days you want to skip.'}</p>
        {days.length ? <div class="days">{days.map((x) => <button key={x} type="button" aria-label={longDate(x)} aria-pressed={on.includes(x)} class={on.includes(x) ? 'on' : ''} onClick={() => setPicked(on.includes(x) ? on.filter((y) => y !== x) : [...on, x])}><span>{DAYS[dow(x)].slice(0, 3)}</span><b>{dayNum(x)}</b></button>)}</div>
          : <p class="none">No classes left this semester.</p>}
        {days.length > 0 && <div class="verdictbox"><Face mood={v.mood} size={84} white /><div><h2>{v.title}</h2><p>{v.sub}</p></div></div>}
        {p.rows.length > 0 && <>
          <div class="after"><b>After {p.missed} missed {p.missed === 1 ? 'class' : 'classes'}</b><span>Overall <b>{pctText(p.attended, p.held)}</b></span></div>
          {p.rows.map((r) => <div key={r.comp.key} class="planrow"><span><b>{r.comp.subject.code}</b> <small>{KIND[r.comp.kind]}</small></span><Bar a={r.attended} h={r.held} target={r.comp.target} bad={!r.ok} /><span class="fromto">{r.comp.held ? `${pctText(r.comp.attended, r.comp.held, r.comp.target)} to ` : ''}<b class={r.ok ? '' : 'bad'}>{pctText(r.attended, r.held, r.comp.target)}</b></span></div>)}
          <p class="mute small">Assumes you attend everything else until then.</p>
        </>}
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
        <div class="key"><span><i class="good" />Went to all</span><span><i class="bad" />Missed some</span><span><i class="todo" />Not marked</span><span><i class="hol" />Holiday</span></div>
        <div class="daylist"><h2>{longDate(sel)}</h2>
          {items.map((i) => <button key={i.key} type="button" onClick={() => showDay(sel === now.date ? null : sel)}><span class="mute">{clock(i.start)}</span><b>{i.subject.code} <small>{i.kind === 'L' ? '' : KIND[i.kind]}</small></b><em class={i.holiday || i.inTotals ? '' : `s${i.status ?? ''}`}>{i.holiday ? 'Holiday' : i.inTotals ? 'In totals' : i.status ? WORD[i.status] : i.date > now.date ? 'Coming up' : 'Not marked'}</em></button>)}
          {!items.length && <p class="mute">No classes.</p>}
        </div>
        <div class="two"><button type="button" class="big soft" onClick={() => { if (!holiday) return markHoliday(sel); const old = getState().holidays[sel]; update((x) => setHoliday(x, sel, null)); toast('Holiday removed.', () => update((x) => setHoliday(x, sel, old))); }}>{holiday ? 'Not a holiday' : 'Mark as holiday'}</button><button type="button" class="big soft" onClick={() => go({ name: 'class', date: sel })}>Add extra class</button></div>
      </main>
    </div>
  );
}
