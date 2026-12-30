import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import * as A from '../core/actions';
import { fromBackup, toBackup } from '../core/backup';
import { shareText as shareLines, subjectHero, verdict } from '../core/copy';
import { addDays, clock, DAYS, dow, isDate, longDate, shortDate } from '../core/date';
import type { Comp } from '../core/derive';
import { pctText } from '../core/maths';
import { compKey, KIND, KINDS, kindMany, type Kind, type Status } from '../core/types';
import { getNow, getState, update, useApp } from '../store';
import { save, shareFile, shareText } from '../platform';
import { Bar, Big, Confetti, Face, Field, Group, Icon, IconButton, Pills, Streak, Switch, toast } from './kit';
import { back, backTo, go, showDay } from './nav';
import { drawCard } from './share-card';

const Page = ({ children, icon = 'back', extra, cls = '' }: { children: ComponentChildren; icon?: 'back' | 'x'; extra?: ComponentChildren; cls?: string }) => (
  <div class={`screen safe page ${cls}`}><div class="pagebar"><IconButton n={icon} label={icon === 'back' ? 'Back' : 'Close'} onClick={back} />{extra}</div><main class="pad form">{children}</main></div>
);
const statusText: Record<Status, string> = { P: 'Present', A: 'Absent', C: 'Cancelled' };

/** First launch, a new semester (`again`), or moving from the test classes to the real timetable (`real`). */
export function Setup({ again, real }: { again?: boolean; real?: boolean }) {
  const all = A.timetables.templates;
  const [sem, setSem] = useState<number | null>(null);
  const [prog, setProg] = useState<string | null>(null);
  const uniq = <T,>(xs: T[]) => [...new Set(xs)];
  const progs = uniq(all.filter((t) => t.semester === sem).map((t) => t.program));
  const t = all.find((x) => x.semester === sem && x.program === prog);
  const finish = () => {
    if (!t) return;
    if (real) save(JSON.stringify(getState()), 'before-real-timetable'); // a copy, in case someone wants it back
    update((s) => A.startSemester(s, t));
    backTo(0); showDay(null);
    if (getNow().date > A.timetables.start) go({ name: 'totals', first: true });
  };
  return (
    <div class="screen setup safe">
      {again && <div class="pagebar"><IconButton n="x" label="Close" onClick={back} /></div>}
      <main class="pad form">
        <div class="split"><h1>{real ? 'The real timetable is out' : 'Which classes are yours?'}</h1><Face mood="happy" size={92} /></div>
        {real && <p>Pick your semester and branch again. The test classes go away, and so does anything you marked on them. Your settings stay.</p>}
        <Group label="Semester"><Pills label="Semester" cols={5} options={uniq(all.map((x) => x.semester)).sort((x, y) => x - y).map((v) => ({ v, t: String(v) }))} value={sem} onPick={(v) => { setSem(v); setProg(null); }} /></Group>
        {sem !== null && <Group label="Branch"><Pills label="Branch" cols={progs.some((x) => x.length > 6) ? 2 : 3} options={progs.map((v) => ({ v, t: v }))} value={prog} onPick={setProg} /></Group>}
        {again && <p>This replaces your subjects, classes and attendance. Save a backup first if you want to keep them.</p>}
        <div class="foot"><Big kind="white" disabled={!t} onClick={finish}>Show my classes</Big><p class="center">{A.timetables.test ? 'Test classes for now, until the real timetable is out.' : 'No sign-in. Everything stays on this iPhone.'}</p></div>
      </main>
    </div>
  );
}

