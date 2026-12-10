/* Generated into dist/sw.js after each Expo export. Never register this template. */
const VERSION = '__BUILD_VERSION__';
const SHELL = /* SHELL_FILES */ [];
const STATIC_FILES = new Set(/* STATIC_FILES */ []);
const PREFIX = 'selaura-student-static-';
const CACHE = PREFIX + VERSION;

self.addEventListener('install', event => {
  // Installation is atomic: a failed bundle download leaves the old worker active.
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const versions = (await caches.keys()).filter(key => key.startsWith(PREFIX));
    // Keep one previous build for other open tabs that still run its JS.
    const previous = versions.filter(key => key !== CACHE).slice(-1);
    await Promise.all(versions.filter(key => key !== CACHE && !previous.includes(key)).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  // The app asks before activating an update, so forms/quizzes aren't reloaded mid-session.
  if (event.data?.type === 'ACTIVATE_UPDATE') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('authorization')) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        // Never store navigation URLs: OAuth query strings can contain credentials.
        return await fetch(request);
      } catch {
        return await (await caches.open(CACHE)).match('/index.html') || new Response('You are offline. Reconnect to open Selaura.', { status: 503, headers: { 'Content-Type': 'text/plain' } });
      }
    })());
    return;
  }

  // Only exact build assets are cached. API calls, uploads, attachments, signed
  // URLs, and anything with a query string always use the network.
  if (url.search || url.pathname === '/index.html') return;
  if (!STATIC_FILES.has(url.pathname)) {
    // An older open tab may still request its content-hashed build assets.
    // Serve only entries already cached by us; never add unknown URLs.
    if (!/^\/(assets|_expo\/static)\//.test(url.pathname)) return;
    event.respondWith((async () => {
      for (const name of (await caches.keys()).filter(key => key.startsWith(PREFIX))) {
        const cached = await (await caches.open(name)).match(request);
        if (cached) return cached;
      }
      return fetch(request);
    })());
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    // Never cache an HTML fallback (SPA /index.html served for a missing
    // asset) as a font/image — it poisons future loads until the cache is
    // purged (e.g. the missing /assets/node_modules/* TTFs returned HTML).
    const isAsset = /\.(ttf|woff2?|otf|png|jpe?g|webp|svg|ico|wav|mp4)$/.test(url.pathname);
    const isHtmlFallback = (response.headers.get('content-type') || '').includes('text/html');
    if (response.ok && response.type !== 'opaque' && !(isAsset && isHtmlFallback)) {
      await cache.put(request, response.clone());
    }
    return response;
  })());
});
