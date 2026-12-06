// ── BETA M313 s1: THE INSTALLABLE PWA + ASSET CACHE, on prod (EliteDesk: it renders the Wilds) ─────────────────────────
// 1 · installable: /manifest.webmanifest parses (start_url /shimmer, 192 + 512 icons), Chrome reports 0 installability errors
// 2 · the service worker is active and controls the page; its one asset cache is `ather-assets-<the server's BUILD_ID>`
// 3 · the Wilds at Greg's waymark, loaded TWICE: network bytes of each load (page fetches not answered by the worker + the
//     worker's own network fetches); the second load must take the big assets from the cache
// 4 · HTML, /_next and /api never come from the worker; 0 page errors
// --profile <dir> keeps the browser profile between runs: run once, coord build, run again with --swap and the cache must
// have moved to the NEW build (old cache gone, new one filled).
//   OWNER_KEY=... npx tsx scripts/m313-pwa-check.mts [--url https://ather.games] [--gl d3d12|swiftshader] [--profile <dir>] [--swap]
import puppeteer, { type CDPSession, type Page, type Target } from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'd3d12'), PROFILE = flag('--profile', ''), SWAP = process.argv.includes('--swap')
const KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  ...(PROFILE ? { userDataDir: PROFILE } : {}), args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const MB = (b: number) => (b / 1048576).toFixed(1) + ' MB'
const isAsset = (u: string) => { try { const x = new URL(u); return x.origin === url && !x.search && (/^\/icon-(192|512)\.png$/.test(x.pathname) || /^\/open\/wilds\/[^/]+\.(biome|bin)$/.test(x.pathname) || /^\/open\/.+\.(glb|gltf|png|jpe?g|webp|avif|ktx2|svg|ogg|mp3|wav|m4a|woff2?)$/.test(x.pathname)) } catch { return false } }

// ── byte meter: the page's requests + the worker's own (it fetches from the network on a miss) ──
interface Tally { net: number; swNet: number; fromSw: number; fromSwAssets: number; assetReqs: number; swAnsweredNonAsset: string[]; by: Record<string, number>; ab: Record<string, number>; swPaths: Set<string> }
let T: Tally = { net: 0, swNet: 0, fromSw: 0, fromSwAssets: 0, assetReqs: 0, swAnsweredNonAsset: [], by: {}, ab: {}, swPaths: new Set() }
const top = (by: Record<string, number>) => Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([u, b]) => `${MB(b)} ${u}`).join('\n      ')
const meter = (s: CDPSession, side: 'page' | 'sw') => {
  const seen = new Map<string, { url: string; fromSw: boolean }>()
  s.on('Network.responseReceived', (e: any) => seen.set(e.requestId, { url: e.response.url, fromSw: !!e.response.fromServiceWorker }))
  s.on('Network.loadingFinished', (e: any) => {
    const r = seen.get(e.requestId); if (!r) return
    const key = `${side}${r.fromSw ? '(via sw)' : ''} ${new URL(r.url).pathname}`; T.by[key] = (T.by[key] ?? 0) + e.encodedDataLength
    if (isAsset(r.url)) { const pa = new URL(r.url).pathname; T.ab[pa] = (T.ab[pa] ?? 0) + (side === 'sw' || !r.fromSw ? e.encodedDataLength : 0); if (side === 'page' && r.fromSw) T.swPaths.add(pa) }
    if (side === 'sw') { T.swNet += e.encodedDataLength; return }
    if (isAsset(r.url)) T.assetReqs++
    if (r.fromSw) { T.fromSw++; if (isAsset(r.url)) T.fromSwAssets++; else T.swAnsweredNonAsset.push(r.url) } else T.net += e.encodedDataLength
  })
}
const swSessions = new Set<string>()
const attachSw = async (t: Target) => {
  if (t.type() !== 'service_worker' || swSessions.has((t as any)._targetId ?? t.url())) return
  swSessions.add((t as any)._targetId ?? t.url())
  // ★ resume it: an auto-attached NEW worker waits for the debugger, so a deploy's worker never installed under this meter (11-30)
  try { const s = await t.createCDPSession(); meter(s, 'sw'); await s.send('Network.enable'); await s.send('Runtime.runIfWaitingForDebugger').catch(() => {}) } catch { /* gone */ }
}
br.on('targetcreated', t => { void attachSw(t) })