export function Totals({ first }: { first?: boolean }) {
  const { s, d, now } = useApp();
  // Start from what is counted up to yesterday, so today's marks are not swallowed by the new totals.
  const comps = useMemo(() => d.comps.map((c) => {
    const today = c.items.filter((i) => i.date >= now.date && !i.holiday && !i.inTotals && (i.status === 'P' || i.status === 'A'));
    return { c, attended: c.attended - today.filter((i) => i.status === 'P').length, held: c.held - today.length };
  }), []);
  const [v, setV] = useState<Record<string, [string, string]>>(() => Object.fromEntries(comps.map((x) => [x.c.key, x.held ? [String(x.attended), String(x.held)] : ['', '']])));
  const num = (x: string) => (/^\d{1,4}$/.test(x) ? +x : x === '' ? 0 : NaN);
  const bad = (k: string) => { const [a, h] = v[k].map(num); return !(a <= h); };
  const anyBad = comps.some((x) => bad(x.c.key));
  const save = () => {
    update((st) => A.setTotals(st, getNow().date, Object.fromEntries(comps.map((x) => [x.c.key, { attended: num(v[x.c.key][0]), held: num(v[x.c.key][1]) }]))));
    back();
  };
  const zero = () => { const old = getState(); update((st) => A.setTotals(st, '', null)); back(); if (old.base) toast('Totals removed.', () => update(() => old)); };
  return (
    <Page extra={<button type="button" class="link" onClick={first ? back : zero}>{first ? 'Skip this' : s.base ? 'Remove totals' : ''}</button>}>
      <h1>{s.settings.jokes ? 'Late to the party?' : 'Attendance so far'}</h1>
      <p class="mute">Type your totals up to yesterday. {s.settings.jokes ? 'We won’t judge. Much.' : 'You mark classes in the app from today.'}</p>
      <div class="totals"><div class="thead"><span /><span>Attended</span><span>Held</span><span /></div>
        {comps.map(({ c }) => { const [a, h] = v[c.key].map(num), no = bad(c.key); return (
          <div key={c.key} class="trow"><span><b>{c.subject.code}</b> <small>{KIND[c.kind]}</small></span>
            {[0, 1].map((n) => <input key={n} inputMode="numeric" placeholder="0" maxLength={4} aria-label={`${c.subject.code} ${KIND[c.kind]} ${n ? 'held' : 'attended'}`} aria-invalid={no} value={v[c.key][n]} onInput={(e) => { const x = e.currentTarget.value.replace(/\D/g, ''); e.currentTarget.value = x; setV((o) => ({ ...o, [c.key]: n ? [o[c.key][0], x] : [x, o[c.key][1]] })); }} />)}
            <strong class={no || a * 100 < c.target * h ? 'bad' : 'good'}>{no ? 'Check' : h ? pctText(a, h, c.target) : ''}</strong></div>); })}
      </div>
      {anyBad && <p class="error">Attended can’t be more than held.</p>}
      <div class="foot"><Big disabled={anyBad} onClick={save}>Save totals</Big></div>
    </Page>
  );
}

