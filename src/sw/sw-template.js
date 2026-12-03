// sw.js — WhichTerminal service worker. GENERATED at build time from src/sw/sw-template.js
// by the integration in astro.config.mjs (it fills in CACHE_NAME and PRECACHE_URLS).
//
// - Every build gets a new CACHE_NAME; activate deletes all older caches, so nothing from a
//   previous deploy survives once the new worker takes over.
// - Pages, JSON, XML and manifests: NETWORK-FIRST. Online visitors always get the current
//   deploy; the cache is only an offline fallback.
// - /_astro/* (content-hashed file names) and images: cache-first (immutable by name).
// - /data/flights/* and /api/*: never cached. Cross-origin requests: not handled.
const CACHE_NAME = '__CACHE_NAME__';
const PRECACHE_URLS = __PRECACHE_URLS__;

const NEVER_CACHE = [/^\/data\/flights\//, /^\/api\//];
const IMMUTABLE = /^\/_astro\//;
const IMAGE = /\.(png|jpe?g|gif|svg|webp|avif|ico)$/i;

function cacheable(response) {
  return response && response.ok && response.type === 'basic';
}

// A redirected response can't be replayed for a navigation from the cache in some browsers,
// so store a plain copy instead.
async function storable(response) {
  if (!response.redirected) return response;
  const body = await response.blob();
  return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      for (const url of PRECACHE_URLS) {
        try {
          const response = await fetch(new Request(url, { cache: 'reload' }));
          if (cacheable(response)) await cache.put(url, await storable(response));
        } catch (err) {
          console.warn('[SW] Skipped precaching', url, err);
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
    if (cacheable(response)) await cache.put(request, await storable(response.clone()));
    return response;
  } catch (err) {
    const isNavigation = request.mode === 'navigate';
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

  const immutable = IMMUTABLE.test(url.pathname) || request.destination === 'image' || IMAGE.test(url.pathname);
  event.respondWith(immutable ? cacheFirst(request) : networkFirst(request));
});
