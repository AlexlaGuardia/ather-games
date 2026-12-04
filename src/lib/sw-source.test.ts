// BETA M313 s1 — the service worker's rules. run: npx tsx src/lib/sw-source.test.ts
// Drives the GENERATED worker script in a fake ServiceWorkerGlobalScope: what it answers from cache, what it never
// touches (HTML, /_next, /api, data files, query strings), the build check, the Range slice and the cache swap.
import { isCacheableAsset, parseRange, swSource, SW_CACHE_PREFIX } from './sw-source'

let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('  FAIL', m) } }

// ── pure rules ──
ok(isCacheableAsset('/open/spirits/voltbear.glb', ''), 'a spirit glb is cached')
ok(isCacheableAsset('/open/music/garden-day-1.ogg', ''), 'a music track is cached')
ok(isCacheableAsset('/open/icons/x.svg', '') && isCacheableAsset('/icon-512.png', ''), 'icons are cached')
ok(!isCacheableAsset('/open/spirits/voltbear.glb', '?t=1'), 'a cache-busted url is not')
ok(isCacheableAsset('/open/wilds/w1_-1.biome', '') && isCacheableAsset('/open/wilds/w0_1.bin', ''), 'the Wilds baked tiles are cached')
ok(isCacheableAsset('/open/ather2/w-1_0.bin', '') && isCacheableAsset('/open/ather2/first-wilds.biome', ''), 'M396 s1: the v2 map tiles are cached')
ok(!isCacheableAsset('/open/ather2/tiles.json', '') && !isCacheableAsset('/open/wilds3/a.bin', ''), '... not its index, nor a made-up root')
ok(!isCacheableAsset('/open/wilds/tiles.json', '') && !isCacheableAsset('/open/corridor.bin', ''), '... but not their json index, nor other bins')
for (const p of ['/', '/shimmer', '/api/saves', '/api/build-id', '/_next/static/chunks/a.js', '/open/continent.json', '/open/wilds/sub/t.bin', '/open/continent.bin.gz', '/sw.js', '/manifest.webmanifest', '/spirits/a.png'])
  ok(!isCacheableAsset(p, ''), `never cached: ${p}`)
ok(JSON.stringify(parseRange('bytes=0-', 100)) === '{"start":0,"end":99}', 'open range')
ok(JSON.stringify(parseRange('bytes=10-19', 100)) === '{"start":10,"end":19}', 'closed range')
ok(JSON.stringify(parseRange('bytes=-10', 100)) === '{"start":90,"end":99}', 'suffix range')
ok(JSON.stringify(parseRange('bytes=50-500', 100)) === '{"start":50,"end":99}', 'end clamps to size')
ok(parseRange('bytes=100-', 100) === null && parseRange('bytes=0-1,5-6', 100) === null && parseRange('bytes=-', 100) === null, 'bad ranges refused')

// ── the generated worker, in a fake scope ──
type H = (e: any) => void
function world(build: string, serverBuild: () => string) {
  const listeners: Record<string, H[]> = {}
  const stores = new Map<string, Map<string, Response>>()
  const net: string[] = []
  let updates = 0, claimed = 0
  const caches = {
    keys: async () => [...stores.keys()],
    delete: async (k: string) => stores.delete(k),
    open: async (k: string) => {
      if (!stores.has(k)) stores.set(k, new Map())
      const m = stores.get(k)!
      return { match: async (u: string) => m.get(u)?.clone(), put: async (u: string, r: Response) => { m.set(u, r) } }
    },
  }
  const fetchFn = async (input: any) => {
    const u = typeof input === 'string' ? input : input.url
    const path = new URL(u, 'https://ather.games').pathname
    net.push(path)
    if (path === '/api/build-id') return new Response(serverBuild())
    const r = new Response('0123456789', { status: 200 }); Object.defineProperty(r, 'type', { value: 'basic' }); return r
  }
  const self: any = {
    location: new URL('https://ather.games/sw.js'),
    addEventListener: (t: string, f: H) => { (listeners[t] ??= []).push(f) },
    skipWaiting: () => {}, clients: { claim: async () => { claimed++ } },
    registration: { update: async () => { updates++ }, unregister: async () => {} },
  }
  new Function('self', 'caches', 'fetch', swSource(build))(self, caches, fetchFn)
  const fire = async (type: string, e: any) => { for (const f of listeners[type] ?? []) f(e); if (e._p) return e._p }
  const get = async (path: string, opts: { range?: string; mode?: string; method?: string } = {}) => {
    const req = { url: 'https://ather.games' + path, method: opts.method ?? 'GET', mode: opts.mode ?? 'cors', headers: new Headers(opts.range ? { range: opts.range } : {}) }
    const box: { p: Promise<Response> | null } = { p: null }
    for (const f of listeners.fetch ?? []) f({ request: req, respondWith: (x: Promise<Response>) => { box.p = x } })
    return box.p ? await box.p : null
  }
  return { fire, get, net, stores, updates: () => updates, claimed: () => claimed }
}

