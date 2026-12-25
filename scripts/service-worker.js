/* The service worker. scripts/build-service-worker.mjs fills in the three constants. */
const VERSION = '__VERSION__';
const PAGES = ['__PAGES__'];
const ASSETS = ['__ASSETS__'];

const PREFIX = 'sipstream-';
const CACHE = PREFIX + VERSION;
const PATIENCE_MS = 2000;

self.addEventListener('install', event => {
  const requests = [...PAGES, ...ASSETS].map(url => new Request(url, { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(requests)));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(names => names.filter(name => name.startsWith(PREFIX) && name !== CACHE))
      .then(old => Promise.all(old.map(name => caches.delete(name))))
  );
});

/* A new version waits until the player accepts it, so it never swaps in mid-game. */
self.addEventListener('message', event => {
  if (event.data === 'use-new-version') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const { origin, pathname, searchParams } = new URL(request.url);
  if (request.method !== 'GET' || origin !== self.location.origin) return;
  if (request.mode === 'navigate') event.respondWith(openPage(request, pathname));
  else if (searchParams.has('_rsc')) event.respondWith(fetchPageData(request));
  else if (ASSETS.includes(pathname)) event.respondWith(openAsset(request, pathname));
});

async function openAsset(request, pathname) {
  const cache = await caches.open(CACHE);
  return (await cache.match(pathname)) ?? fetch(request);
}

/*
 * Next asks for page data before it follows a link, and would wait for ever on a connection that
 * has stalled. An error makes it open the page instead, and openPage has a saved copy of that.
 */
function fetchPageData(request) {
  const giveUp = new Promise(resolve => setTimeout(() => resolve(Response.error()), PATIENCE_MS));
  return Promise.race([fetch(request), giveUp]);
}

/* Network first, so an old copy is never pinned; the saved copy when there is no answer. */
async function openPage(request, pathname) {
  const cache = await caches.open(CACHE);
  const saved = (await cache.match(pathname)) ?? (await cache.match('/'));
  const fresh = fetch(request);
  if (!saved) return fresh;
  const patience = new Promise(resolve => setTimeout(() => resolve(saved), PATIENCE_MS));
  return Promise.race([fresh.catch(() => saved), patience]);
}
