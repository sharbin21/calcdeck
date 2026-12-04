const scope = new URL(self.registration.scope);
const cachePrefix = 'calcdeck:' + scope.pathname + ':';
const cacheName = cachePrefix + 'v1';
const appShell = new URL('index.html', scope).href;
const assets = [
  appShell,
  ...['manifest.webmanifest', 'icon-192.png', 'icon-512.png'].map(file => new URL(file, scope).href)
];
const navigationPaths = new Set([scope.pathname, new URL(appShell).pathname]);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(assets.map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(cachePrefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== scope.origin) return;

  if (event.request.mode === 'navigate' && navigationPaths.has(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      try {
        return await fetch(event.request);
      } catch {
        return await cache.match(appShell) || Response.error();
      }
    })());
  } else if (assets.includes(url.href)) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      return await cache.match(event.request) || fetch(event.request);
    })());
  }
});
