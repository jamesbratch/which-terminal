// sw.js — WhichTerminal service worker
//
// Strategy:
//   - Pages, JS, CSS, JSON and manifests: NETWORK-FIRST. The cache is only an
//     offline fallback, so terminal data and code updates reach returning
//     visitors on their next online visit (no manual cache bump needed).
//   - Images: cache-first (they rarely change).
//   - /data/flights/* and /api/*: never cached (live flight data must not go stale).
//   - Cross-origin requests (e.g. the Avionio iframe): not handled at all.
//
// Bump CACHE_NAME only when the precache list changes; old caches are deleted on activate.
const CACHE_NAME = 'whichterminal-v17';

// Live URLs. Cloudflare Pages serves pages without ".html" (the .html form 308-redirects).
// Anything that fails to fetch (e.g. extensionless URLs on a local dev server) is skipped.
const PRECACHE_URLS = [
  '/',
  '/about',
  '/contact',
  '/privacy',
  '/hubs/mnl/mnl',
  '/hubs/bkk/bkk',
  '/hubs/dmk/dmk',

  '/style.css',
  '/connection-config.js',
  '/connection-calculator.js',
  '/scripts/pwa-status.js',
  '/site.webmanifest',

  '/hubs/mnl/mnl-database.js',
  '/hubs/bkk/bkk-database.js',
  '/hubs/dmk/dmk-database.js',

  '/assets/logo.png',
  '/assets/favicon.png'
];

const NEVER_CACHE = [/^\/data\/flights\//, /^\/api\//];
const NETWORK_FIRST_EXT = /\.(html|js|css|json|webmanifest)$/i;

// A response that came through a redirect can't be served for a navigation from the
// cache in some browsers, so store a plain copy of it instead.
async function storable(response) {
  if (!response.redirected) return response;
  const body = await response.blob();
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers
  });
}

function cacheable(response) {
  return response && response.ok && response.type === 'basic';
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      for (const url of PRECACHE_URLS) {
        try {
          const response = await fetch(new Request(url, { cache: 'reload' }));
          if (cacheable(response)) await cache.put(url, await storable(response));
        } catch (err) {
          console.warn(`[SW] Skipped precaching ${url}:`, err);
        }
      }
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (cacheable(response)) {
      await cache.put(request, await storable(response.clone()));
    }
    return response;
  } catch (err) {
    const isNavigation = request.mode === 'navigate';
    // ?q= / ?t= deep links should still open the cached page offline.
    const cached = await cache.match(request, { ignoreSearch: isNavigation });
    if (cached) return cached;
    if (isNavigation) {
      const home = await cache.match('/');
      if (home) return home;
    }
    return Response.error();
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (cacheable(response)) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  } catch (err) {
    return Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (NEVER_CACHE.some((re) => re.test(url.pathname))) return;

  const networkFirstRequest =
    request.mode === 'navigate' ||
    request.destination === 'document' ||
    request.destination === 'script' ||
    request.destination === 'style' ||
    request.destination === 'manifest' ||
    NETWORK_FIRST_EXT.test(url.pathname);

  event.respondWith(networkFirstRequest ? networkFirst(request) : cacheFirst(request));
});
