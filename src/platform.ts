// The only file that touches the phone or browser: saving, sharing and files.
const KEY = 'bunkmate';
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
