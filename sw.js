'use strict';
/* Service worker de Clipo: permite instalarlo como app y abrirlo sin internet.
   Siempre intenta la red primero (así las actualizaciones llegan al momento)
   y solo usa la copia guardada si no hay conexión. */

const CACHE = 'clipo-v1';
const CORE = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/state.js', 'js/media.js', 'js/player.js', 'js/timeline.js', 'js/inspector.js',
  'js/pitch.js', 'js/pitch-worker.js', 'js/recorder.js', 'js/sounds.js', 'js/library.js', 'js/tour.js',
  'js/storage.js', 'js/mp4fix.js', 'js/gif.js', 'js/export.js', 'js/i18n.js', 'js/main.js',
  'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