function Tile({ c }: { c: Comp }) {
  const v = verdict(c);
  return <div class="tile"><div><span>{kindMany(c.kind).replace(/^./, (x) => x.toUpperCase())}</span><Streak n={c.streak} /></div><strong class={c.ok ? '' : 'bad'}>{c.held ? pctText(c.attended, c.held, c.target) : '–'}</strong><Bar a={c.attended} h={c.held} target={c.target} bad={!c.ok} thick={8} /><div class="tfoot"><em class={v.tone}>{v.text}</em><span>{c.attended}/{c.held}</span></div></div>;
}
export function SubjectPage({ id }: { id: string }) {
  const { s, d, now } = useApp();
  const sub = s.subjects.find((x) => x.id === id), comps = d.comps.filter((c) => c.subject.id === id);
  const [kind, setKind] = useState<Kind | null>(null);
  useEffect(() => { if (!sub) back(); }, [sub]);
  if (!sub) return null;
  const hero = subjectHero(s, comps), hist = comps.find((c) => c.kind === kind) ?? comps[0];
  const past = hist?.items.filter((i) => !i.inTotals && (i.date <= now.date) && (i.status || i.holiday || i.date < now.date)).reverse() ?? [];
  const base = hist && s.base?.totals[hist.key];
  const when = (date: string, start: string) => `${date === now.date ? 'Today' : date === addDays(now.date, 1) ? 'Tomorrow' : shortDate(date)}, ${clock(start)}`;
  return (
    <div class="screen">
      <header class={`hero sub ${hero.bad ? 'orange' : ''}`}>
        <div class="herobar"><IconButton n="back" label="Back" onClick={back} /><IconButton n="pen" label="Edit subject" onClick={() => go({ name: 'editSubject', id })} /></div>
        <b class="subname">{sub.name || sub.code}</b>
        <div class="herotext"><h1 class="xl">{hero.title}</h1><Face mood={hero.mood} size={100} /></div>
        <p><b>{hero.bold}</b> {hero.sub}</p>
      </header>
      <main class="pad stack">
        <div class="tiles">{comps.map((c) => <Tile key={c.key} c={c} />)}</div>
        {!comps.length && <Big kind="soft" onClick={() => go({ name: 'class', subjectId: id, weekly: true })}>Add its classes</Big>}
        {comps.some((c) => c.upcoming.length) && <section><h2>Coming up</h2>{comps.map((c) => c.upcoming[0] && <div class="line" key={c.key}><b>{KIND[c.kind]}</b><span>{when(c.upcoming[0].date, c.upcoming[0].start)}</span></div>)}</section>}
        {comps.length > 0 && <section><h2>Left this semester</h2>{comps.map((c) => <div class="line" key={c.key}><b>{c.upcoming.length} {kindMany(c.kind, c.upcoming.length)}</b><span class={c.canMiss < 0 ? 'bad' : ''}>{!c.upcoming.length ? 'Done' : c.canMiss < 0 ? `${c.target}% is out of reach` : c.canMiss === 0 ? 'Can’t miss any' : `Can miss ${Math.min(c.canMiss, c.upcoming.length)}`}</span></div>)}{s.settings.jokes && comps.some((c) => c.canMiss > 0) && <p class="mute small">Choose your villain era carefully.</p>}</section>}
        {hist && <section><h2>History</h2>
          {comps.length > 1 && <Pills label="Class type" cols={comps.length} options={comps.map((c) => ({ v: c.kind, t: kindMany(c.kind).replace(/^./, (x) => x.toUpperCase()) }))} value={hist.kind} onPick={setKind} />}
          {past.map((i) => <button type="button" class="line" key={i.key} onClick={() => showDay(i.date === now.date ? null : i.date)}><b>{shortDate(i.date)}</b><span class={i.holiday ? '' : `s${i.status ?? ''}`}>{i.holiday ? 'Holiday' : i.status ? statusText[i.status] : 'Not marked'}</span></button>)}
          {base && base.held > 0 && <div class="line"><b>Before {shortDate(s.base!.before)}</b><span>{base.attended} of {base.held} typed in</span></div>}
          {!past.length && !base?.held && <p class="mute">Nothing here yet.</p>}
        </section>}
      </main>
    </div>
  );
}

