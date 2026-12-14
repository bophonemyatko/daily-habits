/* Offline cache for Daily Habits. Used only by the offline app (outside Claude): it saves every
   file on the first visit, then serves them from the device, so the app opens with no connection.
   A new version of the app has a new VERSION; the phone fetches it on the next visit while online. */
// FILES-START (written by tools/precache.js)
const VERSION = 'e1a5a5a426cf';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'css/base.css',
  'css/forms.css',
  'css/gym-sleep.css',
  'css/layout.css',
  'css/motion.css',
  'css/outings.css',
  'css/shell.css',
  'css/theme-night-paper.css',
  'css/today-extras.css',
  'css/today.css',
  'css/tokens.css',
  'css/trends.css',
  'js/app/actions.js',
  'js/app/banner.js',
  'js/app/events.js',
  'js/app/offline.js',
  'js/app/render.js',
  'js/app/router.js',
  'js/data/backup.js',
  'js/data/load.js',
  'js/data/save.js',
  'js/data/state.js',
  'js/data/store.js',
  'js/data/stores/claude.js',
  'js/data/stores/idb.js',
  'js/data/stores/local.js',
  'js/dev/demo.js',
  'js/domain/backup-file.js',
  'js/domain/backup-folder.js',
  'js/domain/dates.js',
  'js/domain/gym.js',
  'js/domain/habits.js',
  'js/domain/migrations.js',
  'js/domain/numbers.js',
  'js/domain/outings.js',
  'js/domain/quran.js',
  'js/domain/sleep.js',
  'js/domain/streaks.js',
  'js/domain/types.js',
  'js/features/device-data.js',
  'js/features/habits.js',
  'js/features/outings.js',
  'js/features/sheets.js',
  'js/features/today.js',
  'js/features/trends.js',
  'js/main.js',
  'js/ui/charts.js',
  'js/ui/colors.js',
  'js/ui/dom.js',
  'js/ui/icons.js',
  'js/ui/motion.js',
  'js/ui/rings.js',
  'js/ui/toast.js'
];
// FILES-END
const CACHE = 'daily-habits-' + VERSION;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(FILES.map(file => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('daily-habits-') && key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    // Opening the app (any address inside it, e.g. with ?demo) gets the cached page.
    if (request.mode === 'navigate') {
      const page = await cache.match('index.html');
      if (page) return page;
    }
    return fetch(request);
  })());
});
