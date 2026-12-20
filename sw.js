/* Raspberry service worker — cache the shell, never cache API calls */
const CACHE = 'raspberry-v1';
const ASSETS = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg',
  'assets/art/echoes-of-the-void.svg', 'assets/art/param-bilambkari.svg',
  'assets/art/kalo-goyenda.svg', 'assets/art/bloom.svg',
  'assets/art/neon-mind.svg', 'assets/art/capricorn.svg'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request))
  );
});