export function ClassForm(r: { date?: string; slotId?: string; extraId?: string; subjectId?: string; weekly?: boolean }) {
  const { s, now } = useApp();
  const slot = s.slots.find((x) => x.id === r.slotId), extra = s.extras.find((x) => x.id === r.extraId), old = slot ?? extra;
  const date0 = r.date ?? now.date;
  const [subjectId, setSubject] = useState(old?.subjectId ?? r.subjectId ?? s.subjects[0]?.id ?? '');
  const [kind, setKind] = useState<Kind>(old?.kind ?? 'L');
  const [date, setDate] = useState(extra?.date ?? date0);
  const [day, setDay] = useState(slot?.day ?? (dow(date0) || 1));
  const [start, setStart] = useState(old?.start ?? '10:00');
  const [end, setEnd] = useState(old?.end ?? '11:00');
  const [weekly, setWeekly] = useState(!!r.weekly && !slot);
  const [asking, setAsking] = useState<null | 'save' | 'delete'>(null);
  const whole = !!slot && !!r.weekly, byDay = whole || (weekly && !old);
  const problem = !subjectId ? 'Add a subject first.' : !start || !end ? 'Pick a start and an end time.' : start >= end ? 'It has to end after it starts.' : !byDay && !isDate(date) ? 'Pick a date.' : '';
  const base = { subjectId, kind, start, end };
  // Whole-class edits apply from today, so attendance already marked stays put.
  // A guessed time that nobody has marked yet was wrong from the start, so that one is fixed for the whole semester.
  const unused = !!slot?.guess && !Object.keys(s.marks).some((k) => k.startsWith(`${slot.id}@`));
  const from = s.setup && (unused || s.setup.start > now.date) ? s.setup.start : now.date;
  const j = s.settings.jokes;
  const done = (text: string, fn: (x: typeof s) => typeof s) => { const before = getState(); update(fn); back(); toast(text, () => update(() => before)); };
  const save = () => {
    if (whole) return done('Weekly class changed from today.', (x) => A.editFrom(x, slot.id, from, { ...base, day }));
    if (slot) return setAsking('save');
    if (extra) return done('Class changed.', (x) => A.editExtra(x, extra.id, { ...base, date }));
    if (weekly) return done('Weekly class added.', (x) => A.addWeekly(x, { ...base, day, from }));
    done('Class added.', (x) => A.addExtra(x, { ...base, date }));
  };
  const del = () => {
    if (whole) return done('Weekly class removed from today.', (x) => A.editFrom(x, slot.id, from, null));
    if (slot) return setAsking('delete');
    done('Class removed.', (x) => A.editExtra(x, extra!.id, null));
  };
  const one = () => done(asking === 'save' ? 'This class changed.' : 'This class removed.', (x) => A.editOnce(x, slot!.id, date0, asking === 'save' ? { ...base, date } : null));
  const every = () => done(asking === 'save' ? 'Weekly class changed.' : 'Weekly class removed.', (x) => A.editFrom(x, slot!.id, date0, asking === 'save' ? { ...base, day: dow(date) } : null));
  return (
    <Page icon="x" cls="modal" extra={old && <IconButton n="bin" label="Delete class" onClick={del} />}>
      <h1>{old ? 'Edit class' : j ? <>Surprise class?<br />Rude.</> : 'Add a class'}</h1>
      <Group label="Subject"><Pills label="Subject" cols={3} options={s.subjects.map((x) => ({ v: x.id, t: x.code }))} value={subjectId} onPick={setSubject} /></Group>
      <Group label="Type"><Pills label="Type" cols={3} options={KINDS.map((k) => ({ v: k, t: KIND[k] }))} value={kind} onPick={setKind} /></Group>
      {byDay ? <Group label="Day"><Pills label="Day" cols={6} options={[1, 2, 3, 4, 5, 6].map((v) => ({ v, t: DAYS[v].slice(0, 3) }))} value={day} onPick={setDay} /></Group>
        : <Field label="Date"><input type="date" value={date} onInput={(e) => setDate(e.currentTarget.value)} /></Field>}
      <div class="two"><Field label="Starts"><input type="time" value={start} onInput={(e) => setStart(e.currentTarget.value)} /></Field><Field label="Ends"><input type="time" value={end} onInput={(e) => setEnd(e.currentTarget.value)} /></Field></div>
      {!old && !r.weekly && <Switch on={weekly} onChange={(v) => { setWeekly(v); if (isDate(date)) setDay(dow(date) || 1); }} title="Every week" sub={weekly ? 'Until the semester ends' : j ? 'Hopefully not' : undefined} />}
      {problem && <p class="error">{problem}</p>}
      <div class="foot">
        {asking ? <div class="ask"><b>{asking === 'save' ? 'Change which classes?' : 'Remove which classes?'}</b><Big onClick={one}>Only {shortDate(date0)}</Big><Big onClick={every}>This and every week after</Big><Big kind="soft" onClick={() => setAsking(null)}>Cancel</Big></div>
          : <Big disabled={!!problem} onClick={save}>{old ? 'Save' : 'Add class'}</Big>}
      </div>
    </Page>
  );
}

