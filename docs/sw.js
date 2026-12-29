// Keeps the whole app on the phone, so it opens with no internet. The build fills in the version and the file list.
const CACHE = 'attendance-app-72ed5e6585f1';
const FILES = ["./assets/figtree-extra-wght-normal-C_w914Rl.woff2","./assets/figtree-latin-ext-wght-normal-Bvw4GXKz.woff2","./assets/figtree-latin-wght-normal-BotCrtXF.woff2","./assets/gabarito-extra-wght-normal-CnmPR7Oh.woff2","./assets/gabarito-latin-ext-wght-normal-M0s4hi9V.woff2","./assets/gabarito-latin-wght-normal-CvFBG7FT.woff2","./assets/index-DueaMgxq.css","./assets/index-mEysc8NA.js","./icon-180.png","./icon-192.png","./icon-512.png","./icon.svg","./","./manifest.webmanifest"];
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
