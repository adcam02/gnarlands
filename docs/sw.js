// Hands out pieces of the game that are already on this device. The page itself is always asked for afresh, so that an old page never meets a new game.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).catch(() => fetch(e.request))); return; }
  if (!/\/p\/\w+\.bin$/.test(u.pathname)) return;
  const plain = u.origin + u.pathname;
  e.respondWith((async () => {
    const box = await caches.open('gnarlands').catch(() => null); let r = box && await box.match(plain);
    return r || fetch(e.request);
  })());
});
