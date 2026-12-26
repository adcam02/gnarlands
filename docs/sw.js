// Hands out pieces of the game that are already on this device. The page itself is always asked for afresh, so that an old page never meets a new game.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).catch(() => fetch(e.request))); return; }
  if (!/\/p\/\w+\.bin$/.test(u.pathname) || e.request.headers.get('x-piece')) return; // (pieces.js has looked in the box already; sent on from here, a question it drops would go on hanging)
  const plain = u.origin + u.pathname;
  e.respondWith((async () => {
    const box = await caches.open('gnarlands').catch(() => null); let r = box && await box.match(plain);
    return r || fetch(e.request);
  })());
});