export function EditSubject({ id }: { id?: string }) {
  const { s, d, now } = useApp();
  const old = s.subjects.find((x) => x.id === id);
  const [code, setCode] = useState(old?.code ?? ''), [name, setName] = useState(old?.name ?? '');
  const [target, setTarget] = useState(old?.target ?? s.settings.target);
  const c = code.trim(), dup = s.subjects.some((x) => x.id !== id && x.code.toLowerCase() === c.toLowerCase());
  const slots = s.slots.filter((x) => x.subjectId === id && (!x.until || x.until >= now.date)).sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
  const marked = d.comps.filter((x) => x.subject.id === id).reduce((n, x) => n + x.held, 0);
  const save = () => {
    const sub = { id: old?.id ?? A.newId('s'), code: c, name: name.trim(), ...(target !== s.settings.target ? { target } : {}) };
    update((x) => A.saveSubject(x, sub)); back();
    if (!old) go({ name: 'subject', id: sub.id });
  };
  const del = () => { const before = getState(); backTo(0); update((x) => A.deleteSubject(x, id!)); toast(`${old!.code} deleted.`, () => update(() => before)); };
  return (
    <Page icon="x" cls="modal">
      <h1>{old ? `Edit ${old.code}` : 'Add a subject'}</h1>
      <Field label="Short name"><input value={code} maxLength={10} placeholder="DBS" autoCapitalize="characters" autoCorrect="off" onInput={(e) => setCode(e.currentTarget.value)} /></Field>
      {dup && <p class="error">You already have a subject called {c}.</p>}
      <Field label="Full name"><input value={name} maxLength={80} placeholder="Database Systems" onInput={(e) => setName(e.currentTarget.value)} /></Field>
      <div class="slider"><div><span><b>Target</b> <small>for each class type</small></span><strong>{target}%</strong></div><input type="range" aria-label="Target" min={50} max={95} step={5} value={target} onInput={(e) => setTarget(+e.currentTarget.value)} /></div>
      {old && <section><h2>Weekly classes</h2>{slots.map((x) => <button type="button" class="line" key={x.id} onClick={() => go({ name: 'class', slotId: x.id, weekly: true })}><b>{DAYS[x.day].slice(0, 3)} <small>{KIND[x.kind]}</small></b><span>{clock(x.start)} to {clock(x.end)}</span></button>)}<button type="button" class="link left" onClick={() => go({ name: 'class', subjectId: id, weekly: true })}>Add a weekly class</button></section>}
      {old && <div class="danger"><b>{s.settings.jokes ? `Break up with ${old.code}?` : `Delete ${old.code}?`}</b><p>This deletes the subject{marked ? ` and its ${marked} marked ${marked === 1 ? 'class' : 'classes'}` : ''} from the app.{s.settings.jokes ? ' Sadly, not from college.' : ''}</p><button type="button" onClick={del}>Delete {old.code}</button></div>}
      <div class="foot"><Big disabled={!c || dup} onClick={save}>Save</Big></div>
    </Page>
  );
}

export function Share() {
  const { s, d } = useApp();
  const [url, setUrl] = useState(''), file = useRef<File | null>(null);
  useEffect(() => {
    let gone = false, u = '';
    drawCard(s, d).then((b) => { if (gone) return; file.current = new File([b], 'my-attendance.png', { type: 'image/png' }); setUrl((u = URL.createObjectURL(b))); });
    return () => { gone = true; URL.revokeObjectURL(u); };
  }, []);
  return (
    <Page icon="x" cls="modal">
      <div class="cardshot">{url && <img src={url} alt="Your attendance card" />}</div>
      {s.settings.jokes && <p class="center mute">Maybe don’t send this one to your parents.</p>}
      <div class="foot"><Big disabled={!url} onClick={() => file.current && shareFile(file.current)}>Share picture</Big><Big kind="soft" onClick={async () => { if ((await shareText(shareLines(s, d))) === 'copied') toast('Copied. Paste it anywhere.'); }}>Share as text</Big></div>
    </Page>
  );
}

