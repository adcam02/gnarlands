// Hands out pieces of the game that are already on this device, also when the game needs one at once (pieces.js puts them there).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => { if (/\/p\/\w+\.bin$/.test(new URL(e.request.url).pathname)) e.respondWith(caches.open('gnarlands').then(c => c.match(e.request.url)).then(r => r || fetch(e.request))); });
