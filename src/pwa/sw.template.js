// Generated from src/pwa/sw.template.js by scripts/build.mjs.
const RELEASE = __PWA_RELEASE__;
const FILES = new Map(__PWA_FILES__);
const SCOPE = new URL(self.registration.scope);
const PREFIX = 'axp-pwa:' + SCOPE.pathname + ':';
const CACHE = PREFIX + RELEASE;

function locationOf(request) {
  const url = new URL(request.url);
  if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return null;
  return url.pathname.slice(SCOPE.pathname.length) || 'index.html';
}

async function installSnapshot() {
  const cache = await caches.open(CACHE);
  try {
    // Cache only the public, build-pinned files, never search results or other sites.
    // A partially deployed generation is not accepted. The previous worker remains active.
    for (const [name, integrity] of FILES) {
      const url = new URL(name, SCOPE);
      const response = await fetch(url, { cache: 'reload', redirect: 'error', integrity });
      if (!response.ok || response.redirected || response.status !== 200) throw new Error('Precache: ' + name);
      await cache.put(url, response);
    }
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
}

self.addEventListener('install', event => event.waitUntil(installSnapshot()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  // Do not touch Reference Atlas or other apps sharing technoetic.github.io.
  for (const key of await caches.keys()) {
    if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
  }
  await self.clients.claim();
})()));

// Do not skipWaiting: existing tabs keep their verified snapshot until they close.
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('Range') || request.headers.has('Authorization')) return;
  const name = locationOf(request);
  if (!name || !FILES.has(name)) return;
  const url = new URL(request.url);
  const navigation = request.mode === 'navigate';
  // Only real portfolio pages accept query strings (the existing deployment check uses them).
  if (url.search && !(navigation && ['index.html', 'cv.html', 'mobile.html', 'reference-atlas.html'].includes(name))) return;
  const pinned = new URL(name, SCOPE);
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Hash-named modules can be used directly from their verified snapshot.
    if (name.startsWith('assets/dist/')) {
      const asset = await cache.match(pinned);
      if (asset) return asset;
    }
    // Keep the online page fresh; version.json is intentionally NOT in FILES.
    // No fallback for a real HTTP error/404, only for a failed network request.
    try { return await fetch(request, { cache: 'no-store' }); }
    catch (error) {
      const saved = await cache.match(pinned);
      if (saved) return saved;
      throw error;
    }
  })());
});