export function Done({ date }: { date: string }) {
  const { s, d, now } = useApp();
  const items = d.byDate.get(date) ?? [], n = (x: Status) => items.filter((i) => i.status === x).length, j = s.settings.jokes;
  const next = d.items.find((i) => i.date > now.date && !i.status && !i.holiday), c = next && d.comps.find((x) => x.key === compKey(next.subject.id, next.kind));
  const tight = c && c.held > 0 && (!c.ok || !c.skip);
  return (
    <div class="screen full blue safe" role="dialog" aria-label="All classes marked">{j && <Confetti />}
      <main class="pad celebrate"><Face mood="happy" size={180} /><h1>{j ? <>Ate.<br />Left no crumbs.</> : 'All marked'}</h1><p>{items.length === 1 ? 'Your only class is' : `All ${items.length} classes are`} marked for {DAYS[dow(date)]}.</p>
        <div class="counts"><div><b>{n('P')}</b>Present</div><div><b>{n('A')}</b>Absent</div><div><b>{n('C')}</b>Cancelled</div></div>
        {next && <p>Next up: {next.subject.code}{next.kind === 'L' ? '' : ' ' + KIND[next.kind].toLowerCase()}, {next.date === addDays(now.date, 1) ? 'tomorrow' : shortDate(next.date)} at {clock(next.start)}{tight ? ', and no skips left.' : '.'}{tight && j ? ' Set an alarm, bestie.' : ''}</p>}
        <div class="foot"><Big kind="yellow" onClick={back}>{j ? 'Slay, close' : 'Close'}</Big></div></main>
    </div>
  );
}
export function Holiday({ date }: { date: string }) {
  const { s, d } = useApp();
  const n = (d.byDate.get(date) ?? []).length, j = s.settings.jokes;
  return (
    <div class="screen full sunny safe" role="dialog" aria-label="Holiday">
      <svg class="hills" aria-hidden="true" viewBox="0 0 390 400" preserveAspectRatio="none"><path d="M0 110q100-22 200 0t190-6v296H0z" fill="#1f9d55" /><path d="M0 190q120-30 230 0t160-4v214H0z" fill="#177a42" /></svg>
      <div class="sunball" aria-hidden="true" />
      <main class="pad holiday"><b>{longDate(date)}</b><h1>{j ? <>Go touch<br />grass</> : 'Holiday'}</h1><p>{n ? `${n} ${n === 1 ? 'class' : 'classes'} off, and ${n === 1 ? 'it doesn’t' : 'none of them'} count against you.` : 'No classes that day anyway.'}</p>
        <input class="hname" aria-label="Holiday name" placeholder="Name it, like Diwali" maxLength={40} value={s.holidays[date] ?? ''} onInput={(e) => { const v = e.currentTarget.value; update((x) => A.setHoliday(x, date, v)); }} />
        <div class="hface"><Face mood="chill" size={150} white /></div>
        <div class="foot"><Big kind="white" onClick={back}>{j ? 'Already outside' : 'Done'}</Big><button type="button" class="link onDark" onClick={() => { back(); update((x) => A.setHoliday(x, date, null)); }}>Not a holiday, undo</button></div></main>
    </div>
  );
}

export function Timetable() {
  const { s, now } = useApp();
  const u = s.setup!;
  const set = (k: 'start' | 'end', v: string) => {
    if (!isDate(v)) return;
    const next = { ...u, [k]: v };
    if (next.start > next.end || Date.parse(next.end) - Date.parse(next.start) > 399 * 86400000) return toast('The semester has to end after it starts, within a year.');
    update((x) => ({ ...x, setup: next }));
  };
  const live = s.slots.filter((x) => !x.until || x.until >= now.date), unsure = A.guesses(s, now.date).length;
  return (
    <Page>
      <h1>Timetable</h1>
      <p class="mute">{u.program}, semester {u.semester}. Tap a class to change it from today on.{A.timetables.endGuess && u.tt === A.timetables.id && u.end === A.timetables.end ? ' The college hasn’t given an end date, so ours is a guess.' : ''}</p>
      <div class="two"><Field label="Semester starts"><input type="date" value={u.start} onChange={(e) => set('start', e.currentTarget.value)} /></Field><Field label="Semester ends"><input type="date" value={u.end} onChange={(e) => set('end', e.currentTarget.value)} /></Field></div>
      {unsure > 0 && <div class="check"><b>{unsure} {unsure === 1 ? 'time needs' : 'times need'} a check</b><p>Labs and tutorials run at different times for each batch. Tap the ones marked Check to fix them.</p><button type="button" onClick={() => update(A.confirmTimes)}>These times are right</button></div>}
      {[1, 2, 3, 4, 5, 6, 0].map((w) => { const xs = live.filter((x) => x.day === w).sort((a, b) => a.start.localeCompare(b.start)); return xs.length > 0 && <section key={w}><h2>{DAYS[w]}</h2>{xs.map((x) => <button type="button" class="line" key={x.id} onClick={() => go({ name: 'class', slotId: x.id, weekly: true })}><b>{s.subjects.find((y) => y.id === x.subjectId)?.code} <small>{KIND[x.kind]}</small></b><span>{x.guess && <em class="tag">Check</em>}{clock(x.start)} to {clock(x.end)}</span></button>)}</section>; })}
      <Big kind="soft" onClick={() => go({ name: 'class', weekly: true })}>Add a weekly class</Big>
    </Page>
  );
}

