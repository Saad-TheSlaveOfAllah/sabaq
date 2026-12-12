/* Sabaq service worker: cache the app and the Quran so it works offline after the first visit. */
const CACHE = 'sabaq-v4';
const CORE = ['./', 'index.html', 'css/styles.css', 'js/core.js', 'js/quran.js', 'js/qmcp.js', 'js/recite.js', 'js/store.js', 'js/partner.js', 'js/content.js', 'js/tajweed.js', 'js/app.js',
  'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png', 'favicon.ico',
  'fonts/AlQalam.woff2', 'fonts/AmiriQuran.woff2', 'fonts/Jameel.woff2', 'fonts/GilroyXB.woff2', 'fonts/GilroyLight.woff2', 'fonts/Montserrat.woff2', 'fonts/MontserratItalic.woff2',
  'fonts/Bebas.woff2', 'fonts/Akira.woff2', 'fonts/LustScript.woff2', 'fonts/Manstein.woff2', 'fonts/AestheticRomance.woff2', 'fonts/ForeverFreedom.woff2', 'data/quran.json', 'data/tajweed.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request).then(hit => {
    const net = fetch(e.request).then(r => { if (r.ok) caches.open(CACHE).then(c => c.put(e.request, r.clone())); return r; }).catch(() => hit);
    return hit || net;
  }));
});
