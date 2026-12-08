// BETA M257 s10 (world-M257s10, 12-08): WHAT HOLDS THE JS HEAP that climbed ~45 MB per Wilds round trip in m508-gpu-walk-check
// (edesk 1208-205435: plot heap 135 -> 200 -> 229 -> 291 MB, GL bytes flat). Same path as m508 (Green -> walk ~230 m into the plot ->
// a far Wilds point, look 4 ways -> home -> walk in, --cycles times in ONE page), but the heap is read the honest way: a FORCED GC
// (HeapProfiler.collectGarbage) then CDP Performance.getMetrics JSHeapUsedSize, at the plot after every trip. No page-side probe by
// default: no __THREE_DEVTOOLS__ hook, no GL wrappers, no leak-finder Map (m508's probe keeps every Scene it ever saw in an array and
// every geometry/material/texture its read() ever traversed in a strong Map = a retainer the GAME does not have).
// --probe m508: installs m508's hook + leak finder and runs its scene read at every sample (the A/B leg: does the instrument hold it?).
// --snap: heap snapshots at the plot after trip 1 and after the last trip; objects NEW in the last one (stable snapshot ids) are
// aggregated by type:name, and the top groups print their retainer chains (first strong retainer, up to the GC root) = the retainer by name.
// ASSERTS: A plot heap (after forced GC) after the last trip within +BUDGET MB (20) of the one after trip 1; B 0 page errors.
//   tools/edesk-check.sh scripts/m257-trip-heap.mts [--cycles 3] [--snap] [--probe m508] [--budget 20]
import puppeteer, { type CDPSession } from 'puppeteer-core'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
import { WILDS_DIR } from './lib/wilds-data.mts'
import { installGameClock, waitFor, waitGameSeconds, walkUntilNoProgress } from './lib/game-time.mts'
// a snapshot of a 200+ MB heap parses to several GB: re-run this script in a node with room (once)
if (process.argv.includes('--snap') && !process.env.M257_TRIP_CHILD) {
  const r = spawnSync(process.execPath, [...process.execArgv, ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, M257_TRIP_CHILD: '1', NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --max-old-space-size=7000`.trim() } })
  process.exit(r.status ?? 1)
}
const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), CYCLES = Number(flag('--cycles', '3')), WALK = Number(flag('--walk', '230'))
const PROBE = flag('--probe', ''), SNAP = process.argv.includes('--snap'), BUDGET = Number(flag('--budget', '20')), Q = flag('--q', '')
const DIR = flag('--out', 'docs/looks/m257-s10-2026-12-08'); mkdirSync(DIR, { recursive: true })
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const fails: string[] = []; const ok = (c: boolean, m: string) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails.push(m) }
const errs: string[] = []
const tiles = (JSON.parse(readFileSync(WILDS_DIR + 'tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number; nodes: { x: number; z: number }[] }[] }).tiles
const far = tiles.filter(t => t.nodes.length && Math.max(Math.abs(t.tx), Math.abs(t.ty)) >= 3).sort((a, b) => Math.max(Math.abs(a.tx), Math.abs(a.ty)) - Math.max(Math.abs(b.tx), Math.abs(b.ty)))[0]
const FAR = { x: far.tx * 1000 + far.nodes[0].x, z: far.ty * 1000 + far.nodes[0].z }

const br = await puppeteer.launch({ env: { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } as Record<string, string>,
  protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--enable-precise-memory-info', '--window-size=1280,800', '--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] })
const p = await br.newPage()
p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.setViewport({ width: 1280, height: 800 })
await p.evaluateOnNewDocument('window.__name = (f) => f')
if (PROBE === 'm508') await p.evaluateOnNewDocument(() => {   // m508's retention, verbatim in effect: every scene + everything it ever traversed
  const w = window as any, hub = new EventTarget(), seen: any = { scenes: [], renderers: [] }
  hub.addEventListener('observe', (e: Event) => { const d = (e as CustomEvent).detail; if (d?.isScene) seen.scenes.push(d); if (d?.render && d?.domElement) seen.renderers.push(d) })
  w.__THREE_DEVTOOLS__ = hub; w.__probe = seen
  const seenO = new Map<any, { gone: boolean }>()
  const track = (x: any) => { if (!x || seenO.has(x)) return; const e = { gone: false }; seenO.set(x, e); x.addEventListener?.('dispose', () => { e.gone = true }) }
  w.__m508read = () => { let s: any = null, best = -1; for (const sc of seen.scenes) { let n = 0; sc.traverse(() => n++); if (n > best) { best = n; s = sc } }
    s?.traverse((o: any) => { if (o.geometry) track(o.geometry); for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) { track(m); for (const k in m) if (m[k]?.isTexture) track(m[k]) } })
    return seenO.size }
})
await p.evaluateOnNewDocument((tut: unknown) => {
  localStorage.setItem('ather:epoch', '2'); localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut))
  const owned: string[] = []; for (let i = 0; i < 15; i++) for (let j = 0; j < 15; j++) owned.push(`${i},${j}`)
  localStorage.setItem('ather.garden.v1', JSON.stringify({ owned, grey: 0, pages: 9, layout: 3 }))
}, TUT)
const clk = await installGameClock(p)
const cdp: CDPSession = await p.createCDPSession()
await cdp.send('Performance.enable')

const pos = () => p.evaluate(() => { const s = (window as any).__ather.state(); return { x: s.px ?? s.x, z: s.pz ?? s.z } }) as Promise<{ x: number; z: number }>
const touch = () => PROBE === 'm508' ? p.evaluate(() => (window as any).__m508read?.()).catch(() => null) : Promise.resolve(null)
async function heap(tag: string) {   // forced GC, then CDP-only reads
  await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage')
  const M = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]))
  const d = await cdp.send('Memory.getDOMCounters') as { nodes: number; jsEventListeners: number; documents: number }
  const zone = await p.evaluate(() => (window as any).__ather?.zone?.() ?? null).catch(() => null)
  const r = { tag, zone, heapMB: +(M.JSHeapUsedSize / 1048576).toFixed(1), nodes: d.nodes, listeners: d.jsEventListeners, docs: d.documents }
  console.log(`  ${tag.padEnd(16)} ${JSON.stringify(r)}`); return r
}
async function walkInto(tag: string) {
  const from = await pos(), aim = Math.min(WALK, Math.hypot(from.x, from.z) - 2)
  await p.evaluate((y: number) => (window as any).__ather.look?.(y, -0.05), Math.atan2(from.x, from.z))
  let walked = 0, nextAt = 0
  await p.keyboard.down('KeyW')
  try {
    await walkUntilNoProgress(clk, { dist: async () => { const s = await pos(); walked = Math.hypot(s.x - from.x, s.z - from.z); if (walked >= nextAt) { nextAt += 25; await touch() } return aim - walked },
      done: async () => walked >= aim, stallGameS: 8, capRealS: 900 })
  } finally { await p.keyboard.up('KeyW') }
  await waitGameSeconds(clk, 4, { capRealS: 120 }); await touch()
  return heap(`${tag} in`)
}

// ---- heap snapshot: stream it to a file, parse once, keep only the arrays we need
async function snapshot(path: string) {
  const chunks: string[] = []; const on = (e: { chunk: string }) => chunks.push(e.chunk)
  cdp.on('HeapProfiler.addHeapSnapshotChunk', on)
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false } as never); cdp.off('HeapProfiler.addHeapSnapshotChunk', on)
  const s = JSON.parse(chunks.join('')); chunks.length = 0
  void path; return s
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function diffSnap(A: any, B: any) {
  const nf = B.snapshot.meta.node_fields as string[], ef = B.snapshot.meta.edge_fields as string[], NT = B.snapshot.meta.node_types[0] as string[], ET = B.snapshot.meta.edge_types[0] as string[]
  const N = nf.length, EF = ef.length, iT = nf.indexOf('type'), iN = nf.indexOf('name'), iI = nf.indexOf('id'), iS = nf.indexOf('self_size'), iC = nf.indexOf('edge_count')
  const eT = ef.indexOf('type'), eN = ef.indexOf('name_or_index'), eTo = ef.indexOf('to_node')
  const old = new Set<number>(); { const a = A.nodes as number[], aN = (A.snapshot.meta.node_fields as string[]).length, aI = (A.snapshot.meta.node_fields as string[]).indexOf('id'); for (let i = 0; i < a.length; i += aN) old.add(a[i + aI]) }
  const nodes = B.nodes as number[], edges = B.edges as number[], str = B.strings as string[], nn = nodes.length / N
  const first = new Int32Array(nn + 1); for (let i = 0; i < nn; i++) first[i + 1] = first[i] + nodes[i * N + iC] * EF
  const cnt = new Int32Array(nn + 1), owner = new Int32Array(edges.length / EF)
  for (let i = 0; i < nn; i++) for (let e = first[i]; e < first[i + 1]; e += EF) { owner[e / EF] = i; cnt[edges[e + eTo] / N + 1]++ }
  for (let i = 0; i < nn; i++) cnt[i + 1] += cnt[i]
  const rev = new Int32Array(edges.length / EF), fill = cnt.slice(); for (let k = 0; k < edges.length / EF; k++) { const to = edges[k * EF + eTo] / N; rev[fill[to]++] = k }
  const nm = (i: number) => `${NT[nodes[i * N + iT]]}:${String(str[nodes[i * N + iN]]).replace(/\s+/g, ' ').slice(0, 60)}`
  const en = (k: number) => { const t = ET[edges[k * EF + eT]], v = edges[k * EF + eN]; return `${t}:${t === 'element' || t === 'hidden' ? v : String(str[v]).slice(0, 40)}` }
  const isNew = (i: number) => !old.has(nodes[i * N + iI])
  const agg = new Map<string, { n: number; b: number; ids: number[] }>()
  let newB = 0
  for (let i = 0; i < nn; i++) { if (!isNew(i)) continue; const t = NT[nodes[i * N + iT]]; if (t === 'synthetic') continue
    const b = nodes[i * N + iS]; newB += b; const k = nm(i); const g = agg.get(k) ?? { n: 0, b: 0, ids: [] }; g.n++; g.b += b; if (g.ids.length < 400) g.ids.push(i); agg.set(k, g) }
  console.log(`SNAP new objects since trip 1: ${[...agg.values()].reduce((a, g) => a + g.n, 0)} = ${(newB / 1048576).toFixed(1)} MB self`)
  const top = [...agg.entries()].sort((a, b) => b[1].b - a[1].b).slice(0, 14)
  for (const [k, g] of top) console.log(`  ${(g.b / 1048576).toFixed(2).padStart(7)} MB  x${g.n}  ${k}`)
  // retainer signature of a new object = its first strong retainers up to the first OLD (pre-trip-1) object (= what the old world holds it by)
  const up = (i: number) => { for (let r = cnt[i]; r < cnt[i + 1]; r++) { const k = rev[r], e = en(k); if (e.startsWith('weak') || e.startsWith('shortcut')) continue; return { o: owner[k], e } } return null }
  const chainTo = (i: number, max: number) => { const out: string[] = []; const seen = new Set([i]); let cur = i
    for (let d = 0; d < max; d++) { const u = up(cur); if (!u || seen.has(u.o)) break; seen.add(u.o); out.push(`<-[${u.e}]- ${nm(u.o)}${isNew(u.o) ? '' : ' (OLD)'}`); cur = u.o; if (!isNew(cur) && d >= 2) break }
    return out }
  for (const [k, g] of top.slice(0, 6)) {
    const sig = new Map<string, number>()
    for (const i of g.ids) { const c = chainTo(i, 30); const old1 = c.findIndex(x => x.endsWith('(OLD)')); const s = (old1 >= 0 ? c.slice(Math.max(0, old1 - 2), old1 + 1) : c.slice(-3)).join(' '); sig.set(s, (sig.get(s) ?? 0) + 1) }
    console.log(`RETAINERS of ${k} (${g.ids.length} sampled), by the hold the OLD heap has on them:`)
    for (const [s, n] of [...sig.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)) console.log(`   x${n} ${s}`)
    console.log(`   one full chain: ${chainTo(g.ids[g.ids.length - 1], 18).join(' ')}`)
  }
}

const plots: Awaited<ReturnType<typeof heap>>[] = []
let snapA: unknown = null
try {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&home=1${Q}`, { waitUntil: 'load', timeout: 400000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 400000, polling: 1000 })
  await waitGameSeconds(clk, 4, { capRealS: 120 })
  await dismissStartCard(p, 30000).catch(() => false)
  if ((await p.evaluate(() => (window as any).__ather.zone())) !== 'plot') { await p.evaluate(() => (window as any).__ather.travel({ kind: 'home' })); await waitGameSeconds(clk, 6, { capRealS: 180 }) }
  console.log(`probe=${PROBE || 'none'} · far Wilds point ${far.name} ${JSON.stringify(FAR)}`)
  await heap('boot green')
  for (let c = 1; c <= CYCLES; c++) {
    plots.push(await walkInto(`c${c} plot`))
    if (c === 2 && SNAP) { snapA = await snapshot(`${DIR}/a.heapsnapshot`); console.log('  snapshot A taken (plot after trip 1)') }
    await wildsAt(p, FAR.x, FAR.z, { pin: false, log: false, settle: 6000 })
    for (let h = 0; h < 4; h++) { await p.evaluate((y: number) => (window as any).__ather.look?.(y, -0.02), h * Math.PI / 2); await waitGameSeconds(clk, 4, { capRealS: 120 }); await touch() }
    await heap(`c${c} wilds`)
    await p.evaluate(() => (window as any).__ather.travel({ kind: 'home' }))
    await waitFor(clk, async () => (await p.evaluate(() => (window as any).__ather.zone())) === 'plot', { gameS: 30, capRealS: 300 })
    await waitGameSeconds(clk, 4, { capRealS: 120 }); await touch()
  }
  plots.push(await walkInto(`c${CYCLES + 1} plot`))
  // plots[0] = before any trip; plots[1] = after trip 1 (its one-time caches loaded); last = after the last trip
  const a = plots[1], b = plots[plots.length - 1]
  console.log(`PLOT heap after forced GC by trip: ${plots.map(x => x.heapMB).join(' -> ')} MB · listeners ${plots.map(x => x.listeners).join(' -> ')} · nodes ${plots.map(x => x.nodes).join(' -> ')}`)
  ok(b.heapMB - a.heapMB <= BUDGET, `A plot heap after the last trip vs after trip 1: ${a.heapMB} -> ${b.heapMB} MB (+${(b.heapMB - a.heapMB).toFixed(1)}, budget +${BUDGET}; ${((b.heapMB - a.heapMB) / Math.max(1, CYCLES - 1)).toFixed(1)} MB/trip)`)
  if (SNAP && snapA) { const snapB = await snapshot(`${DIR}/b.heapsnapshot`); diffSnap(snapA, snapB) }
} catch (e) { fails.push(`threw: ${String(e).slice(0, 300)}`); console.log('FAIL threw', e) }
ok(!errs.length, `B page errors ${errs.length}${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
writeFileSync(`${DIR}/trip-heap-${PROBE || 'none'}.json`, JSON.stringify({ far: far.name, plots }, null, 1))
await br.close()
console.log(fails.length ? `M257s10 FAIL ${fails.length}` : 'M257s10 ALL PASS')
process.exit(fails.length ? 1 : 0)