export function Settings() {
  const { s } = useApp(), g = s.settings, u = s.setup!;
  const set = (p: Partial<typeof g>) => update((x) => ({ ...x, settings: { ...x.settings, ...p } }));
  const pick = useRef<HTMLInputElement>(null);
  const [incoming, setIncoming] = useState<ReturnType<typeof fromBackup> | null>(null);
  const read = async (f?: File) => { if (!f) return; try { setIncoming(fromBackup(await f.text())); } catch { toast('That file isn’t a backup from this app.'); } };
  const Row = ({ t, v, on }: { t: string; v?: string; on: () => void }) => <button type="button" onClick={on}><b>{t}</b><span>{v}<Icon n="chev" s={16} /></span></button>;
  return (
    <Page>
      <h1>Settings</h1>
      <section><h2>Classes</h2><div class="group"><Row t="Timetable" v={`${u.program}, sem ${u.semester}`} on={() => go({ name: 'timetable' })} /><Row t="Attendance so far" on={() => go({ name: 'totals' })} />
        <div class="slider in"><div><span><b>Target</b> <small>for each class type</small></span><strong>{g.target}%</strong></div><input type="range" aria-label="Target" min={50} max={95} step={5} value={g.target} onInput={(e) => set({ target: +e.currentTarget.value })} /></div></div></section>
      <section><h2>Vibe</h2><div class="group"><div class="in"><Switch on={g.jokes} onChange={(jokes) => set({ jokes })} title="Jokes and slang" /></div><div class="in look"><b>Appearance</b><Pills label="Appearance" cols={3} options={[{ v: 'auto', t: 'Auto' }, { v: 'light', t: 'Light' }, { v: 'dark', t: 'Dark' }]} value={g.look} onPick={(look) => set({ look })} /></div></div></section>
      <section><h2>Your data</h2><div class="group">
        <Row t="Save a backup file" on={() => shareFile(new File([toBackup(s)], `attendance-backup-${getNow().date}.json`, { type: 'application/json' }))} />
        <Row t="Restore from a file" on={() => pick.current?.click()} /><Row t="Start a new semester" on={() => go({ name: 'setup' })} /></div>
        <input ref={pick} type="file" accept=".json,application/json" hidden onChange={(e) => { read(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} /></section>
      {incoming && <div class="danger"><b>Replace everything with this backup?</b><p>{incoming.setup ? `${incoming.setup.program}, semester ${incoming.setup.semester}, ` : ''}{incoming.subjects.length} subjects and {Object.keys(incoming.marks).length} marked classes. What’s in the app now will be replaced.</p><button type="button" onClick={() => { const before = getState(); update(() => incoming); setIncoming(null); toast('Backup restored.', () => update(() => before)); }}>Replace with backup</button><button type="button" class="plain" onClick={() => setIncoming(null)}>Cancel</button></div>}
      <p class="mute small">No account, no ads, nothing sent anywhere. Deleting the app deletes your data, so back it up first.</p>
    </Page>
  );
}
