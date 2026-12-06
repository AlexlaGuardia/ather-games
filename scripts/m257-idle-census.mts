// M257 s6 (sprites-M257s6, 12-06): NAME THE SYSTEM behind the idle Wilds climb (s5: ~4 MB/min with the keeper standing still and
// nothing evaluating; blink_gc + malloc). EliteDesk only (it renders the Wilds): tools/edesk-check.sh scripts/m257-idle-census.mts --min 20
// One headless Chrome, 1280x800, fresh profile, the s5 seed (saves stubbed, tutorial done, a throwaway party code = presence live),
// keeper at Greg, NO movement. Each --every s (60): forced GC (HeapProfiler.collectGarbage), then CDP-only reads (no Runtime.evaluate,
// so the probe compiles no script = s3's probe leak can't recur): Performance.getMetrics (Nodes / JSEventListeners / Documents /
// LayoutObjects / JSHeapUsedSize ...), Memory.getDOMCounters, renderer RSS / private from /proc. A memory-infra dump (browser target)
// at start, mid and end prints every renderer allocator >= 0.25 MB (blink_gc arenas, partition_alloc partitions, malloc, v8 spaces),
// and the END line diffs them against start = the growing allocator by name. --snap: a heap snapshot at start + end, aggregated by
// constructor (count / self MB), top growers printed (names the Oilpan wrapper type: Detached HTML*, Event, CSS*, ...).
// rAF frames are counted by a tiny page hook and read twice (start, end) so growth can be stated per minute AND per 1000 frames.
// Bisect: --q '&blobs=0&wisps=0...' appends URL flags. Prints SLOPE lines; exit 0 unless the page never reached the Wilds.
import puppeteer, { type CDPSession } from 'puppeteer-core'
import { readFileSync } from 'fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const NOPARTY = process.argv.includes('--noparty')   // no party code = no private-instance socket (bisect leg)
const MIN = +flag('--min', '20'), EVERY = +flag('--every', '60'), Q = flag('--q', ''), SNAP = process.argv.includes('--snap') || process.argv.includes('--trace'), TRACE = flag('--trace', '')
const URL0 = flag('--url', 'https://ather.games/shimmer/open/ather?hour=14&waymark=greg') + Q
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const t00 = Date.now(), log = (...a: unknown[]) => console.log(`${((Date.now() - t00) / 60000).toFixed(1).padStart(5)}m`, ...a)
const CODE = 'MV' + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z2-9]/g, 'X')
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true }
const SEED = `(() => { if (location.protocol !== 'https:') return
  { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
  { let n = 0; const tick = () => { n++; requestAnimationFrame(tick) }; requestAnimationFrame(tick); window.__m257raf = () => n }
  if (sessionStorage.getItem('m257s6')) return; sessionStorage.setItem('m257s6', '1')
  localStorage.setItem('ather:shimmer:birthRune', 'star'); ${NOPARTY ? "localStorage.removeItem('ather:mp:party')" : `localStorage.setItem('ather:mp:party', ${JSON.stringify(CODE)})`}
  localStorage.setItem('open.tutorial.v1', ${JSON.stringify(JSON.stringify(TUT))})
  localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 })) })()`

