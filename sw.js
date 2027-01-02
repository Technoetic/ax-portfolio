// Generated from src/pwa/sw.template.js by scripts/build.mjs.
const RELEASE = "axp-d52e3f8b9cad-4332bf7f3446";
const FILES = new Map([
  [
    "assets/agentic-vault/agentic-vault-map.webp",
    "sha256-mhJU+V3q+hhsGiKIHLi2AeTCF7e8Oh/bX5oQgzlbcks="
  ],
  [
    "assets/close-to-tray-helper/close-to-tray-hero.webp",
    "sha256-aMbn2KSlbw1sJM05v+MHaVyWRMrurs+rm9V1o09eYE8="
  ],
  [
    "assets/dist/cv-main.axp-d52e3f8b9cad.js",
    "sha256-CVh5gq3wUbe4dUSEfCZKjL5Fb7ZwUxqzfVc4zhw6FKc="
  ],
  [
    "assets/dist/main.axp-d52e3f8b9cad.js",
    "sha256-IAscDW/kkXM8WE57IZHq/5FmQvP9edTzH6LO6IaNjAg="
  ],
  [
    "assets/dist/mobile-main.axp-d52e3f8b9cad.js",
    "sha256-47o7Th8XMpBOK9xsgQwprMcP9n8pd39e28QqeBlxWXA="
  ],
  [
    "assets/dist/mobile-original.axp-d52e3f8b9cad.css",
    "sha256-y5cZMQJnuruxx1kmk596SruuaIDT1zf1T8caoZGv7QU="
  ],
  [
    "assets/dist/portfolio.axp-d52e3f8b9cad.css",
    "sha256-2eZCtdkVKk94/dveOv2g8mGIUPfFVf8ut9MW+L9OzjI="
  ],
  [
    "assets/dist/screens/cv-screen.axp-d52e3f8b9cad.js",
    "sha256-3Xj2lGziz8suXblDbPws5n3hlknlgCy6SurhYJh5wVA="
  ],
  [
    "assets/dist/screens/deck-screen.axp-d52e3f8b9cad.js",
    "sha256-RPgq9d/KbOU665rYQ5GtKs1nyI7i/OT4eAhWNDgChU4="
  ],
  [
    "assets/dist/screens/mobile-cards.axp-d52e3f8b9cad.js",
    "sha256-h3tJPK+kqYd//O6A0wgdGXcSRczcynxQcxhECCfSx+8="
  ],
  [
    "assets/dist/services/entry-service.axp-d52e3f8b9cad.js",
    "sha256-HToaSQWlFx05D8bNhbNYjBCvDoyDASWD8q5kNXzogMM="
  ],
  [
    "assets/dist/services/pwa-service.axp-d52e3f8b9cad.js",
    "sha256-zEhVNAuJGexAWGHXkk+3uXmncAsORmjBWvL4Tq7vQUw="
  ],
  [
    "assets/dist/services/version-service.axp-d52e3f8b9cad.js",
    "sha256-nUKH/cmeizH81UDp1kWfcnMNj8+ew8rqutJqJue/af0="
  ],
  [
    "assets/dist/shared/korean-age.axp-d52e3f8b9cad.js",
    "sha256-gxbgxGsrjmKPQW5rkOdd5Xk4GkdbtDaLUv9jb+hGFuo="
  ],
  [
    "assets/dist/shared/reading-flow.axp-d52e3f8b9cad.js",
    "sha256-XyX9QlsAjPmqK5WnGwAVHYqLc6d2ZbsvTd1qYXs9BVc="
  ],
  [
    "assets/dist/shared/routes.axp-d52e3f8b9cad.js",
    "sha256-LRNW/viIeZVOLqYyuysJc2BbcfjeCubtDKVBdzmwJOk="
  ],
  [
    "assets/dist/visuals/activity-charts.axp-d52e3f8b9cad.js",
    "sha256-T/1ByIAbwNZFxtn7l08VRCLGFwRvzFD0rVoCrr1kC34="
  ],
  [
    "assets/dist/visuals/count-up.axp-d52e3f8b9cad.js",
    "sha256-IdHPMIeoyO37v1uSfXXa0HOMwB5xtTepYtBtl/3/L38="
  ],
  [
    "assets/dist/visuals/pg-binding-demo.axp-d52e3f8b9cad.js",
    "sha256-dEiKVG7grbGbn3CD6rBFXJZ9YaGvB9TA2zUn+rpSH+E="
  ],
  [
    "assets/dist/visuals/project-motion.axp-d52e3f8b9cad.js",
    "sha256-wpm/Yvqnt/rjgfwyCJVWdbk2m1LQ1wxGDCByC1uGQXc="
  ],
  [
    "assets/dist/visuals/project-orbit.axp-d52e3f8b9cad.js",
    "sha256-SP7wbVOgfQxVD4U2FnZZZWZ0XfT8a5+dWWcSt2tkuzI="
  ],
  [
    "assets/dist/visuals/scroll-reveal.axp-d52e3f8b9cad.js",
    "sha256-ST6nCRAzLuDK05L4wjauH9+x8R7I3tqubUcLbEC9ISQ="
  ],
  [
    "assets/dist/visuals/vault-interaction.axp-d52e3f8b9cad.js",
    "sha256-a0D+vCtlVd1EmRhRR3E6LQSLAB7jU8xwdfcdR+8uUu0="
  ],
  [
    "assets/logos/centerfield-dark.svg",
    "sha256-rEb4vOWR0BhjX8hn7lV2YLprk/aft6FgFMHQ65Qb/eo="
  ],
  [
    "assets/logos/centropolis-dark.svg",
    "sha256-K1Rt1cNhMQgeXWjP3VhF9VHuNSHkHaIR4x+3vceJxBA="
  ],
  [
    "assets/logos/coex.png",
    "sha256-bOa+UO18R5Pi0qckFFfVeq3CyHZ2EoteCADEABSEZA0="
  ],
  [
    "assets/logos/dhis.png",
    "sha256-Kry1Jno5D9AivGfFgMkNVaz+X6UHrKRW8Ois9huzRsA="
  ],
  [
    "assets/logos/hdclabs-t.png",
    "sha256-0vQv2yy92NoAJrK+MR/zAZkp+aK0fSviPnXJXdYbeOk="
  ],
  [
    "assets/logos/seoulsquare.png",
    "sha256-SIlDUT+0IH5b5hHh06nZUejY4OxIJuJ3WX3grR1xYrg="
  ],
  [
    "assets/logos/stnb.png",
    "sha256-HgeWs64QdFWVOi0SdFOkSFw8xAVPnjFpC4nA31MM2b8="
  ],
  [
    "assets/logos/timessquare.png",
    "sha256-Fy6P1sagzQPWotttANDoOaJOf8qElcufUtNRK++mxQQ="
  ],
  [
    "assets/logos/towerpalace.png",
    "sha256-3nuG3zmSM1tf3vtqv9geItCN5GHi6ToePmLxQ9R1B5w="
  ],
  [
    "assets/logos/webcon.png",
    "sha256-CPNEjB3fuEQ9fyu6jmSA4D+1KKUUVBoxTNXSWooYdX8="
  ],
  [
    "assets/md-viz/md-viz-hero.webp",
    "sha256-g/JdZxZgtI168egxRbceQvnpjwbTesY5sT5inX0E/8g="
  ],
  [
    "assets/og-card.png",
    "sha256-rFtuETsJotDnGdNjBbI6sxyaoAcvqgouMPQFSRwYZLY="
  ],
  [
    "assets/pwa/apple-touch-icon.png",
    "sha256-cKo+7FUs56pewd6gBFFuomszUDxwvHMl0Ern1/YKHvQ="
  ],
  [
    "assets/pwa/icon-192.png",
    "sha256-RmNDyTlrO8CdxRWp6YHMaXKtUy85otASCKJ+PPC3XPk="
  ],
  [
    "assets/pwa/icon-512.png",
    "sha256-nTvnmeQZdQd6Xyr3xm06W+CugmwackUL94zrGSh6Egg="
  ],
  [
    "assets/pwa/icon-maskable-512.png",
    "sha256-8Ptzl+LbOIQ9zbOSw1JbEa7ezbtIfUYbnqKTQvSETgM="
  ],
  [
    "assets/reference-atlas/reference-map.svg",
    "sha256-dIXwlBRV/DKoIPfKPfZ4/iOmbpOow15jwnVyN16N/j0="
  ],
  [
    "assets/reference-atlas/reference-map.webp",
    "sha256-9qZir2csuCjxHo737ZO1x6Cf76kZsojnAUVccgmi+1g="
  ],
  [
    "assets/semantic-crosscheck/semantic-crosscheck-flow.gif",
    "sha256-vIqzfbG48VSznDcCJgJpqhigr+c66EZ+bcZu9HDy/1g="
  ],
  [
    "assets/semantic-crosscheck/semantic-crosscheck-hero.svg",
    "sha256-67eg4GmngMU8tniJIvasPedJMNjlnTvavUWge9593Hk="
  ],
  [
    "assets/semantic-crosscheck/semantic-crosscheck-hero.webp",
    "sha256-sNV01kiaCa5IeKU44ZV9Zc+ioYjvBb50NrHacG9nKjU="
  ],
  [
    "assets/shots/quote-sample.jpg",
    "sha256-cZw3dx240zJB+Q1KttGx0obkUzh1EgIbmkJf1tixh54="
  ],
  [
    "assets/shots/sajukyung-1280.jpg",
    "sha256-HK5wMk1x8x2vT2nA9tQggPagokzIK06fF4HFatxTJUo="
  ],
  [
    "assets/shots/sajukyung.jpg",
    "sha256-ONIxZcCA4oD+OAn6FdFcSKrwWGttSJ0zLDOzAFoWZnI="
  ],
  [
    "assets/shots/sdot-1280.jpg",
    "sha256-E7x7yM7pnMjtxeoljgOQoFJdGpgAtQw+k6ohVFD2lhc="
  ],
  [
    "assets/shots/sdot.jpg",
    "sha256-9WzIvARME3XF9ZQYyVN1yUp6ZGRbmprh3s01ZqulNjk="
  ],
  [
    "assets/shots/skeleton-1280.jpg",
    "sha256-JqYcHpTm/fQHllX0nZ13zN7VIhbei+4cTs6iO4mTQrc="
  ],
  [
    "assets/shots/skeleton.jpg",
    "sha256-PTaxAqGnmveSiPW4KTkx/3BzkthlCLZRzv0r0Mh66pc="
  ],
  [
    "assets/tutorials/astar-1280.jpg",
    "sha256-xusFd56fhhuaO4Jx+dkMIuB/CU3sPao7xVoZFTuBPL8="
  ],
  [
    "assets/tutorials/astar.jpg",
    "sha256-HFM5dOl2GCbogvFL0Ta5YvkB3pnHMWGcGZxHWx7fYa0="
  ],
  [
    "assets/tutorials/hanoi-1280.jpg",
    "sha256-s/kiINTJPGq4gV2z5yTa19M1ZNmqIVgJYyH+Pe2RCOs="
  ],
  [
    "assets/tutorials/hanoi.jpg",
    "sha256-0Q8vPgYK4IS/aDn7CcvFDV9jewh/UR2x/5wYp+mdeiE="
  ],
  [
    "assets/tutorials/kmeans-1280.jpg",
    "sha256-Rw6kiRYlus8bTffB8gd6jjS4O0UO7ln6Gk7krhh/0vo="
  ],
  [
    "assets/tutorials/kmeans.jpg",
    "sha256-zO/iWp0QlOyev5JtHAQuG1YD7bS2shVtZ3EQCR+W3HU="
  ],
  [
    "assets/tutorials/matching-1280.jpg",
    "sha256-8olNpbkiLMs7DXLW+I5wD1NrEowr7pRd00EFwxfkhdk="
  ],
  [
    "assets/tutorials/matching.jpg",
    "sha256-uqrtCQFgfPiyLlbIPB0+FOkk+sSm2saS4h3o44/mTMk="
  ],
  [
    "assets/tutorials/pagerank-1280.jpg",
    "sha256-5mUBursYfhBE79GzISSv469zIzwvBvZVV1SfwDucd6k="
  ],
  [
    "assets/tutorials/pagerank.jpg",
    "sha256-iz8H4Gi5jcpwFFSYws3XsQkO/vunkBpuy9jwc1St2YA="
  ],
  [
    "assets/webapp6/webapp6-hero.webp",
    "sha256-ExGPVCTQHMtY6ErDZEXYMGnm0agxVd9zbL7EDhRjIT0="
  ],
  [
    "cv.html",
    "sha256-1ALTOze2V1IWcvXNLuOFW4W3nLJUCN+lAlbpWnQzMZg="
  ],
  [
    "index.html",
    "sha256-7GmI0usfAmsyELpxdytlcZqlKgDRkpsLTOpvaMvw968="
  ],
  [
    "jeon-munjun-portfolio.pdf",
    "sha256-ushHexhgbGg+/u3IPKGJOfu14R8pEAPMlfVt1RR3EKU="
  ],
  [
    "manifest.webmanifest",
    "sha256-5S54pdLmloggIDBZBZwmXq4FLDMA8qgaYf46BBstLps="
  ],
  [
    "mobile.html",
    "sha256-8c1kALB+uI/TRGinl+mQXpNxSesnu4DD7J4ZaStE+iI="
  ],
  [
    "reference-atlas.html",
    "sha256-PPRbO3x6fuYI8SW5ATSYWsq/rCVJ3iRB3mzNGRt4F0Q="
  ]
]);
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
