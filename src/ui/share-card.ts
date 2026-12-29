import { label } from '../core/copy';
import type { Derived } from '../core/derive';
import { pctText } from '../core/maths';
import type { State } from '../core/types';
import { FACES, HEAD } from './kit';

/** Draws the "My attendance, exposed" card as a picture. */
export async function drawCard(s: State, d: Derived): Promise<Blob> {
  const W = 1080, H = 1500, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!, j = s.settings.jokes;
  await Promise.all(['800 96px Gabarito Variable', '500 44px Figtree Variable'].map((f) => document.fonts.load(f)));
  const head = (px: number, w = 800) => { g.font = `${w} ${px}px "Gabarito Variable", sans-serif`; };
  const body = (px: number, w = 500) => { g.font = `${w} ${px}px "Figtree Variable", sans-serif`; };
  g.fillStyle = '#2b3cff'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff'; head(92);
  (j ? ['My attendance,', 'exposed'] : ['My', 'attendance']).forEach((t, i) => g.fillText(t, 80, 170 + i * 100));
  const face = new Image();
  const mood = d.comps.some((x) => x.held && !x.ok) ? 'worry' : 'chill';
  face.src = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="230" height="230" viewBox="0 0 100 100"><path d="${HEAD}" fill="#ffcb3d"/>${FACES[mood]}</svg>`)}`;
  await face.decode(); g.drawImage(face, W - 310, 80, 230, 230);
  g.fillStyle = '#ffcb3d'; head(400); g.fillText(pctText(d.attended, d.held), 60, 720);
  g.fillStyle = '#fff'; body(50); g.fillText(`${d.attended} of ${d.held} classes.${j ? ' Yes, I counted.' : ''}`, 80, 820);
  const held = d.comps.filter((x) => x.held), by = (f: (x: (typeof held)[0]) => number) => held.reduce((a, b) => (f(b) > f(a) ? b : a));
  const best = by((x) => x.attended / x.held), worst = by((x) => -x.attended / x.held), run = by((x) => x.streak);
  const t = (x: typeof best) => pctText(x.attended, x.held, x.target);
  const facts: [string, string, string][] = [
    [j ? 'Most loyal to' : 'Best', label(best), t(best)], [j ? (worst.ok ? 'Least loyal to' : 'On thin ice') : 'Lowest', label(worst), t(worst)],
    ['Longest streak now', label(run), String(run.streak)], [j ? 'Skips in the bank' : 'Classes you can skip', 'All subjects', String(held.reduce((n, x) => n + x.skip, 0))],
  ];
  facts.forEach(([a, b, v], i) => {
    const y = 960 + i * 130;
    g.fillStyle = '#6a77ff'; g.fillRect(80, y - 78, W - 160, 3);
    g.fillStyle = '#fff'; g.textAlign = 'left'; body(44); g.fillText(a, 80, y);
    g.textAlign = 'right'; head(58, 700); g.fillStyle = '#ffcb3d'; g.fillText(v, W - 80, y);
    const w = g.measureText(v).width; g.fillStyle = '#fff'; g.fillText(b, W - 100 - w, y); g.textAlign = 'left';
  });
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/png'));
}
