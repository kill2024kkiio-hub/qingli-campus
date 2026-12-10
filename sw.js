const CACHE_NAME = 'qingli-campus-v1.2.14';
const ASSETS = [
  './',
  './index.html',
  './app.html',
  './legal.html',
  './styles.css',
  './app.js',
  './importers.js',
  './tools.js',
  './games.js',
  './manifest.webmanifest',
  './assets/icon-campus.png',
  './assets/apple-touch-icon.png',
  './assets/qq-group-avatar.jpg',
  './assets/donate_alipay.jpg',
  './assets/donate_wechat.jpg',
  './assets/pet/cat_relax.png',
  './assets/pet/cat_study.png',
  './assets/pet/cat_happy.png',
  './assets/pet/cat_sleep.png',
  './assets/wallpapers/wall_ice_mist.jpg',
  './assets/wallpapers/wall_sakura_campus.jpg',
  './assets/wallpapers/wall_aurora_glass.jpg',
  './assets/wallpapers/wall_warm_desk.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Network-first for HTML/JS/CSS so updates apply immediately while staying offline-capable
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(event.request)
        .then((resp) => {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clone)).catch(() => {});
          return resp;
        })
        .catch(() => caches.match(event.request))
    );
  }
});