// --trace <closure name>: for every live closure of that name, the object that holds it as a property (a state), that state's
// `scene` (an r3f portal store's container) grouped by its type/name; plus one full retainer chain (non-weak edges) of the newest
// don't guess the subscriber: this prints who holds it.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function traceSnap(s: any, target: string) {
  const nf = s.snapshot.meta.node_fields as string[], ef = s.snapshot.meta.edge_fields as string[], NT = s.snapshot.meta.node_types[0] as string[], ET = s.snapshot.meta.edge_types[0] as string[]
  const N = nf.length, EF = ef.length, nodes = s.nodes as number[], edges = s.edges as number[], str = s.strings as string[]
  const iT = nf.indexOf('type'), iN = nf.indexOf('name'), iC = nf.indexOf('edge_count'), eT = ef.indexOf('type'), eN = ef.indexOf('name_or_index'), eTo = ef.indexOf('to_node')
  const nn = nodes.length / N, first = new Int32Array(nn + 1)
  for (let i = 0; i < nn; i++) first[i + 1] = first[i] + nodes[i * N + iC] * EF
  const cnt = new Int32Array(nn + 1), owner = new Int32Array(edges.length / EF)
  for (let i = 0; i < nn; i++) for (let e = first[i]; e < first[i + 1]; e += EF) { owner[e / EF] = i; cnt[edges[e + eTo] / N + 1]++ }
  for (let i = 0; i < nn; i++) cnt[i + 1] += cnt[i]
  const rev = new Int32Array(edges.length / EF), fill = cnt.slice()
  for (let k = 0; k < edges.length / EF; k++) { const to = edges[k * EF + eTo] / N; rev[fill[to]++] = k }
  const nm = (i: number) => `${NT[nodes[i * N + iT]]}:${String(str[nodes[i * N + iN]]).slice(0, 70)}`
  const en = (k: number) => { const t = ET[edges[k * EF + eT]], v = edges[k * EF + eN]; return `${t}:${t === 'element' || t === 'hidden' ? v : String(str[v]).slice(0, 40)}` }
  const out = (i: number) => { const r: [string, number][] = []; for (let e = first[i]; e < first[i + 1]; e += EF) r.push([en(e / EF), edges[e + eTo] / N]); return r }
  const prop = (i: number, p: string) => out(i).find(([e]) => e === `property:${p}`)?.[1]
  const sv = (i: number | undefined) => i === undefined ? '?' : NT[nodes[i * N + iT]] === 'string' || NT[nodes[i * N + iT]] === 'concatenated string' ? String(str[nodes[i * N + iN]]).slice(0, 40) : nm(i)
  const hits: number[] = []; for (let i = 0; i < nn; i++) if (NT[nodes[i * N + iT]] === 'closure' && str[nodes[i * N + iN]] === target) hits.push(i)
  const groups: Record<string, number> = {}
  for (const h of hits) for (let r = cnt[h]; r < cnt[h + 1]; r++) { const k = rev[r]; if (en(k) !== `property:${target}`) continue
    const st = owner[k], sc = prop(st, 'scene'); const key = sc === undefined ? `holder ${nm(st)} (no scene)` : `scene ${nm(sc)} type=${sv(prop(sc, 'type'))} name=${sv(prop(sc, 'name'))} children=${out(sc).find(([e]) => e === 'property:children') ? out(prop(sc, 'children')!).filter(([e]) => e.startsWith('element')).length : '?'}`
    groups[key] = (groups[key] ?? 0) + 1 }
  console.log(`TRACE ${target}: ${hits.length} live closures`)
  for (const [k, v] of Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`  x${v}  ${k}`)
  if (!hits.length) return
  let cur = hits[hits.length - 1]; const seen = new Set<number>([cur]); console.log(`  chain of ${nm(cur)}:`)
  for (let d = 0; d < 16; d++) { let pick = -1, via = ''
    for (let r = cnt[cur]; r < cnt[cur + 1]; r++) { const k = rev[r], e = en(k); if (e.startsWith('weak') || e.startsWith('shortcut')) continue; const o = owner[k]; if (seen.has(o)) continue; pick = o; via = e; break }
    if (pick < 0) break; seen.add(pick); cur = pick; console.log(`    <-[${via}]- ${nm(cur)} (retainers ${cnt[cur + 1] - cnt[cur]})`) }
}
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', defaultViewport: { width: 1280, height: 800 },
  args: ['--window-size=1280,800', '--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] })
let rc = 0
try {
  const page = (await br.pages())[0] ?? await br.newPage()
  const errs: string[] = []; page.on('pageerror', e => errs.push(String(e).slice(0, 160)))
  await page.evaluateOnNewDocument(SEED)
  const cdp = await page.createCDPSession(), bcdp = await br.target().createCDPSession()
  await cdp.send('Performance.enable')
  log(`url ${URL0}`)
  await page.goto(URL0, { waitUntil: 'domcontentloaded', timeout: 300000 })
  let ready = false
  for (let i = 0; i < 120 && !ready; i++) { await sleep(5000); ready = !!await page.evaluate(`window.__ather?.zone?.() === 'wilds' && (window.__groundBuilt?.() ?? 0) > 0 && !(window.__groundPending?.() ?? 0)`).catch(() => false) }
  if (!ready) { log('ABORT: never reached a built Wilds -- NOT a reading'); rc = 3; throw new Error('not ready') }
  const st0 = await page.evaluate(`(() => { const a = window.__ather?.state?.() ?? {}; return { x: Math.round(a.px), z: Math.round(a.pz), vis: document.visibilityState, raf: window.__m257raf?.() } })()`) as { raf: number }
  log('READY', JSON.stringify(st0)); await sleep(60000)   // settle the first minute (late loads) before the baseline

  const renderer = async () => {
    const r = await bcdp.send('SystemInfo.getProcessInfo') as { processInfo: { type: string, id: number }[] }
    const ids = r.processInfo.filter(p => p.type === 'renderer').map(p => p.id)
    let best = { pid: 0, rss: 0, priv: 0 }
    for (const pid of ids) { try {
      const s = readFileSync(`/proc/${pid}/smaps_rollup`, 'utf8'), kb = (k: string) => +(s.match(new RegExp(`^${k}:\\s+(\\d+)`, 'm'))?.[1] ?? 0)
      const rss = kb('Rss') / 1024, priv = (kb('Private_Dirty') + kb('Private_Clean')) / 1024
      if (rss > best.rss) best = { pid, rss, priv } } catch { /* gone */ } }
    return best
  }
  type Row = Record<string, number>
  const census = async (): Promise<Row> => {
    await cdp.send('HeapProfiler.collectGarbage')
    const m = (await cdp.send('Performance.getMetrics')).metrics, M = Object.fromEntries(m.map(x => [x.name, x.value]))
    const d = await cdp.send('Memory.getDOMCounters') as { documents: number, nodes: number, jsEventListeners: number }
    const r = await renderer()
    return { docs: d.documents, nodes: d.nodes, listeners: d.jsEventListeners, layoutObj: M.LayoutObjects, frames: M.Frames, heapMB: M.JSHeapUsedSize / 1048576,
      heapTotMB: M.JSHeapTotalSize / 1048576, layouts: M.LayoutCount, styles: M.RecalcStyleCount, rssMB: r.rss, privMB: r.priv }
  }
  const memdump = async (): Promise<Record<string, number>> => {
    const evs: { ph: string, pid: number, name: string, args?: { name?: string, dumps?: { allocators?: Record<string, { attrs?: Record<string, { value: string }> }> } } }[] = []
    let done!: () => void; const fin = new Promise<void>(r => { done = r })
    const onData = (e: { value: typeof evs }) => evs.push(...e.value), onDone = () => done()
    bcdp.on('Tracing.dataCollected', onData); bcdp.once('Tracing.tracingComplete', onDone)
    await bcdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['disabled-by-default-memory-infra'], excludedCategories: ['*'], memoryDumpConfig: { triggers: [] } } } as never)
    await sleep(1000); await bcdp.send('Tracing.requestMemoryDump', { deterministic: true, levelOfDetail: 'detailed' } as never); await sleep(1000)
    await bcdp.send('Tracing.end'); await Promise.race([fin, sleep(90000)]); bcdp.off('Tracing.dataCollected', onData)
    const names: Record<number, string> = {}; for (const e of evs) if (e.ph === 'M' && e.name === 'process_name') names[e.pid] = e.args?.name ?? ''
    const out: Record<string, number> = {}
    const hex = (a?: { value: string }) => a ? parseInt(a.value, 16) / 1048576 : 0
    for (const e of evs) { const A = e.args?.dumps?.allocators; if (e.ph !== 'v' || !A || !/Renderer/i.test(names[e.pid] ?? '')) continue
      for (const [k, x] of Object.entries(A)) { const eff = hex(x.attrs?.effective_size ?? x.attrs?.size); if (eff >= 0.25 && k.split('/').length <= 5) out[k] = Math.max(out[k] ?? 0, eff) } }
    return out
  }
  const snapshot = async () => {
    const chunks: string[] = []; const on = (e: { chunk: string }) => chunks.push(e.chunk)
    cdp.on('HeapProfiler.addHeapSnapshotChunk', on); await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false } as never); cdp.off('HeapProfiler.addHeapSnapshotChunk', on)
    const s = JSON.parse(chunks.join('')); const f = s.snapshot.meta.node_fields as string[], types = s.snapshot.meta.node_types[0] as string[]
    const N = f.length, iT = f.indexOf('type'), iN = f.indexOf('name'), iS = f.indexOf('self_size'), agg: Record<string, [number, number]> = {}
    for (let i = 0; i < s.nodes.length; i += N) { const t = types[s.nodes[i + iT]]; if (t !== 'object' && t !== 'native' && t !== 'closure') continue
      const k = `${t}:${String(s.strings[s.nodes[i + iN]]).slice(0, 60)}`; const a = agg[k] ??= [0, 0]; a[0]++; a[1] += s.nodes[i + iS] }
    if (TRACE) traceSnap(s, TRACE)
    return agg
  }
  const fmt = (r: Row) => Object.entries(r).map(([k, v]) => `${k} ${Number.isInteger(v) ? v : v.toFixed(1)}`).join(' | ')

  const md0 = await memdump(); log('MEMDUMP start', JSON.stringify(Object.fromEntries(Object.entries(md0).map(([k, v]) => [k, +v.toFixed(2)]))))
  const snap0 = SNAP ? await snapshot() : null
  const rows: { t: number, r: Row }[] = []
  const raf0 = await page.evaluate(`window.__m257raf?.() ?? 0`) as number, tA = Date.now()
  let mdMid: Record<string, number> | null = null
  for (let k = 0; k <= MIN * 60 / EVERY; k++) {
    if (k > 0) await sleep(EVERY * 1000)
    const r = await census(); rows.push({ t: (Date.now() - tA) / 60000, r }); log(`CENSUS ${k}`, fmt(r))
    if (!mdMid && (Date.now() - tA) / 60000 >= MIN / 2) { mdMid = await memdump(); log('MEMDUMP mid', JSON.stringify(Object.fromEntries(Object.entries(mdMid).filter(([key, v]) => v - (md0[key] ?? 0) >= 0.5).map(([key, v]) => [key, +(v - (md0[key] ?? 0)).toFixed(2)])))) }
  }
  const raf1 = await page.evaluate(`window.__m257raf?.() ?? 0`) as number, mins = (Date.now() - tA) / 60000
  const vis = await page.evaluate(`document.visibilityState`)
  log(`FRAMES ${raf1 - raf0} in ${mins.toFixed(1)} min = ${((raf1 - raf0) / mins / 60).toFixed(2)} fps, vis ${vis}`)
  // least-squares slope per minute, and per 1000 frames, for every census field; second-half slope = plateau test
  const slope = (pts: { t: number, v: number }[]) => { const n = pts.length; if (n < 2) return 0; const mt = pts.reduce((a, p) => a + p.t, 0) / n, mv = pts.reduce((a, p) => a + p.v, 0) / n
    let num = 0, den = 0; for (const p of pts) { num += (p.t - mt) * (p.v - mv); den += (p.t - mt) ** 2 } return den ? num / den : 0 }
  const fpm = (raf1 - raf0) / mins
  for (const key of Object.keys(rows[0].r)) {
    const all = rows.map(x => ({ t: x.t, v: x.r[key] })), half = all.slice(Math.floor(all.length / 2)), s = slope(all)
    log(`SLOPE ${key.padEnd(10)} ${all[0].v.toFixed(1)} -> ${all[all.length - 1].v.toFixed(1)}  ${s.toFixed(3)}/min (2nd half ${slope(half).toFixed(3)}/min)  ${(s / fpm * 1000).toFixed(3)}/1000 frames`)
  }
  const md1 = await memdump()
  const dd = Object.keys({ ...md0, ...md1 }).map(k => [k, (md1[k] ?? 0) - (md0[k] ?? 0)] as const).filter(([, v]) => Math.abs(v) >= 0.3).sort((a, b) => b[1] - a[1])
  log(`MEMDUMP end-start (MB over ${mins.toFixed(1)} min):`); for (const [k, v] of dd.slice(0, 40)) log(`  ${v >= 0 ? '+' : ''}${v.toFixed(2)}  ${k}  (${(md0[k] ?? 0).toFixed(1)} -> ${(md1[k] ?? 0).toFixed(1)})`)
  if (snap0) { const snap1 = await snapshot()
    const g = Object.keys({ ...snap0, ...snap1 }).map(k => [k, (snap1[k]?.[0] ?? 0) - (snap0[k]?.[0] ?? 0), ((snap1[k]?.[1] ?? 0) - (snap0[k]?.[1] ?? 0)) / 1048576] as const)
    log('SNAPSHOT top count growers:'); for (const [k, c, mb] of [...g].sort((a, b) => b[1] - a[1]).slice(0, 25)) log(`  +${c} (${mb.toFixed(2)} MB)  ${k}`)
    log('SNAPSHOT top size growers:'); for (const [k, c, mb] of [...g].sort((a, b) => b[2] - a[2]).slice(0, 15)) log(`  ${mb.toFixed(2)} MB (+${c})  ${k}`) }
  log(`page errors ${errs.length}${errs.length ? ': ' + errs.slice(0, 3).join(' / ') : ''}`)
  log('DONE')
} catch (e) { log('ERROR', String(e).slice(0, 300)); if (!rc) rc = 1 } finally { await br.close() }
process.exit(rc)
