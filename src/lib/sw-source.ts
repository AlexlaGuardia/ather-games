// BETA M313 s1: the installable-PWA service worker, as a SOURCE STRING built per BUILD_ID (served by app/sw.js/route.ts).
//
// What it does, and the only things it does:
//   - HEAVY STATIC ASSETS (public/open/** models, textures, icons, music + the app icons) are served CACHE-FIRST from
//     `ather-assets-<BUILD_ID>`. Anything else (HTML, /_next/**, /api/**, json/bin world data, anything with a query
//     string) is never touched: no respondWith, so the browser goes to the network exactly as it does without a SW.
//     WebSockets never pass through a service worker at all.
//   - A NEW BUILD REPLACES THE CACHE: the script text carries the BUILD_ID, so a deploy is a byte-different /sw.js, the
//     browser installs it, it takes over (skipWaiting + claim) and deletes every other `ather-assets-*` cache.
//   - NEVER AN OLD ASSET AGAINST A NEW SERVER: until the new worker has taken over, the old one asks /api/build-id
//     (on every navigation, and lazily when it wakes) and, if the server's build is not its own, serves NOTHING from
//     cache (plain network) and calls registration.update(). JS chunks are never cached here at all (/_next is skipped).
//   - <audio> streams with Range requests: a range is answered as a 206 slice of a cached full file; on a miss it goes
//     to the network untouched and the full file is fetched once in the background for next time.
//   - Kill switch: ATHER_SW_OFF=1 in the server env serves a worker that deletes its caches and unregisters itself.
// The owner gate (src/proxy.ts) never matched dotted static paths, so nothing it gates is ever answered from this cache.

/** True for a same-origin GET path the worker may answer from cache. Self-contained (embedded via toString). */
export function isCacheableAsset(pathname: string, search: string): boolean {
  if (search) return false   // editors cache-bust with ?t=...; leave those to the network
  if (/^\/icon-(192|512)\.png$/.test(pathname)) return true
  if (/^\/open\/(wilds|ather2)\/[^/]+\.(biome|bin)$/.test(pathname)) return true   // the Wilds' baked tiles (M396 s1: + the v2 map's) (no runtime writer; json stays network)
  return /^\/open\/.+\.(glb|gltf|png|jpe?g|webp|avif|ktx2|svg|ogg|mp3|wav|m4a|woff2?)$/.test(pathname)
}

/** Parse `bytes=a-b` / `bytes=a-` / `bytes=-n` against a full length. null = unsatisfiable / multi-range. Self-contained. */
export function parseRange(header: string, size: number): { start: number; end: number } | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!m || (m[1] === '' && m[2] === '')) return null
  let start: number, end: number
  if (m[1] === '') { const n = Number(m[2]); start = Math.max(0, size - n); end = size - 1 }
  else { start = Number(m[1]); end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1) }
  if (!(start >= 0) || start > end || start >= size) return null
  return { start, end }
}

export const SW_CACHE_PREFIX = 'ather-assets-'

/** The worker script for one build. `off` = the kill-switch worker. */
export function swSource(buildId: string, off = false): string {
  const B = JSON.stringify(String(buildId))
  if (off) return `// ather.games service worker: OFF (ATHER_SW_OFF)
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(${JSON.stringify(SW_CACHE_PREFIX)})) await caches.delete(k);
  await self.registration.unregister();
})()));
`
  return `// ather.games service worker (BETA M313 s1), build ${B}
const BUILD = ${B};
const PREFIX = ${JSON.stringify(SW_CACHE_PREFIX)};
const CACHE = PREFIX + BUILD;
const isCacheableAsset = ${isCacheableAsset.toString()};
const parseRange = ${parseRange.toString()};
let current = null;      // Promise<boolean>: is the server on BUILD?
let checkedAt = 0;
function probe(force) {
  const now = Date.now();
  if (!current || force || now - checkedAt > 60000) {
    checkedAt = now;
    current = fetch('/api/build-id', { cache: 'no-store' }).then((r) => r.ok ? r.text() : BUILD).then((id) => {
      const same = id.trim() === BUILD;
      if (!same) self.registration.update().catch(() => {});
      return same;
    }).catch(() => true);   // offline: no newer server to disagree with
  }
  return current;
}
self.addEventListener('install', () => self.skipWaiting());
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
    const r = await fetch(url, { cache: 'no-cache' });
    if (r.ok && r.status === 200 && r.type === 'basic') await c.put(url, r);
  }).catch(() => {}).finally(() => filling.delete(url));
}
async function fromCache(req, url) {
  if (!(await probe(false))) return fetch(req);   // server moved on: never an old asset against a new build
  const c = await caches.open(CACHE);
  const hit = await c.match(url);
  const range = req.headers.get('range');
  if (range) {
    if (!hit) { fill(url); return fetch(req); }
    const buf = await hit.arrayBuffer();
    const r = parseRange(range, buf.byteLength);
    if (!r) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + buf.byteLength } });
    const h = new Headers(hit.headers);
    h.set('Content-Range', 'bytes ' + r.start + '-' + r.end + '/' + buf.byteLength);
    h.set('Content-Length', String(r.end - r.start + 1));
    h.set('Accept-Ranges', 'bytes');
    return new Response(buf.slice(r.start, r.end + 1), { status: 206, statusText: 'Partial Content', headers: h });
  }
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.status === 200 && res.type === 'basic') c.put(url, res.clone()).catch(() => {});
  return res;
}
self.addEventListener('message', (e) => {
  const d = e.data;
  if (d && d.type === 'ather-sw-warm' && Array.isArray(d.urls)) {
    for (const u of d.urls.slice(0, 2000)) {
      try { const x = new URL(u, self.location.origin); if (x.origin === self.location.origin && isCacheableAsset(x.pathname, x.search)) fill(x.href); } catch {}
    }
  }
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate') { probe(true); return; }   // HTML: network-only, untouched
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !isCacheableAsset(url.pathname, url.search)) return;
  e.respondWith(fromCache(req, url.href));
});
`
}
