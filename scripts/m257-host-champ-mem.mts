// ── M257 s9: THE HOST'S MEMORY WHILE A MATE FIGHTS FAR OFF (BETA M257, world / Jin, 12-07) ──────────────────────────────────────
// Real-GPU 2-window probe 12-07 06:09: the NON-host who went to a champion stayed flat, the HOST's renderer stepped +450 MB (GPU
// process +260) as the mate started acting, then levelled. Hypothesis under test: the host builds per-remote-fight objects (Hollows it
// runs round the mate, the mate's champion, FX) and keeps them. PROD ONLY (socket behind the tunnel), EliteDesk (renders the Wilds).
// Two throwaway browsers in one throwaway party (H starts it = host, N joins); nothing of Alex's; saves stubbed. Shipped flags
// (bubbles / champ2 / hollows2 as prod ships them) unless --old (the m156 flag-off path: ?champ2=0&hollows2=0&bubbles=0).
// PHASES: A baseline (both at the arrival, --idle s), B N walks onto a grey node's ground 110+ m off H and stands at the node (Hollows
//   + its champion: whose sim runs them is logged), --fight s; C N back at the arrival, --idle s (does H give it back?).
// SAMPLES every --every s, H and N: three's geometries / textures / programs (__glMemory), JS heap after forced GC, Hollows in the
//   sim, meshes in the scene (__programOwners), the browser tree RSS + its GPU process (/proc), and at each phase end H's scene census
//   (owner path x geometry), diffed against A's: what the host built for the far fight, by name.
// PASS = 1 a far fight happened (N saw Hollows or a champion while H was 90+ m off); 2 on H: geometries in C <= A's max + 40 + 4 per
//   Hollow still in the sim, textures in C <= A's max + 8; 3 H's JS heap C - A < 25 MB; 4 no page errors. The numbers are the deliverable.
//   npx tsx scripts/m257-host-champ-mem.mts [--url https://ather.games] [--idle 60] [--fight 180] [--every 15] [--old]
import puppeteer, { type Page } from 'puppeteer-core'
import { readdirSync, readFileSync } from 'fs'
import { GAME_DAY_MS } from '../src/app/shimmer/open/ather/nodes'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), IDLE = +flag('--idle', '60'), FIGHT = +flag('--fight', '180'), EVERY = +flag('--every', '15')
const Q = process.argv.includes('--old') ? '&champ2=0&hollows2=0&bubbles=0' : ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const CODE = 'MH' + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z2-9]/g, 'X')
const rid = (p: string) => p + Math.random().toString(36).slice(2, 8), IDH = rid('p_zz'), IDN = rid('p_mm')
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--js-flags=--expose-gc'] })
const poll = async (fn: () => Promise<unknown>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(400) } return false }
const ev = (p: Page, obj: string, f: string) => p.evaluate((o: string, k: string) => (window as any)[o]?.[k]?.(), obj, f) as Promise<any>
async function open(tag: string, id: string, seed: Record<string, unknown>): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 0.4 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((c: string, id: string, s: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m257h')) return; sessionStorage.setItem('m257h', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('ather:mp:party', c); localStorage.setItem('ather:mp:id', id)
    for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, JSON.stringify(v))
  }, CODE, id, JSON.stringify(seed))
  return p
}
const load = async (p: Page) => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13${Q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.wmNodes && !!(window as any).__mp && !!(window as any).__lobby, { timeout: 240000, polling: 1000 })
  await sleep(2500)
}
const wilds = async (p: Page) => { for (let i = 0; i < 30 && (await ev(p, '__ather', 'zone')) !== 'wilds'; i++) {
  await p.evaluate(() => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 2, made: 0 } }))
  await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 15000, polling: 1000 }).catch(() => {}) } }
const tough = (p: Page) => p.evaluate(() => { const k = (window as any).__ather.combat().keeper; k.maxHp = 1e6; k.hp = 1e6 })
const at = (p: Page) => p.evaluate(() => { const s = (window as any).__ather.state(); return { x: s.px, z: s.pz } }) as Promise<{ x: number; z: number }>
const near = async (p: Page, x: number, z: number) => { await p.evaluate((x: number, z: number) => (window as any).__ather.wmGoto(x, z), x, z)
  await poll(async () => { const s = await at(p); return Math.hypot(s.x - x, s.z - z) < 60 }, 30000); await sleep(1500)
  await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), x, z); await tough(p) }
