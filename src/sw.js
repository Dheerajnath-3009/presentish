// Keeps the whole app on the phone, so it opens with no internet. The build fills in the version and the file list.
const CACHE = 'attendance-app-__VERSION__';
const FILES = ['__FILES__'];
self.addEventListener('install', (e) => {
  // All files or none: a half-downloaded update never replaces a working version.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('attendance-app-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(r.mode === 'navigate' ? './' : r, { ignoreSearch: true })).then((hit) => hit ?? fetch(r)));
});
