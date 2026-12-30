import { describe, expect, it } from 'vitest';
import * as A from '../src/core/actions';
import { fromBackup, readState, toBackup } from '../src/core/backup';
import { aheadLine, planVerdict, reminders, shareText, subjectHero, todayHero, verdict } from '../src/core/copy';
import { addDays, clock, clock12, dow, longDate, mondayOf } from '../src/core/date';
import { derive, planOf } from '../src/core/derive';
import { canMissByEnd, canSkip, mustAttend, ok, pctText } from '../src/core/maths';
import fixture from './fixture.json';
import { emptyState, type State } from '../src/core/types';

const tpl = fixture as unknown as A.Template; // one of last semester's timetables
const start = (): State => { const s = A.startSemester(emptyState(), tpl); return { ...s, setup: { ...s.setup!, start: '2026-07-27', end: '2026-11-20' } }; };
const at = (date: string, time = '11:30') => ({ date, time });
const wed = at('2026-10-07');
// The numbers drawn in the round 2 design, typed in as totals up to 7 October.
const T = { 's-COA|L': [23, 28], 's-COA|P': [9, 10], 's-DBS|L': [23, 30], 's-DBS|P': [9, 10], 's-DAA|L': [19, 28], 's-DAA|P': [7, 9], 's-PPL|L': [23, 29], 's-DS|L': [23, 29], 's-DS|T': [8, 10], 's-ICEMV|L': [16, 20] };
function design() {
  let s = A.setTotals(start(), '2026-10-07', Object.fromEntries(Object.entries(T).map(([k, [attended, held]]) => [k, { attended, held }])));
  const day = derive(s, wed).byDate.get('2026-10-07')!;
  s = A.mark(s, day[0].key, 'P'); s = A.mark(s, day[1].key, 'P'); s = A.mark(s, day[2].key, 'C');
  return s;
}
const comp = (s: State, k: string, now = wed) => derive(s, now).comps.find((c) => c.key === k)!;

