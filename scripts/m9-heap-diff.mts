// BETA M9 (11-21 pm) / M446 s45 (12-12, v2): WHAT does the page keep after the Wilds? beta-m9-heap on v2 (s44, edesk
// 1211-215550) read home 105.5 MB vs the warm plot 76.3 MB (+38%). This takes the SAME path as beta-m9-heap (keeper past the
// tutorial with a folded garden, so home = the plot; a first Wilds visit, then the WARM plot is the baseline), then a Wilds stretch,
// then home past WILDS_RELEASE_MS, and names what stayed:
//   1 · counts at each stop: forced-GC JS heap, DOM nodes / JS listeners, renderer geometries / textures / programs (__glMemory),
//       Wilds tiles held (wildsLoaded), and a scene census by path (__programOwners: meshes with a live program, by their top 3 names)
//   2 · heap snapshot WARM PLOT vs HOME: self size by constructor (what KIND grew), then objects NEW since the warm plot (stable
//       snapshot ids) by type:name, and for the top groups their retainer chains up to the first OLD object (WHO holds them)
// Diagnostic, no asserts (beta-m9-heap is the check). Snapshots are parsed one at a time (A keeps only its id set + aggregates).
//   tools/edesk-check.sh scripts/m9-heap-diff.mts [--wilds-min 3] [--home-sec 90] [--top 15] [--url https://ather.games]
import puppeteer from 'puppeteer-core'
import { spawnSync } from 'node:child_process'
import { createWriteStream, readFileSync, mkdirSync, rmSync } from 'node:fs'
import { GREG_WAYMARK } from '../src/app/shimmer/open/ather/waymarks'
import { dismissStartCard } from './lib/start-card.mts'
if (!process.env.M9_DIFF_CHILD) {   // a snapshot of a ~100 MB heap parses to GBs: re-run in a node with room (once)
  const r = spawnSync(process.execPath, [...process.execArgv, ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, M9_DIFF_CHILD: '1', NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --max-old-space-size=6000`.trim() } })
  process.exit(r.status ?? 1)
}
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), WMIN = Number(flag('--wilds-min', '3')), TOP = Number(flag('--top', '15'))
const HOME_S = Number(flag('--home-sec', '90'))   // past WILDS_RELEASE_MS (60 s, a wall-clock setTimeout), so home is read after the release
const [VW, VH] = flag('--size', '1280x800').split('x').map(Number)   // desktop only (M305)
const dir = flag('--out', '/tmp/m9-heap-diff'); mkdirSync(dir, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await br.newPage(); await p.setViewport({ width: VW, height: VH })
await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
// M208: home is the Glade until Greg folds the garden; seed one past the tutorial (same seed as beta-m9-heap)
await p.evaluateOnNewDocument(() => { if (!localStorage.getItem('open.tutorial.v1')) localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true })) })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
const cdp = await p.createCDPSession(); await cdp.send('HeapProfiler.enable')
const A = (fn: string, ...a: unknown[]) => p.evaluate((f: string, args: unknown[]) => (window as any).__ather[f](...args), fn, a)
const zone = () => p.evaluate(() => (window as any).__ather?.zone?.() ?? null)
const hold = async (key: string, ms: number) => { await p.keyboard.down(key); await sleep(ms); await p.keyboard.up(key) }
const walkLoop = async () => { for (const [k, ms] of [['KeyW', 3000], ['KeyD', 1500], ['KeyW', 3000], ['KeyA', 1500], ['KeyS', 3000]] as const) await hold(k, ms) }
const playFor = async (ms: number, play: () => Promise<void>) => { const end = Date.now() + ms; while (Date.now() < end) { await play().catch(() => {}); await sleep(300) } }
const greg = { kind: 'waymark', w: GREG_WAYMARK }
const toWilds = async () => {
  for (let k = 0; k < 40 && (await zone()) !== 'wilds'; k++) { await A('travel', greg); await sleep(4000) }
  await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 120000 }); await sleep(4000)
}
const toHome = async () => {
  for (let k = 0; k < 12 && (await zone()) !== 'plot'; k++) { await A('travel', { kind: 'home' }); await p.waitForFunction(() => (window as any).__ather.zone() === 'plot', { timeout: 20000 }).catch(() => {}) }
  if ((await zone()) !== 'plot') { console.log(`home never reached: zone ${await zone()}`); await br.close(); process.exit(1) }
}

// ---- 1 · counts at a stop
type Census = Map<string, { n: number; inst: number }>
const stats = async (label: string) => {
  for (let i = 0; i < 3; i++) { await cdp.send('HeapProfiler.collectGarbage'); await sleep(300) }
  const used = (await cdp.send('Runtime.getHeapUsage') as { usedSize: number }).usedSize   // s45: Performance.getMetrics needs Performance.enable (read null)
  const d = await cdp.send('Memory.getDOMCounters') as { nodes: number; jsEventListeners: number }
  const r = await p.evaluate(() => { const g = window as any
    const owners = (g.__programOwners?.() ?? []) as { path: string; inst: boolean; n?: number; geo?: string }[]
    const cen: Record<string, { n: number; inst: number }> = {}
    for (const o of owners) { const k = o.path.split('/').filter(Boolean).slice(0, 4).join('/') + ` [${o.geo ?? '?'}]`; const e = cen[k] ??= { n: 0, inst: 0 }; e.n++; if (o.inst) e.inst += o.n ?? 0 }
    return { gl: g.__glMemory?.() ?? null, tiles: (g.__ather?.wildsLoaded?.() ?? []).length, meshes: owners.length, cen } })
  const row = { label, zone: await zone(), heapMB: +(used / 1048576).toFixed(1), nodes: d.nodes, listeners: d.jsEventListeners, gl: r.gl, tiles: r.tiles, meshes: r.meshes }
  console.log(`STOP ${JSON.stringify(row)}`)
  return { ...row, cen: new Map(Object.entries(r.cen)) as Census }
}
const censusDiff = (a: Census, b: Census, title: string) => {
  const keys = new Set([...a.keys(), ...b.keys()])
  const rows = [...keys].map(k => ({ k, dn: (b.get(k)?.n ?? 0) - (a.get(k)?.n ?? 0), di: (b.get(k)?.inst ?? 0) - (a.get(k)?.inst ?? 0), n: b.get(k)?.n ?? 0 })).filter(r => r.dn || r.di)
  rows.sort((r, s) => Math.abs(s.dn) - Math.abs(r.dn))
  console.log(`\n== SCENE ${title}: ${rows.length} paths changed`)
  for (const r of rows.slice(0, TOP)) console.log(`  ${String(r.dn >= 0 ? '+' + r.dn : r.dn).padStart(6)} meshes (now ${r.n})  ${r.di ? `inst ${r.di >= 0 ? '+' : ''}${r.di} ` : ''}${r.k}`)
}

// ---- 2 · heap snapshots
const takeSnap = async (label: string) => {
  for (let i = 0; i < 3; i++) { await cdp.send('HeapProfiler.collectGarbage'); await sleep(300) }
  const file = `${dir}/${label}.heapsnapshot`, out = createWriteStream(file)
  const onChunk = (e: { chunk: string }) => out.write(e.chunk)
  cdp.on('HeapProfiler.addHeapSnapshotChunk', onChunk)
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false, captureNumericValue: false } as any)
  cdp.off('HeapProfiler.addHeapSnapshotChunk', onChunk)
  await new Promise<void>(r => out.end(() => r()))
  return file
}
type Agg = { total: number; byKey: Map<string, { size: number; count: number }>; ids: Set<number> }
const aggOf = (s: any): Agg => {
  const f: string[] = s.snapshot.meta.node_fields, types: string[] = s.snapshot.meta.node_types[0], N = f.length
  const iT = f.indexOf('type'), iN = f.indexOf('name'), iS = f.indexOf('self_size'), iI = f.indexOf('id'), nodes: number[] = s.nodes, strs: string[] = s.strings
  const agg: Agg = { total: 0, byKey: new Map(), ids: new Set() }
  for (let o = 0; o < nodes.length; o += N) {
    const t = types[nodes[o + iT]], name = strs[nodes[o + iN]] ?? '', size = nodes[o + iS]
    agg.total += size; agg.ids.add(nodes[o + iI])
    const isStr = t === 'string' || t === 'concatenated string' || t === 'sliced string'
    const key = isStr ? '(strings)' : t === 'object' || t === 'native' || t === 'closure' ? `${t}:${name.slice(0, 60)}` : `(${t})${t === 'array' || t === 'hidden' || t === 'code' ? '' : ':' + name.slice(0, 40)}`
    const e = agg.byKey.get(key) ?? { size: 0, count: 0 }; e.size += size; e.count++; agg.byKey.set(key, e)
  }
  return agg
}
const kindDiff = (a: Agg, b: Agg, title: string) => {
  const keys = new Set([...a.byKey.keys(), ...b.byKey.keys()])
  const rows = [...keys].map(k => { const x = a.byKey.get(k) ?? { size: 0, count: 0 }, y = b.byKey.get(k) ?? { size: 0, count: 0 }; return { k, d: y.size - x.size, dc: y.count - x.count } })
  rows.sort((r, s) => s.d - r.d)
  console.log(`\n== KINDS ${title}: self total ${((b.total - a.total) / 1048576).toFixed(2)} MB`)
  for (const r of rows.slice(0, TOP)) console.log(`  ${(r.d / 1048576).toFixed(2).padStart(7)} MB  ${String(r.dc >= 0 ? '+' + r.dc : r.dc).padStart(8)}  ${r.k}`)
}
// objects new in B (not in A by snapshot id), by type:name, with retainer chains to the first OLD object (m257-trip-heap's pass)
function newWithRetainers(old: Set<number>, B: any) {
  const nf = B.snapshot.meta.node_fields as string[], ef = B.snapshot.meta.edge_fields as string[], NT = B.snapshot.meta.node_types[0] as string[], ET = B.snapshot.meta.edge_types[0] as string[]
  const N = nf.length, EF = ef.length, iT = nf.indexOf('type'), iN = nf.indexOf('name'), iI = nf.indexOf('id'), iS = nf.indexOf('self_size'), iC = nf.indexOf('edge_count')
  const eT = ef.indexOf('type'), eN = ef.indexOf('name_or_index'), eTo = ef.indexOf('to_node')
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
  console.log(`\n== NEW objects at HOME since the warm plot: ${[...agg.values()].reduce((a, g) => a + g.n, 0)} = ${(newB / 1048576).toFixed(1)} MB self`)
  const top = [...agg.entries()].sort((a, b) => b[1].b - a[1].b).slice(0, TOP)
  for (const [k, g] of top) console.log(`  ${(g.b / 1048576).toFixed(2).padStart(7)} MB  x${g.n}  ${k}`)
  const up = (i: number) => { for (let r = cnt[i]; r < cnt[i + 1]; r++) { const k = rev[r], e = en(k); if (e.startsWith('weak') || e.startsWith('shortcut')) continue; return { o: owner[k], e } } return null }
  const chainTo = (i: number, max: number) => { const out: string[] = []; const seen = new Set([i]); let cur = i
    for (let d = 0; d < max; d++) { const u = up(cur); if (!u || seen.has(u.o)) break; seen.add(u.o); out.push(`<-[${u.e}]- ${nm(u.o)}${isNew(u.o) ? '' : ' (OLD)'}`); cur = u.o; if (!isNew(cur) && d >= 2) break }
    return out }
  for (const [k, g] of top.slice(0, 8)) {
    const sig = new Map<string, number>()
    for (const i of g.ids) { const c = chainTo(i, 30); const old1 = c.findIndex(x => x.endsWith('(OLD)')); const s = (old1 >= 0 ? c.slice(Math.max(0, old1 - 3), old1 + 1) : c.slice(-4)).join(' '); sig.set(s, (sig.get(s) ?? 0) + 1) }
    console.log(`RETAINERS of ${k} (${g.ids.length} sampled), by the hold the OLD heap has on them:`)
    for (const [s, n] of [...sig.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)) console.log(`   x${n} ${s}`)
    console.log(`   one full chain: ${chainTo(g.ids[g.ids.length - 1], 22).join(' ')}`)
  }
}

await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
await p.waitForFunction(() => !!(window as any).__ather?.zone, { timeout: 240000 }); await sleep(3000)
await dismissStartCard(p)
if ((await zone()) !== 'plot') await toHome()
await playFor(30000, async () => { await walkLoop(); await A('tp', 0, 8, 0) })
const cold = await stats('cold-plot')
// the warm plot (beta-m9-heap's baseline): after a first Wilds visit and a home stay past the release
await toWilds(); await playFor(30000, walkLoop)
await toHome(); await playFor(HOME_S * 1000, walkLoop)
const warm = await stats('warm-plot')
const fileA = await takeSnap('warm-plot')
let aggA: Agg | null = (() => { const s = JSON.parse(readFileSync(fileA, 'utf8')); return aggOf(s) })(); rmSync(fileA)
await toWilds()
let i = 0
await playFor(WMIN * 60000, async () => {   // beta-m9-heap's play: every 4th turn a waymark trip home and back, else wake a node, cast, shoot, walk
  if (i % 4 === 3) { i++
    await A('travel', { kind: 'home' }); await p.waitForFunction(() => (window as any).__ather.zone() === 'plot', { timeout: 60000 }); await sleep(2000)
    await A('travel', greg); await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 60000 }); await sleep(2000); return }
  const ns = await A('nodes') as { x: number; z: number }[] | undefined, n = ns?.[(i++ * 3) % Math.max(1, ns?.length ?? 1)]
  if (n) await A('tp', n.x + 22, n.z + 22, 0.8)
  await p.keyboard.press('KeyQ'); await sleep(400); await p.keyboard.press('KeyR'); await sleep(600)
  for (let s = 0; s < 4; s++) { await p.mouse.down(); await sleep(120); await p.mouse.up(); await sleep(350) }
  await A('setMana', 100); await walkLoop()
  await p.evaluate(() => { const c = (window as any).__ather.combat(); if (c?.keeper) c.keeper.hp = c.keeper.maxHp })
})
const wilds = await stats('wilds')
await toHome(); await playFor(HOME_S * 1000, walkLoop)
const home = await stats('home')
const fileB = await takeSnap('home')
await br.close()
censusDiff(warm.cen, home.cen, 'HOME minus WARM PLOT')
censusDiff(warm.cen, wilds.cen, 'WILDS minus WARM PLOT')
censusDiff(cold.cen, warm.cen, 'WARM minus COLD PLOT')
{ const B = JSON.parse(readFileSync(fileB, 'utf8')); const aggB = aggOf(B)
  kindDiff(aggA!, aggB, 'HOME minus WARM PLOT')
  const old = aggA!.ids; aggA = null
  newWithRetainers(old, B) }
console.log(`\nheap MB cold ${cold.heapMB} · warm ${warm.heapMB} · wilds ${wilds.heapMB} · home ${home.heapMB} (${((home.heapMB / warm.heapMB) * 100 - 100).toFixed(1)}% vs warm)`)
console.log(`page errors: ${errs.length}${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
