/* 한 번 열면 그다음부터는 인터넷 없이도 된다. 파일을 고치면 tools/stamp.js가 VERSION을 바꾼다 */
const VERSION = 'c164165394';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'js/engine.js', 'js/levels.js', 'js/i18n.js', 'js/art.js', 'js/board.js', 'js/game.js', 'js/audio.js', 'js/store.js', 'js/ads.config.js', 'js/ads.js', 'js/shop.config.js', 'js/shop.js', 'js/app.js', 'assets/serif.woff2', 'assets/sans-500.woff2', 'assets/sans-700.woff2', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/icon-maskable-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open('mongletang-' + VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('mongletang-') && k !== 'mongletang-' + VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open('mongletang-' + VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(hit => hit || fetch(e.request)));
});