describe('maths', () => {
  it('agrees with counting one class at a time', () => {
    for (const t of [50, 60, 75, 80, 95]) for (let h = 1; h <= 60; h++) for (let a = 0; a <= h; a++) {
      let skip = 0; while (ok(a, h + skip + 1, t)) skip++;
      let need = 0; while (!ok(a + need, h + need, t)) need++;
      expect(canSkip(a, h, t)).toBe(ok(a, h, t) ? skip : 0);
      expect(mustAttend(a, h, t)).toBe(need);
      for (const left of [0, 1, 7, 19]) {
        let miss = -1; for (let m = 0; m <= left; m++) if (ok(a + left - m, h + left, t)) miss = m;
        const got = canMissByEnd(a, h, left, t);
        expect(got < 0 ? -1 : Math.min(got, left)).toBe(miss);
      }
    }
  });
  it('never rounds up to the target', () => {
    expect(pctText(149, 199, 75)).toBe('74%'); // 74.87
    expect(pctText(24, 32, 75)).toBe('75%');
    expect(pctText(0, 0, 75)).toBe('None yet');
  });
});
describe('dates', () => {
  it('works across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01'); expect(dow('2026-10-07')).toBe(3);
    expect(mondayOf('2026-10-11')).toBe('2026-10-05'); expect(longDate('2026-10-07')).toBe('Wednesday, 7 October');
    expect(clock('12:00')).toBe('12:00'); expect(clock('15:00')).toBe('3:00'); expect(clock12('00:05')).toBe('12:05 AM');
  });
});
describe('the round 2 design numbers', () => {
  const s = design(), d = derive(s, wed);
  it('lists the day', () => expect(d.byDate.get('2026-10-07')!.map((i) => i.subject.code + i.kind)).toEqual(['COAL', 'DBSL', 'DAAL', 'PPLL', 'COAP']));
  it('gives each class type its own numbers', () => {
    expect(d.comps.map((c) => [c.key.slice(2), pctText(c.attended, c.held, 75), verdict(c).text])).toEqual([
      ['COA|L', '83%', 'Can skip 3'], ['COA|P', '90%', 'Can skip 2'], ['DBS|L', '77%', 'Can skip 1'], ['DBS|P', '90%', 'Can skip 2'],
      ['DAA|L', '68%', 'Attend next 8'], ['DAA|P', '78%', 'No skips left'], ['PPL|L', '79%', 'Can skip 1'], ['DS|L', '79%', 'Can skip 1'],
      ['DS|T', '80%', 'No skips left'], ['ICEMV|L', '80%', 'Can skip 1']]);
    expect([d.attended, d.held]).toEqual([162, 205]);
  });
  it('finds the way back for DAA', () => {
    const c = comp(s, 's-DAA|L');
    expect(c.backOn).toBe('2026-10-26'); expect(c.upcoming.length).toBe(19); expect(c.canMiss).toBe(2);
    expect(comp(s, 's-DAA|P').upcoming.length).toBe(7); expect(comp(s, 's-DAA|P').canMiss).toBe(2);
    expect(subjectHero(s, d.comps.filter((x) => x.subject.code === 'DAA')).bold).toBe('Attend the next 8 lectures');
  });
  it('writes the headline', () => {
    expect(todayHero(s, d, wed, wed.date)).toMatchObject({ title: 'Skip PPL at 12, no cap', sub: 'You get one. Then it’s giving 74%.', mood: 'chill' });
    expect(todayHero({ ...s, settings: { ...s.settings, jokes: false } }, d, wed, wed.date).title).toBe('You can skip PPL at 12');
  });
  it('plans a skip without touching the real numbers', () => {
    const keys = ['2026-10-08', '2026-10-09'].flatMap((x) => d.byDate.get(x)!.map((i) => i.key));
    const t = A.plan(s, keys, 'A'), e = derive(t, wed), p = planOf(e, '2026-10-09');
    expect([e.attended, e.held]).toEqual([d.attended, d.held]); expect(e.comps.map((c) => c.attended)).toEqual(d.comps.map((c) => c.attended));
    expect([p.attended, p.held]).toEqual([164, 215]);
    expect(p.rows.map((r) => [r.comp.key.slice(2), pctText(r.attended, r.held, 75)])).toEqual(expect.arrayContaining([['DBS|L', '75%'], ['COA|L', '80%']]));
    expect(todayHero(t, e, wed, '2026-10-09').sub).toBe(planVerdict(t, p.rows).sub);
  });
  it('agrees with marking the same classes for real once the days have passed', () => {
    let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 40; n++) {
      let t = s;
      const coming = derive(t, wed).items.filter((i) => i.date > wed.date && i.date <= '2026-10-23');
      for (const i of coming) { const x = rnd(); if (x < 0.5) t = A.plan(t, [i.key], x < 0.25 ? 'A' : x < 0.4 ? 'P' : 'C'); }
      const e = derive(t, wed), last = '2026-10-23';
      let real = t;
      // Today's classes still to come, and everything with no plan, count as attended.
      for (const i of e.items) if (i.date >= wed.date && i.date <= last && !i.status && !i.inTotals && (i.date > wed.date || i.end > wed.time)) real = A.mark(real, i.key, i.plan ?? 'P');
      const f = derive(real, at('2026-10-24', '08:00')), p = planOf(e, last);
      expect([p.attended, p.held]).toEqual([f.attended, f.held]);
      for (const c of e.comps) { const z = c.items.filter((i) => i.date <= last && e.ahead.has(i.key)).at(-1); if (z) { const q = e.ahead.get(z.key)!, g = f.comps.find((y) => y.key === c.key)!; expect([q.a1, q.h1]).toEqual([g.attended, g.held]); } }
    }
  });
  it('carries tomorrow over to the next class, and asks once the day comes', () => {
    const dbs = d.items.filter((i) => i.subject.code === 'DBS' && i.kind === 'L' && i.date > wed.date).slice(0, 2);
    const t = A.plan(s, [dbs[0].key], 'A'), e = derive(t, wed), x = e.ahead.get(dbs[0].key)!, y = e.ahead.get(dbs[1].key)!;
    expect([y.a0, y.h0]).toEqual([x.a1, x.h1]); expect(aheadLine(e, e.items.find((i) => i.key === dbs[0].key)!).text).toMatch(/^\d+% now, \d+% after this$/);
    const later = derive(t, at(dbs[0].date, '23:00')), i = later.items.find((z) => z.key === dbs[0].key)!;
    expect([i.status, i.plan]).toEqual([null, 'A']); expect(later.unmarked).toContain(i);
    const done = A.confirmPlans(t, [i.key]); expect(done.marks[i.key]).toBe('A'); expect(done.plans).toEqual({});
  });
  it('keeps plans through edits and backups, and opens backups from before plans', () => {
    const i = d.items.find((z) => z.date > wed.date && z.slotId)!, t = A.plan(s, [i.key], 'A');
    expect(Object.values(A.editFrom(t, i.slotId!, i.date, { subjectId: i.subject.id, kind: i.kind, day: dow(i.date), start: '08:00', end: '08:55' }).plans)).toEqual(['A']);
    expect(Object.values(A.editOnce(t, i.slotId!, i.date, { subjectId: i.subject.id, kind: i.kind, date: i.date, start: '08:00', end: '08:55' }).plans)).toEqual(['A']);
    expect(A.deleteSubject(t, i.subject.id).plans).toEqual({}); expect(fromBackup(toBackup(t))).toEqual(t);
    const { plans: _, ...before } = s; expect(readState(JSON.parse(JSON.stringify(before))).plans).toEqual({});
  });
  it('shares as text', () => expect(shareText(s, d)).toContain('DAA Lecture: 68% (19/28), attend next 8'));
});
describe('changing things', () => {
  it('ignores cancelled classes and holidays, and undoes a holiday', () => {
    let s = design();
    const before = comp(s, 's-COA|L');
    s = A.setHoliday(s, '2026-10-07', '');
    expect(comp(s, 's-COA|L').held).toBe(before.held - 1);
    s = A.setHoliday(s, '2026-10-07', null);
    expect(comp(s, 's-COA|L').held).toBe(before.held);
  });
  it('does not count marks from before the totals twice', () => {
    let s = start();
    for (const i of derive(s, wed).byDate.get('2026-10-05')!) s = A.mark(s, i.key, 'P');
    expect(derive(s, wed).held).toBe(5);
    s = A.setTotals(s, '2026-10-07', { 's-COA|L': { attended: 10, held: 12 } });
    expect(derive(s, wed).held).toBe(12); expect(derive(s, wed).unmarked.every((i) => i.date >= '2026-10-07')).toBe(true);
    expect(A.setTotals(s, 'x', { 's-COA|L': { attended: 0, held: 0 } }).base).toBeNull();
  });
  it('counts a streak past cancelled classes and stops at an absence', () => {
    let s = start();
    const it = derive(s, wed).comps.find((c) => c.key === 's-COA|L')!.items;
    (['A', 'P', 'P', 'C', 'P'] as const).forEach((m, n) => { s = A.mark(s, it[n].key, m); });
    expect(comp(s, 's-COA|L').streak).toBe(3);
  });
  it('moves one class only', () => {
    let s = design();
    const i = derive(s, wed).byDate.get('2026-10-07')![0];
    s = A.editOnce(s, i.slotId!, i.date, { subjectId: i.subject.id, kind: 'L', date: '2026-10-07', start: '08:00', end: '09:00' });
    const d = derive(s, wed);
    expect(d.byDate.get('2026-10-07')![0]).toMatchObject({ start: '08:00', status: 'P' });
    expect(d.byDate.get('2026-10-07')!.length).toBe(5); expect(d.byDate.get('2026-10-14')![0].start).toBe('09:00');
  });
  it('changes a weekly class from a date on and keeps the past', () => {
    let s = start();
    const all = derive(s, wed).items.filter((i) => i.subject.code === 'PPL' && dow(i.date) === 3);
    s = A.mark(s, all[0].key, 'P'); s = A.mark(s, all[10].key, 'A');
    s = A.editFrom(s, all[0].slotId!, '2026-10-07', { subjectId: 's-PPL', kind: 'L', day: 3, start: '13:00', end: '14:00' });
    const now = derive(s, wed).items.filter((i) => i.subject.code === 'PPL' && dow(i.date) === 3);
    expect(now.length).toBe(all.length); expect(now[0]).toMatchObject({ start: '12:00', status: 'P' }); expect(now[10]).toMatchObject({ date: '2026-10-07', start: '13:00', status: 'A' });
    s = A.editFrom(s, now[10].slotId!, '2026-10-14', null);
    expect(derive(s, wed).items.filter((i) => i.subject.code === 'PPL' && dow(i.date) === 3).length).toBe(11);
  });
  it('deletes a subject with everything in it', () => {
    const s = A.deleteSubject(design(), 's-DAA');
    expect(derive(s, wed).items.some((i) => i.subject.code === 'DAA')).toBe(false); expect(s.base!.totals['s-DAA|L']).toBeUndefined();
    expect(Object.keys(s.marks).length).toBe(2);
  });
  it('says so when the target is out of reach', () => {
    const s = A.setTotals(start(), '2026-11-18', { 's-PPL|L': { attended: 10, held: 40 } });
    const c = comp(s, 's-PPL|L', at('2026-11-18', '08:00'));
    expect(verdict(c).text).toBe('Out of reach'); expect(c.canMiss).toBeLessThan(0); expect(c.backOn).toBeNull();
    expect(subjectHero(s, [c]).title).toBe('It’s cooked');
  });
});
describe('backup', () => {
  it('comes back identical', () => { const s = A.addExtra(design(), { subjectId: 's-DS', kind: 'T', date: '2026-10-10', start: '10:00', end: '11:00' }); expect(fromBackup(toBackup(s))).toEqual(s); });
  it('refuses broken files', () => {
    for (const bad of ['', '{}', '[]', '{"app":"attendance-tracker"}', '{"app":"attendance-tracker","state":{"v":1}}', toBackup(design()).replace('"attended":23', '"attended":99'), toBackup(design()).replace('2026-11-20', '9999-01-01')]) expect(() => fromBackup(bad)).toThrow();
  });
});
describe('reminders', () => {
  const on = (s: State) => ({ ...s, settings: { ...s.settings, daily: true, warn: true } });
  it('stays under the iPhone limit and in the future', () => {
    const r = reminders(on(design()), derive(design(), wed), wed);
    expect(r.length).toBeLessThanOrEqual(60); expect(r.every((x) => x.at > new Date(2026, 9, 7, 11, 30))).toBe(true);
    expect(r.find((x) => x.title === 'Did you go or nah?')).toMatchObject({ body: 'PPL and COA lab still need marking.', at: new Date(2026, 9, 7, 18) });
    expect(r.find((x) => x.title.startsWith('DAA lecture'))).toMatchObject({ title: 'DAA lecture is on thin ice', at: new Date(2026, 9, 9, 10, 30) });
  });
  it('skips holidays and finished days', () => {
    const s = on(A.setHoliday(design(), '2026-10-07', ''));
    expect(reminders(s, derive(s, wed), wed)[0].at.getDate()).toBe(8);
  });
});
describe('every shipped timetable', () => {
  it('loads with sane classes', () => {
    for (const t of A.timetables.templates) {
      const s = A.startSemester(emptyState(), t), d = derive(s, at(A.timetables.start, '07:00'));
      expect(d.items.length).toBeGreaterThan(45); expect(s.slots.every((x) => x.start < x.end && s.subjects.some((u) => u.id === x.subjectId))).toBe(true);
      expect(fromBackup(toBackup(s))).toEqual(s);
    }
  });
});

