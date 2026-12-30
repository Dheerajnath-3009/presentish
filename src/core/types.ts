export type Kind = 'L' | 'P' | 'T';
export type Status = 'P' | 'A' | 'C';
export const KINDS: Kind[] = ['L', 'P', 'T'];
export const KIND: Record<Kind, string> = { L: 'Lecture', P: 'Lab', T: 'Tutorial' };
export const kindMany = (k: Kind, n = 2) => KIND[k].toLowerCase() + (n === 1 ? '' : 's');

export interface Subject { id: string; code: string; name: string; target?: number }
/** A weekly class. `from` and `until` are inclusive; `ex` lists dates it was removed from. `guess`: this lab or tutorial is at another time for other batches, and nobody has confirmed it yet. */
export interface Slot { id: string; subjectId: string; kind: Kind; day: number; start: string; end: string; from?: string; until?: string; ex?: string[]; guess?: boolean }
export interface Extra { id: string; subjectId: string; kind: Kind; date: string; start: string; end: string }
export interface Total { attended: number; held: number }
export interface Settings {
  target: number; jokes: boolean; look: 'auto' | 'light' | 'dark';
  daily: boolean; dailyAt: string; warn: boolean; asked: boolean;
}
export interface State {
  v: 1;
  /** `tt` names the college timetable the classes came from. */
  setup: { program: string; semester: number; batch: string; start: string; end: string; tt?: string } | null;
  subjects: Subject[]; slots: Slot[]; extras: Extra[];
  marks: Record<string, Status>;
  /** What you mean to do on days still to come. Never counted; you confirm it once the class is over. */
  plans: Record<string, Status>;
  holidays: Record<string, string>;
  /** Typed-in totals. They cover every class before `before`; marks from that day on are added to them. */
  base: { before: string; totals: Record<string, Total> } | null;
  settings: Settings;
}
export const defaultSettings: Settings = { target: 75, jokes: true, look: 'auto', daily: false, dailyAt: '18:00', warn: false, asked: false };
export const emptyState = (): State => ({
  v: 1, setup: null, subjects: [], slots: [], extras: [], marks: {}, plans: {}, holidays: {}, base: null, settings: { ...defaultSettings },
});
export const compKey = (subjectId: string, kind: Kind) => `${subjectId}|${kind}`;
