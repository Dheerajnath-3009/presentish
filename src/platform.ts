// The only file that touches the phone or browser: saving, sharing and files.
const KEY = 'attendance';
export const load = () => localStorage.getItem(KEY);
export function save(text: string, suffix = ''): boolean {
  try { localStorage.setItem(suffix ? `${KEY}-${suffix}` : KEY, text); return true; } catch { return false; }
}
function download(file: File) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
/** Opens the share sheet, or downloads where there is none. False when the person closed it. */
export async function shareFile(file: File): Promise<boolean> {
  if (!navigator.canShare?.({ files: [file] })) { download(file); return true; }
  try { await navigator.share({ files: [file] }); return true; }
  catch (e) { if ((e as Error).name === 'AbortError') return false; download(file); return true; }
}
export async function shareText(text: string): Promise<'shared' | 'copied' | 'closed'> {
  if (navigator.share) {
    try { await navigator.share({ text }); return 'shared'; }
    catch (e) { if ((e as Error).name === 'AbortError') return 'closed'; }
  }
  await navigator.clipboard.writeText(text);
  return 'copied';
}

const nav = navigator as Navigator & { standalone?: boolean };
/** Opened from its Home Screen icon, not in a browser tab. */
export const installed = nav.standalone === true || matchMedia('(display-mode: standalone)').matches;
export const isIPhone = /iPhone|iPad|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);
/** Keeps the app on the phone for offline use, and asks the phone not to clear the saved attendance. */
export function goOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in nav)) return;
  nav.serviceWorker.register('./sw.js').then((r) => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
  // A new version that arrives just as the app opens is shown right away, unless something is being typed.
  if (nav.serviceWorker.controller) nav.serviceWorker.addEventListener('controllerchange', () => { if (performance.now() < 10000 && !document.querySelector('.over')) location.reload(); }, { once: true });
  if (installed) nav.storage?.persist?.().catch(() => {});
}
/** Colours the strip behind the clock and battery to match the top of the screen. */
export function tintStatusBar(color: string) {
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', color);
  document.body.style.background = color;
}