const met = (a: Page, b: Page, ia: string, ib: string) => poll(async () => (await ev(a, '__mp', 'peers'))?.some((q: any) => q.id === ib) && (await ev(b, '__mp', 'peers'))?.some((q: any) => q.id === ia), 90000)
const census = (p: Page) => p.evaluate(() => { const o: Record<string, number> = {}; for (const r of ((window as any).__programOwners?.() ?? []) as { path: string; geo: string; obj: string; mat: string; inst: boolean }[]) { const k = `${r.obj} ${r.mat} ${r.geo} @${r.path.slice(-80)}`; o[k] = (o[k] ?? 0) + 1 } return o }) as Promise<Record<string, number>>
function rss(root: number): { all: number; gpu: number } {
  const kids = new Map<number, number[]>(), mb = (pid: number) => { try { return +(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))?.[1] ?? 0) / 1024 } catch { return 0 } }
  for (const d of readdirSync('/proc')) { if (!/^\d+$/.test(d)) continue; try { const pp = +readFileSync(`/proc/${d}/stat`, 'utf8').split(') ')[1].split(' ')[1]; kids.set(pp, [...(kids.get(pp) ?? []), +d]) } catch { /* gone */ } }
  let all = 0, gpu = 0; const todo = [root]
  while (todo.length) { const q = todo.pop()!; const m = mb(q); all += m
    try { if (readFileSync(`/proc/${q}/cmdline`, 'utf8').includes('--type=gpu-process')) gpu += m } catch { /* gone */ }
    todo.push(...(kids.get(q) ?? [])) }
  return { all: Math.round(all), gpu: Math.round(gpu) }
}
type S = { ph: string; geo: number; tex: number; prog: number; heap: number; hollows: number; champ: string; remote: boolean; meshes: number; dist: number }
async function sample(p: Page, ph: string, other: Page): Promise<S> {
  const cdp = await p.createCDPSession()
  await cdp.send('HeapProfiler.collectGarbage').catch(() => {}); await sleep(200); await cdp.send('HeapProfiler.collectGarbage').catch(() => {})
  const heap = ((await cdp.send('Runtime.getHeapUsage')) as { usedSize: number }).usedSize / 1048576
  await cdp.detach().catch(() => {})
  const o = await at(other)
  const r = await p.evaluate((ox: number, oz: number) => { const w = window as any, m = w.__glMemory?.() ?? {}, c = w.__ather?.combat?.(), s = w.__ather.state()
    return { geo: m.geometries ?? -1, tex: m.textures ?? -1, prog: m.programs ?? -1, hollows: c?.hollows?.length ?? -1, champ: c?.champ ? `${c.champ.nodeId}:${c.champ.state}` : '-', remote: !!c?.remote,
      meshes: w.__programOwners?.()?.length ?? -1, dist: Math.round(Math.hypot(s.px - ox, s.pz - oz)) } }, o.x, o.z)
  return { ph, ...r, heap: +heap.toFixed(1) }
}
const H: S[] = [], N: S[] = []
const tick = async (h: Page, n: Page, ph: string, secs: number) => {
  const t0 = Date.now()
  while (Date.now() - t0 < secs * 1000) {
    await tough(h).catch(() => {}); await tough(n).catch(() => {})
    const a = await sample(h, ph, n), b = await sample(n, ph, h), r = rss(br.process()!.pid!)
    H.push(a); N.push(b)
    console.log(`  ${ph} t${Math.round((Date.now() - t0) / 1000)} H geo ${a.geo} tex ${a.tex} prog ${a.prog} heap ${a.heap} hol ${a.hollows} ch ${a.champ} mesh ${a.meshes} | N geo ${b.geo} tex ${b.tex} heap ${b.heap} hol ${b.hollows} ch ${b.champ}${b.remote ? '(remote)' : ''} | dist ${a.dist} | rss ${r.all} gpu ${r.gpu}`)
    await sleep(EVERY * 1000)
  }
}
const diff = (a: Record<string, number>, b: Record<string, number>) => Object.keys({ ...a, ...b }).map(k => [k, (b[k] ?? 0) - (a[k] ?? 0)] as const).filter(([, d]) => d !== 0).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 15)
try {
  const now = Date.now(), rule = { seed: 7, day: Math.floor(now / GAME_DAY_MS) + 1, since: now }
  const base = { 'open.works.v1': { v: 1, rooms: [], chests: [], pieces: [] }, 'open.tutorial.v1': { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true } }
  const map = { v: 1, seen: {}, first: true, grey: {}, rule }
  const h = await open('H', IDH, { ...base, 'ather.spreadmap.v1': map })
  await load(h); await wilds(h); await sleep(3000)
  const n = await open('N', IDN, { ...base, 'ather.spreadmap.v1': map })
  await load(n); await wilds(n)
  ok(await met(h, n, IDH, IDN), '0. both in the Wilds, one party')
  ok(await poll(async () => (await ev(h, '__fight', 'hostId')) === IDH && (await ev(n, '__fight', 'hostId')) === IDH, 30000), '0. H hosts, both agree')
  console.log('   flags H', JSON.stringify(await h.evaluate(() => (window as any).__flags?.()?.local ?? null)))
  await tough(h); await tough(n)
  const me = await at(h), wm = (await ev(h, '__ather', 'wmNodes')) as any[]
  const K = wm.filter(k => k.infected && k.d > 110 && Math.abs(k.x - me.x) < 430 && Math.abs(k.z - me.z) < 430)[0]
  ok(K, `0. a grey node 110+ m off H (${wm.filter(k => k.infected).length} grey)`); if (!K) throw new Error('no grey node')
  console.log(`   K ${K.id} at ${Math.round(K.x)},${Math.round(K.z)}; H at ${Math.round(me.x)},${Math.round(me.z)}`)
  await poll(async () => (await h.evaluate(() => (window as any).__groundPending?.())) === 0 && (await n.evaluate(() => (window as any).__groundPending?.())) === 0, 180000)
  const c0 = await census(h)
  await tick(h, n, 'A', IDLE)
  // B: N on K's ground (Hollows), then at the node (its champion)
  await near(n, K.x + 45, K.z); await tick(h, n, 'B1', FIGHT / 2)
  await near(n, K.x - 8, K.z + 3); await tick(h, n, 'B2', FIGHT / 2)
  const c1 = await census(h)
  console.log('   H census B - A (top 15):'); for (const [k, d] of diff(c0, c1)) console.log(`     ${d > 0 ? '+' : ''}${d} ${k}`)
  ok(H.some(s => s.ph.startsWith('B') && s.dist > 90) && N.some(s => s.ph.startsWith('B') && (s.hollows > 0 || s.champ !== '-')), `1. a far fight: N saw Hollows / a champion with H 90+ m off (N max hollows ${Math.max(...N.map(s => s.hollows))}, champs ${[...new Set(N.map(s => s.champ))].join(' ')})`)
  // C: N home again
  await near(n, me.x + 3, me.z + 3); await tick(h, n, 'C', IDLE)
  const c2 = await census(h)
  console.log('   H census C - A (top 15):'); for (const [k, d] of diff(c0, c2)) console.log(`     ${d > 0 ? '+' : ''}${d} ${k}`)
  const A = H.filter(s => s.ph === 'A'), C = H.filter(s => s.ph === 'C'), mx = (l: S[], f: (s: S) => number) => Math.max(...l.map(f))
  const lastC = C[C.length - 1]
  ok(lastC.geo <= mx(A, s => s.geo) + 40 + 4 * Math.max(0, lastC.hollows), `2. H geometries back: A max ${mx(A, s => s.geo)} -> C end ${lastC.geo} (B max ${mx(H, s => s.geo)}, hollows ${lastC.hollows})`)
  ok(lastC.tex <= mx(A, s => s.tex) + 8, `2. H textures back: A max ${mx(A, s => s.tex)} -> C end ${lastC.tex} (B max ${mx(H, s => s.tex)})`)
  ok(lastC.heap - A[0].heap < 25, `3. H JS heap A ${A[0].heap} -> C ${lastC.heap} MB (B max ${mx(H, s => s.heap)})`)
} catch (e) { ok(false, `run: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `4. no page errors (${errs.length})${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
