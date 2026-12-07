// BETA M393 s1: Magi's OWN service worker (served at /magi/sw.js, scope "/magi"), so the card game opens and a solo
// table deals with NO network: the store app (Capacitor, mobile/magi) and an installed PWA both open the live /magi,
// and a phone on a train still gets a practice match.
//
// Why a second worker and not a change to the site one (src/lib/sw-source.ts): that one is Ather's and deliberately
// never touches HTML or /_next. A worker registered with the narrower scope "/magi" is the one that controls /magi
// pages (the browser picks the longest matching scope), so nothing here reaches any Ather page.
//
// What it does, and the only things it does (all for pages under /magi):
//   - the /magi PAGE (navigations): NETWORK FIRST; a good answer is kept, and with no network the kept copy is served.
//   - /_next/static/** (hashed, immutable) and the card art/audio under /magii/** + the app icons: CACHE FIRST, kept
//     as they are fetched. Range requests (audio streaming) and anything with a query string go to the network.
//   - /api/** and everything else: never touched (the page already treats a failed fetch as "not signed in").
//   - A NEW BUILD = a new worker script (the BUILD_ID is in it), which deletes every other `magi-<build>` cache.
//   - The page hands the worker what it already loaded before the worker took over (MagiSwBoot), so the FIRST visit
//     is enough to play offline afterwards.

export const MAGI_SW_PREFIX = 'magi-'
export const MAGI_SW_SCOPE = '/magi'

/** True for a same-origin GET the Magi worker answers cache-first. Self-contained (embedded via toString). */
export function isMagiAsset(pathname: string, search: string): boolean {
  if (search) return false
  if (/^\/_next\/static\//.test(pathname)) return true
  if (/^\/icon-(192|512)\.png$/.test(pathname)) return true
  return /^\/magii\/.+\.(png|jpe?g|webp|avif|svg|ogg|mp3|wav|m4a|woff2?)$/.test(pathname)
}

/** True for a navigation the worker keeps (and serves offline): the Magi page itself. Self-contained. */
export function isMagiPage(pathname: string): boolean {
  return pathname === '/magi' || pathname === '/magi/'
}

/** The worker script for one build. `off` = a worker that deletes its caches and unregisters itself. */
/** The small art every table draws (card faces, element + rune chips, the felt), kept at install so a FIRST offline
 *  deal shows its cards (~1 MB). The heavy spirit renders + audio are kept only as they are fetched. */
export const MAGI_PRECACHE_DIRS = ['c', 'elements-sm', 'runes-sm'] as const
export const MAGI_PRECACHE_FILES = ['/magii/card.webp', '/magii/tavern-bg.webp', '/magii/tavern-table.webp'] as const

/** The worker script for one build. `off` = a worker that deletes its caches and unregisters itself.
 *  `precache` = asset paths fetched at install (only ones isMagiAsset accepts are kept). */
export function magiSwSource(buildId: string, off = false, precache: readonly string[] = []): string {
  const B = JSON.stringify(String(buildId))
  const PRE = JSON.stringify(precache.filter(u => isMagiAsset(u, '')))
  const P = JSON.stringify(MAGI_SW_PREFIX)
  if (off) return `// Magi service worker: OFF
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(${P})) await caches.delete(k);
  await self.registration.unregister();
})()));
`
  return `// Magi service worker (BETA M393 s1), build ${B}
const BUILD = ${B};
const PREFIX = ${P};
const CACHE = PREFIX + BUILD;
const PAGE = '/magi';
const PRECACHE = ${PRE};
const isMagiAsset = ${isMagiAsset.toString()};
const isMagiPage = ${isMagiPage.toString()};
const good = (r) => r && r.ok && r.status === 200 && r.type === 'basic';
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(async (c) => {
    try { const r = await fetch(PAGE, { cache: 'no-store', credentials: 'include' }); if (good(r)) await c.put(PAGE, r); } catch {}
    await Promise.all(PRECACHE.map(async (u) => { try { if (await c.match(u)) return; const r = await fetch(u); if (good(r)) await c.put(u, r); } catch {} }));
  }));
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
const filling = new Set();
function fill(url) {
  if (filling.has(url)) return;
  filling.add(url);
  caches.open(CACHE).then(async (c) => {
    if (await c.match(url)) return;
    const r = await fetch(url);
    if (good(r)) await c.put(url, r);
  }).catch(() => {}).finally(() => filling.delete(url));
}
async function page(req) {
  const c = await caches.open(CACHE);
  try {
    const r = await fetch(req);
    if (good(r)) c.put(PAGE, r.clone()).catch(() => {});
    return r;
  } catch (err) {
    const hit = await c.match(PAGE);
    if (hit) return hit;
    throw err;
  }
}
async function asset(req, url) {
  const c = await caches.open(CACHE);
  const hit = await c.match(url);
  if (hit) return hit;
  const r = await fetch(req);
  if (good(r)) c.put(url, r.clone()).catch(() => {});
  return r;
}
self.addEventListener('message', (e) => {
  const d = e.data;
  if (d && d.type === 'magi-sw-warm' && Array.isArray(d.urls)) {
    for (const u of d.urls.slice(0, 3000)) {
      try { const x = new URL(u, self.location.origin); if (x.origin === self.location.origin && isMagiAsset(x.pathname, x.search)) fill(x.href); } catch {}
    }
  }
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') { if (isMagiPage(url.pathname)) e.respondWith(page(req)); return; }
  if (req.headers.get('range') || !isMagiAsset(url.pathname, url.search)) return;
  e.respondWith(asset(req, url.origin + url.pathname));
});
`
}
