// Service worker: zapisuje pliki aplikacji na urządzeniu, żeby działała bez internetu.
//
// WAŻNE dla każdej zmiany w plikach aplikacji: podbij VERSION poniżej.
// Dzięki temu telefon pobierze nową wersję i pokaże „Dostępna nowa wersja: odśwież”.
// Dodając nowy plik, dopisz go też do listy ASSETS.

const VERSION = '10';
const CACHE = `planer-v${VERSION}`;

const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/styles.css',
  'js/app.js',
  'js/backup.js',
  'js/data.js',
  'js/dates.js',
  'js/dnd.js',
  'js/seed.js',
  'js/state.js',
  'js/store.js',
  'js/theme.js',
  'js/ui.js',
  'js/views/baskets.js',
  'js/views/day.js',
  'js/views/drawer.js',
  'js/views/item-sheets.js',
  'js/views/plan-common.js',
  'js/views/settings.js',
  'js/views/week.js',
  'vendor/sortable.min.js',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
];

// Na lokalnym komputerze (podczas pracy nad kodem) najpierw pytamy serwer,
// żeby zawsze było widać najnowsze zmiany. Po publikacji najpierw bierzemy z pamięci (szybko, offline).
const IS_LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(self.location.hostname);

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
  // Nie przełączamy się od razu — czekamy, aż użytkownik stuknie „Odśwież”.
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('planer-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // aplikacja i tak nie łączy się z innymi serwerami

  const isPage = request.mode === 'navigate';
  event.respondWith(IS_LOCAL ? networkFirst(request, isPage) : cacheFirst(request, isPage));
});

async function cacheFirst(request, isPage) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(isPage ? 'index.html' : request, { ignoreSearch: true });
  if (cached) return cached;
  try {
    return await fetch(request);
  } catch {
    return (await cache.match('index.html')) || Response.error();
  }
}

async function networkFirst(request, isPage) {
  const cache = await caches.open(CACHE);
  try {
    // Zapytania o stronę (navigate) nie mogą dostać dodatkowych opcji — dlatego dla nich sam adres.
    const fresh = await fetch(isPage ? request.url : request, { cache: 'no-store' });
    if (fresh.ok) cache.put(isPage ? 'index.html' : request, fresh.clone());
    return fresh;
  } catch {
    const cached = await cache.match(isPage ? 'index.html' : request, { ignoreSearch: true });
    return cached || Response.error();
  }
}