describe('the even semester 2026-27 timetable', () => {
  const of = (sem: number, prog: string) => A.startSemester(emptyState(), A.timetables.templates.find((t) => t.semester === sem && t.program === prog)!);
  const day = (s: State, date: string) => derive(s, at(A.timetables.start, '07:00')).byDate.get(date)?.map((i) => `${i.subject.code} ${i.kind} ${i.start}-${i.end}${i.guess ? '?' : ''}`);
  it('matches the PDF where checked by eye', () => {
    expect(day(of(2, 'BCS'), '2026-12-31')).toEqual(['HWS L 11:00-11:55', 'EES L 12:00-12:55']);
    expect(day(of(4, 'IMT'), '2027-01-01')).toEqual(['TOC L 09:00-09:55', 'OS L 10:00-10:55', 'GT L 14:00-14:55', 'CN L 15:00-15:55', 'S&S L 16:00-16:55']);
    expect(day(of(4, 'BCS'), '2027-01-07')).toEqual(['CN P 09:00-10:55?', 'SE P 11:00-12:55?', 'E&I L 15:00-15:55']);
    expect(day(of(6, 'BEE'), '2027-01-04')).toEqual(['IOTA L 09:00-09:55', 'RFCD L 10:00-10:55', 'MES L 11:00-11:55', 'DC L 12:00-12:55', 'RFCD P 14:00-15:55', 'DTR L 16:00-16:55']);
    expect(day(of(10, 'IMT'), '2027-01-01')).toEqual(['DL L 15:00-15:55', 'DIS L 16:00-16:55']);
  });
  it('marks lab and tutorial times printed for one group only, never a lecture', () => {
    const s = of(4, 'BCS');
    expect(A.guesses(s, A.timetables.start).length).toBe(4);
    for (const t of A.timetables.templates) expect(A.guesses(of(t.semester, t.program), A.timetables.start).filter((x) => x.kind === 'L')).toEqual([]);
    expect(A.guesses(of(4, 'BEE'), A.timetables.start)).toEqual([]);
    expect(A.guesses(A.confirmTimes(s), A.timetables.start)).toEqual([]);
    expect(readState(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
  it('spots a phone that still has the test classes', () => {
    const s = of(4, 'BCS');
    expect(A.onTestClasses(s)).toBe(false);
    expect(A.onTestClasses({ ...s, setup: { ...s.setup!, tt: undefined } })).toBe(true);
    expect(A.onTestClasses(emptyState())).toBe(false);
  });
});