const swState = (p: Page) => p.evaluate(async () => {
  const reg = await navigator.serviceWorker.getRegistration('/')
  const keys = (await caches.keys()).filter(k => k.startsWith('ather-assets-'))
  const sizes: Record<string, number> = {}
  for (const k of keys) sizes[k] = (await (await caches.open(k)).keys()).length
  const build = await (await fetch('/api/build-id', { cache: 'no-store' })).text()
  return { active: reg?.active?.state ?? null, installing: reg?.installing?.state ?? null, waiting: reg?.waiting?.state ?? null, scriptURL: reg?.active?.scriptURL ?? null, controlled: !!navigator.serviceWorker.controller, keys, sizes, build: build.trim() }
})

try {
  if (!KEY) throw new Error('needs OWNER_KEY')
  for (const t of br.targets()) await attachSw(t)
  const p = (await br.pages())[0] ?? await br.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => { if (!localStorage.getItem('ather:shimmer:birthRune')) localStorage.setItem('ather:shimmer:birthRune', 'star') })
  const cdp = await p.createCDPSession(); meter(cdp, 'page'); await cdp.send('Network.enable')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.goto(`${url}/privacy`, { waitUntil: 'load', timeout: 120000 })   // a still page (the /shimmer front door redirects); same layout, same manifest + worker

  // 1 · manifest + installability
  const man = await p.evaluate(async () => { const l = document.querySelector('link[rel="manifest"]') as HTMLLinkElement | null; if (!l) return null; return { href: l.href, j: await (await fetch(l.href)).json() } })
  ok(!!man && man.j.start_url === '/shimmer' && man.j.display === 'standalone' && man.j.icons?.some((i: any) => i.sizes === '512x512') && man.j.icons?.some((i: any) => i.sizes === '192x192'), `manifest linked + valid (${man?.href}, start_url ${man?.j?.start_url})`)
  const before = await swState(p)
  console.log(`  BEFORE: worker ${before.active} · controlled ${before.controlled} · caches ${JSON.stringify(before.sizes)} · server build ${before.build}`)
  if (SWAP) ok(before.keys.length > 0 && !before.keys.includes(`ather-assets-${before.build}`), `--swap: the profile still holds an OLD build's cache (${before.keys.join(', ') || 'none'}) and the server is on ${before.build}`)
  if (SWAP) {   // diagnostic: force the update check and watch the lifecycle
    const ur = await p.evaluate(async () => { try { const r = await navigator.serviceWorker.getRegistration('/'); await r!.update(); return 'update() resolved' } catch (e) { return 'update() threw ' + String(e).slice(0, 120) } })
    console.log(`  SWAP: ${ur}`)
    for (let i = 0; i < 8; i++) { const st = await swState(p); console.log(`  SWAP t+${i * 2}s: active ${st.active} installing ${st.installing} waiting ${st.waiting} caches ${JSON.stringify(st.sizes)}`); await sleep(2000) }
  }
  ok(await until(async () => (await swState(p)).active === 'activated', 30000), 'service worker activated')
  const inst = await cdp.send('Page.getInstallabilityErrors' as any).catch((e: unknown) => ({ installabilityErrors: [{ errorId: 'cdp:' + String(e).slice(0, 80) }] })) as { installabilityErrors: { errorId: string }[] }
  ok(inst.installabilityErrors.length === 0, `installable: 0 installability errors (${inst.installabilityErrors.map(e => e.errorId).join(', ') || 'none'})`)

  // 3 · the Wilds, twice
  if (!SWAP) {   // a COLD first load: no asset cache, no HTTP cache (the worker stays registered)
    await p.evaluate(async () => { for (const k of await caches.keys()) if (k.startsWith('ather-assets-')) await caches.delete(k) })
    await cdp.send('Network.clearBrowserCache')
  }
  const wilds = async (label: string) => {
    T = { net: 0, swNet: 0, fromSw: 0, fromSwAssets: 0, assetReqs: 0, swAnsweredNonAsset: [], by: {}, ab: {}, swPaths: new Set() }
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
    const inW = await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000)
    await sleep(6000); await dismissStartCard(p, 30000).catch(() => false)
    await sleep(20000)   // stream-in
    const r = { ...T }
    console.log(`  LOAD ${label}: network ${MB(r.net + r.swNet)} (page ${MB(r.net)} + worker ${MB(r.swNet)}) · asset requests ${r.assetReqs}, answered by the worker ${r.fromSwAssets}`)
    console.log(`    top bytes:\n      ${top(r.by)}`)
    ok(inW, `${label}: in the Wilds`)
    ok(r.swAnsweredNonAsset.length === 0, `${label}: the worker answered no HTML / _next / api request (${r.swAnsweredNonAsset.slice(0, 3).join(' ') || 'none'})`)
    return r
  }
  const first = await wilds('1')
  const mid = await swState(p)
  console.log(`  SW after load 1: active ${mid.active} installing ${mid.installing} waiting ${mid.waiting} ${mid.scriptURL}`)
  console.log(`  AFTER LOAD 1: controlled ${mid.controlled} · caches ${JSON.stringify(mid.sizes)}`)
  ok(mid.controlled, 'the worker controls the page')
  ok(mid.keys.length === 1 && mid.keys[0] === `ather-assets-${mid.build}`, `exactly one asset cache, named for the server build ${mid.build} (${mid.keys.join(', ')})`)
  const second = await wilds('2')
  // ★ the game rotates music takes per load, so a take load 1 never fetched is NEW, not a cache miss: count only the assets BOTH loads touched
  const rep = Object.keys(second.ab).filter(k => k in first.ab), fresh = Object.keys(second.ab).filter(k => !(k in first.ab))
  const sum = (m: Record<string, number>, ks: string[]) => ks.reduce((t, k) => t + m[k], 0)
  const n1 = sum(first.ab, rep), n2 = sum(second.ab, rep), repSw = rep.filter(k => second.swPaths.has(k))
  const repNet = rep.filter(k => !second.swPaths.has(k)).reduce((t, k) => t + second.ab[k], 0)
  console.log(`  READING total: load 1 ${MB(first.net + first.swNet)} · load 2 ${MB(second.net + second.swNet)} · cache entries ${JSON.stringify((await swState(p)).sizes)}`)
  console.log(`  READING repeated assets (in both loads): ${rep.length} · load 1 ${MB(n1)} -> load 2 ${MB(n2)} · answered by the worker ${repSw.length}/${rep.length}`)
  console.log(`  EXCLUDED (new in load 2, not in load 1): ${fresh.length} ${MB(sum(second.ab, fresh))}: ${fresh.map(k => `${k}=${MB(second.ab[k])}`).join(' ') || 'none'}`)
  ok(rep.length > 0 && repSw.length >= rep.length * 0.9, `load 2: the worker answered >= 90% of the repeated assets (${repSw.length}/${rep.length})`)
  ok(repNet < 1048576, `load 2: the repeated assets cost < 1 MB of network (${MB(repNet)})`)
  ok(n2 < n1 * 0.5, `load 2 moved under half the bytes of load 1 on the repeated assets (${MB(n2)} vs ${MB(n1)})`)
  await p.screenshot({ path: '/tmp/m313-wilds-1280.png' })
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(`m313-pwa-check: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