const main = async () => {
  const w = world('B2', () => 'B2')
  w.stores.set(SW_CACHE_PREFIX + 'B1', new Map()); w.stores.set('someone-else', new Map())
  await w.fire('activate', { waitUntil: (p: Promise<void>) => { (w as any)._a = p } }); await (w as any)._a
  ok(!w.stores.has(SW_CACHE_PREFIX + 'B1') && w.stores.has('someone-else'), 'activate drops the old build cache, keeps foreign caches')
  ok(w.claimed() === 1, 'activate claims open pages')
  for (const p of ['/shimmer', '/api/saves', '/_next/static/chunks/a.js', '/open/continent.json'])
    ok((await w.get(p)) === null, `untouched (network-only): ${p}`)
  ok((await w.get('/shimmer', { mode: 'navigate' })) === null, 'navigation is never answered by the worker')
  ok((await w.get('/open/spirits/a.glb', { method: 'POST' })) === null, 'non-GET untouched')
  w.net.length = 0
  const a = await w.get('/open/spirits/a.glb')
  ok(a && (await a.text()) === '0123456789', 'first asset fetch answers from the network')
  await new Promise(r => setTimeout(r, 5))
  const n1 = w.net.filter(p => p === '/open/spirits/a.glb').length
  const b = await w.get('/open/spirits/a.glb')
  ok(b && (await b.text()) === '0123456789', 'second fetch answers')
  ok(w.net.filter(p => p === '/open/spirits/a.glb').length === n1, 'second fetch came from the cache (no network)')
  ok(w.stores.get(SW_CACHE_PREFIX + 'B2')?.has('https://ather.games/open/spirits/a.glb'), 'stored under the build cache')
  const r = await w.get('/open/spirits/a.glb', { range: 'bytes=2-4' })
  ok(r?.status === 206 && (await r.text()) === '234' && r.headers.get('content-range') === 'bytes 2-4/10', 'a range is a 206 slice of the cached file')
  const r2 = await w.get('/open/music/x.ogg', { range: 'bytes=0-' })
  ok(r2?.status === 200, 'a range miss goes to the network untouched')
  await new Promise(r => setTimeout(r, 5))
  ok(w.stores.get(SW_CACHE_PREFIX + 'B2')?.has('https://ather.games/open/music/x.ogg'), '... and the full file is filled in the background')

  // the server moved to B3 while this (B2) worker still runs: never serve its cache, ask for an update
  let sb = 'B2'
  const v = world('B2', () => sb)
  await v.get('/open/spirits/a.glb'); await new Promise(r => setTimeout(r, 5))
  sb = 'B3'; v.get('/shimmer', { mode: 'navigate' })
  v.net.length = 0
  const s = await v.get('/open/spirits/a.glb')
  ok(s && v.net.includes('/open/spirits/a.glb'), 'stale worker: a cached asset goes to the network instead')
  ok(v.updates() === 1, 'stale worker asks the browser for the new worker')

  // kill switch
  ok(/unregister\(\)/.test(swSource('X', true)) && !/addEventListener\('fetch'/.test(swSource('X', true)), 'the OFF worker unregisters and answers nothing')
  ok(swSource('abc"def').includes('const BUILD = "abc\\"def"'), 'build id is quoted safely')

  console.log(`sw-source: ${pass} pass, ${fail} fail`)
  process.exit(fail ? 1 : 0)
}
main()
