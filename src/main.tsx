import { render } from 'preact';
import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import '@fontsource-variable/figtree/wght.css';
import '@fontsource-variable/gabarito/wght.css';
import './style.css';
import { boot, loadFailed, saveFailed, useApp } from './store';
import { Calendar, Plan, Subjects, TabBar, Today } from './ui/main-tabs';
import { ClassForm, Done, EditSubject, Holiday, Settings, Setup, Share, SubjectPage, Timetable, Totals } from './ui/pages';
import { Toasts } from './ui/kit';
import { back, useNav, type Route } from './ui/nav';
import { Install } from './ui/install';
import { onTestClasses } from './core/actions';
import { goOffline, installed, isIPhone, tintStatusBar } from './platform';

const Show = ({ r }: { r: Route }) => {
  switch (r.name) {
    case 'settings': return <Settings />;
    case 'setup': return <Setup again />;
    case 'totals': return <Totals first={r.first} />;
    case 'timetable': return <Timetable />;
    case 'share': return <Share />;
    case 'subject': return <SubjectPage id={r.id} />;
    case 'editSubject': return <EditSubject id={r.id} />;
    case 'class': return <ClassForm {...r} />;
    case 'done': return <Done date={r.date} />;
    case 'holiday': return <Holiday date={r.date} />;
  }
};
function tint() {
  const layer = [...document.querySelectorAll('.layer')].pop(), top = layer?.querySelector('.hero, .screen') as HTMLElement | null, css = getComputedStyle(document.documentElement);
  const v = (n: string) => css.getPropertyValue(n).trim(), is = (c: string) => !!top?.classList.contains(c) || !!top?.parentElement?.classList.contains(c);
  const head = layer?.querySelector('.hero'), on = (c: string) => !!head?.classList.contains(c);
  tintStatusBar(document.querySelector('.alarm') ? '#b83a00' : head ? (on('sunny') ? v('--yel') : on('orange') ? '#ff6a2b' : v('--hero')) : is('sunny') ? v('--yel') : is('blue') || is('setup') ? v('--hero') : v('--bg'));
}
function App() {
  const { s } = useApp(), { tab, stack, day } = useNav();
  const look = s.settings.look;
  useLayoutEffect(() => { if (look === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = look; }, [look]);
  // Swipe from the left edge to go back, like other iPhone apps.
  useEffect(() => {
    let x = -1, y = 0;
    const down = (e: TouchEvent) => { x = e.touches[0].clientX < 28 ? e.touches[0].clientX : -1; y = e.touches[0].clientY; };
    const up = (e: TouchEvent) => { const t = e.changedTouches[0]; if (x >= 0 && t.clientX - x > 80 && Math.abs(t.clientY - y) < 60 && stack.length) back(); };
    addEventListener('touchstart', down, { passive: true }); addEventListener('touchend', up);
    return () => { removeEventListener('touchstart', down); removeEventListener('touchend', up); };
  }, [stack.length]);
  useLayoutEffect(tint);
  const [browsing, setBrowsing] = useState(!!s.setup);
  if (isIPhone && !installed && !browsing) return <div class="layer setup"><Install onSkip={() => setBrowsing(true)} /></div>;
  if (!s.setup || onTestClasses(s)) return <div class="layer setup"><Setup real={!!s.setup} /></div>;
  const T = { today: <Today day={day} />, subjects: <Subjects />, plan: <Plan />, calendar: <Calendar /> }[tab];
  return <>
    <div class="layer" key={tab + (day ?? '')} inert={stack.length > 0}>{T}<TabBar on={tab} /></div>
    {stack.map((r, i) => <div class={`layer over r-${r.name}`} key={`${i}${JSON.stringify(r)}`} inert={i < stack.length - 1}><Show r={r} /></div>)}
  </>;
}
const Warnings = () => { useApp(); return loadFailed || saveFailed ? <div class="alarm" role="alert">{saveFailed ? 'Your phone is out of space, so changes are not being saved.' : 'Your saved attendance couldn’t be read. A copy was kept on this phone.'}</div> : null; };
boot();
goOffline();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', tint);
render(<><Warnings /><div class="stage"><App /><Toasts /></div></>, document.getElementById('app')!);
