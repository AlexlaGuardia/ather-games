// M257 s8 (sprites-M257s8, 12-06): the idle census against the REAL-GPU Chrome (perf_probe.sh's Windows Chrome on the EliteDesk,
// UHD 630), so the residual idle climb (s7: renderer +7 MB/min standing still) can be stated PER FRAME, and each bisect leg is a
// slope on real frames. Plain Node 22+ (global WebSocket), no deps: run on WINDOWS node (the debug port binds Windows 127.0.0.1).
//   perf_probe.sh start --windows 1 --url about:blank --tag m257s8
//   ssh ajin@edesk "... M257_Q='&wisps=0' M257_MIN=8 M257_SNAP=1 '/mnt/c/Program Files/nodejs/node.exe' 'C:\...\m257-gpu-census.mjs'"
// Seed = the driver's (saves stubbed, tutorial done, throwaway party = presence live), keeper still at Greg, no movement.
// Each M257_EVERY s (60): forced GC, then CDP reads (no compiled script): Performance.getMetrics, Memory.getDOMCounters, and a
// memory-infra dump (browser target) = the game renderer's private footprint + malloc / blink_gc / partition_alloc / v8.
// A tiny rAF counter (installed before page scripts) is read at start and end: every slope is printed per minute AND in KB per frame.
// M257_SNAP=1: a heap snapshot BEFORE the baseline and AFTER the last sample (outside the measured window; V8 keeps a taken
// snapshot, s6), diffed by type:name incl. 'native' (Oilpan) nodes = the growing blink type by name.
// Exit 3 = never reached a visible built Wilds (NOT a reading); 4 = socket closed.
const PORT = +(process.env.M257_PORT ?? 9222), MIN = +(process.env.M257_MIN ?? 10), EVERY = +(process.env.M257_EVERY ?? 60)
const Q = process.env.M257_Q ?? '', SNAP = process.env.M257_SNAP === '1', MUT = process.env.M257_MUT === '1', MUT_S = +(process.env.M257_MUT_S ?? 20)
const URL0 = (process.env.M257_URL ?? 'https://ather.games/shimmer/open/ather?hour=14&waymark=greg') + Q
const sleep = ms => new Promise(r => setTimeout(r, ms))
const t00 = Date.now(), log = (...a) => console.log(`${((Date.now() - t00) / 60000).toFixed(1).padStart(5)}m`, ...a)
const CODE = 'MV' + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z2-9]/g, 'X')
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true }
const SEED = `(() => { if (location.protocol !== 'https:') return
  { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
  { let n = 0; const tick = () => { n++; requestAnimationFrame(tick) }; requestAnimationFrame(tick); window.__m257raf = () => n }
  if (sessionStorage.getItem('m257s8')) return; sessionStorage.setItem('m257s8', '1')
  localStorage.setItem('ather:m257:prevParty', localStorage.getItem('ather:mp:party') ?? '')
  localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('ather:mp:party', ${JSON.stringify(CODE)})
  localStorage.setItem('open.tutorial.v1', ${JSON.stringify(JSON.stringify(TUT))})
  localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 })) })()`

async function connect(url, onEvent) {
  const ws = new WebSocket(url); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j })
  let id = 0, closing = false; const wait = new Map()
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id) } else if (d.method) onEvent?.(d) }
  ws.onclose = e => { if (closing) return; log(`CDP SOCKET CLOSED code ${e.code} -- NOT a reading`); process.exit(4) }
  const send = (method, params = {}) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
  return { send, close: () => { closing = true; ws.close() } }
}
let snapChunks = []
const pageT = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(x => x.type === 'page')
const P = await connect(pageT.webSocketDebuggerUrl, d => {
  if (d.method === 'HeapProfiler.addHeapSnapshotChunk') snapChunks.push(d.params.chunk)
  else if (/^Inspector\.(targetCrashed|detached)/.test(d.method)) log('CDP EVENT', d.method) })
const ev = async e => (await P.send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result?.result?.value
const bver = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()
let trace = [], traceDone = null
const B = await connect(bver.webSocketDebuggerUrl, d => {
  if (d.method === 'Tracing.dataCollected') trace.push(...d.params.value); if (d.method === 'Tracing.tracingComplete') traceDone?.() })

// memory-infra: the renderer with the biggest private footprint = the game tab; its totals + allocator groups (MB)
async function memdump() {
  trace = []; const fin = new Promise(r => { traceDone = r })
  await B.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['disabled-by-default-memory-infra'], excludedCategories: ['*'], memoryDumpConfig: { triggers: [] } } })
  await sleep(800); await B.send('Tracing.requestMemoryDump', { deterministic: false, levelOfDetail: 'detailed' }); await sleep(800)
  await B.send('Tracing.end'); await Promise.race([fin, sleep(60000)])
  const names = {}; for (const e of trace) if (e.ph === 'M' && e.name === 'process_name') names[e.pid] = e.args?.name ?? ''
  const hex = a => a ? parseInt(a.value, 16) / 1048576 : 0
  let best = null
  for (const e of trace) { const D = e.args?.dumps; if (e.ph !== 'v' || !D?.allocators || !/Renderer/i.test(names[e.pid] ?? '')) continue
    // s8 run 1: process_totals.private_footprint_bytes can be absent (read 0) -> pick the game tab by its top-level allocator sum
    const al = {}; let tot = 0; for (const [k, x] of Object.entries(D.allocators)) { const eff = hex(x.attrs?.effective_size ?? x.attrs?.size); if (!k.includes('/')) tot += eff; if (eff >= 0.25 && k.split('/').length <= 4) al[k] = eff }
    const pt = D.process_totals ?? {}, priv = hex(pt.private_footprint_bytes) || hex(pt.resident_set_bytes) || tot
    if (best && best.tot >= tot) continue
    best = { pid: e.pid, priv, tot, al } }
  return best ?? { pid: 0, priv: 0, tot: 0, al: {} }
}
async function snapshot() {
  snapChunks = []; await P.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false })
  const s = JSON.parse(snapChunks.join('')); snapChunks = []
  const f = s.snapshot.meta.node_fields, types = s.snapshot.meta.node_types[0], N = f.length, iT = f.indexOf('type'), iN = f.indexOf('name'), iS = f.indexOf('self_size'), agg = {}
  for (let i = 0; i < s.nodes.length; i += N) { const t = types[s.nodes[i + iT]]; if (t !== 'object' && t !== 'native' && t !== 'closure' && t !== 'string' && t !== 'array') continue
    const k = `${t}:${t === 'string' ? '(string)' : String(s.strings[s.nodes[i + iN]]).slice(0, 60)}`; const a = agg[k] ??= [0, 0]; a[0]++; a[1] += s.nodes[i + iS] }
  return agg
}
const KEYS = ['malloc', 'blink_gc', 'partition_alloc', 'v8', 'partition_alloc/partitions/buffer', 'partition_alloc/partitions/fast_malloc', 'partition_alloc/partitions/layout', 'partition_alloc/partitions/array_buffer', 'canvas', 'gpu', 'cc', 'skia', 'font_caches', 'web_cache', 'blink_objects']
let rc = 0
try {
  await P.send('Page.enable'); await P.send('Performance.enable')
  await P.send('Page.addScriptToEvaluateOnNewDocument', { source: SEED })
  log(`url ${URL0}`); await P.send('Page.navigate', { url: URL0 })
  let ready = false
  for (let i = 0; i < 120 && !ready; i++) { await sleep(5000); ready = !!await ev(`window.__ather?.zone?.() === 'wilds' && (window.__groundBuilt?.() ?? 0) > 0 && !(window.__groundPending?.() ?? 0) && document.visibilityState === 'visible'`).catch(() => false) }
  if (!ready) { log('ABORT: never reached a visible built Wilds -- NOT a reading'); rc = 3; throw new Error('not ready') }
  log('READY', JSON.stringify(await ev(`(() => { const a = window.__ather?.state?.() ?? {}; return { x: Math.round(a.px), z: Math.round(a.pz), vis: document.visibilityState, raf: window.__m257raf?.() } })()`)))
  await sleep(60000)   // settle late loads
  const snap0 = SNAP ? await snapshot() : null; if (SNAP) { log('snapshot 0 taken'); await sleep(5000) }
  const census = async () => {
    await P.send('HeapProfiler.collectGarbage')
    const M = Object.fromEntries((await P.send('Performance.getMetrics')).result.metrics.map(x => [x.name, x.value]))
    const d = (await P.send('Memory.getDOMCounters')).result
    const md = await memdump()
    const r = { privMB: md.priv, allocMB: md.tot, docs: d.documents, nodes: d.nodes, listeners: d.jsEventListeners, layoutObj: M.LayoutObjects, frames: M.Frames, heapMB: M.JSHeapUsedSize / 1048576, styles: M.RecalcStyleCount, layouts: M.LayoutCount }
    for (const k of KEYS) r[k] = md.al[k] ?? 0
    return { r, al: md.al }
  }
  const rows = []; const raf0 = await ev(`window.__m257raf?.() ?? 0`), tA = Date.now(); let al0 = null, al1 = null
  for (let k = 0; k <= MIN * 60 / EVERY; k++) {
    if (k > 0) await sleep(Math.max(0, tA + k * EVERY * 1000 - Date.now()))
    const { r, al } = await census(); rows.push({ t: (Date.now() - tA) / 60000, r }); if (!al0) al0 = al; al1 = al
    log(`CENSUS ${k}`, Object.entries(r).map(([a, v]) => `${a} ${Number.isInteger(v) ? v : v.toFixed(1)}`).join(' | '))
  }
  const raf1 = await ev(`window.__m257raf?.() ?? 0`), mins = (Date.now() - tA) / 60000, vis = await ev('document.visibilityState')
  const fpm = (raf1 - raf0) / mins
  log(`FRAMES ${raf1 - raf0} in ${mins.toFixed(1)} min = ${(fpm / 60).toFixed(2)} fps, vis ${vis}`)
  const slope = pts => { const n = pts.length; if (n < 2) return 0; const mt = pts.reduce((a, p) => a + p.t, 0) / n, mv = pts.reduce((a, p) => a + p.v, 0) / n
    let num = 0, den = 0; for (const p of pts) { num += (p.t - mt) * (p.v - mv); den += (p.t - mt) ** 2 } return den ? num / den : 0 }
  for (const key of Object.keys(rows[0].r)) {
    const all = rows.map(x => ({ t: x.t, v: x.r[key] })), half = all.slice(Math.floor(all.length / 2)), s = slope(all)
    const per = /MB$|^(malloc|blink_gc|partition|v8|canvas|gpu|cc|skia|font|web_cache|blink_obj)/.test(key) ? `${(s / fpm * 1024).toFixed(3)} KB/frame` : `${(s / fpm * 1000).toFixed(3)}/1000 frames`
    log(`SLOPE ${key.padEnd(38)} ${all[0].v.toFixed(1)} -> ${all[all.length - 1].v.toFixed(1)}  ${s.toFixed(3)}/min (2nd half ${slope(half).toFixed(3)})  ${per}`)
  }
  const dd = Object.keys({ ...al0, ...al1 }).map(k => [k, (al1[k] ?? 0) - (al0[k] ?? 0)]).filter(([, v]) => Math.abs(v) >= 0.5).sort((a, b) => b[1] - a[1])
  log(`ALLOCATORS end-start (MB over ${mins.toFixed(1)} min):`); for (const [k, v] of dd.slice(0, 30)) log(`  ${v >= 0 ? '+' : ''}${v.toFixed(2)}  ${k}  (${(al0[k] ?? 0).toFixed(1)} -> ${(al1[k] ?? 0).toFixed(1)})`)
  if (MUT) {   // s9: WHO writes the DOM each frame (outside the measured window): mutations per target over MUT_S s + running animations
    const r = await ev(`new Promise(res => { const c = {}, f0 = window.__m257raf?.() ?? 0
      const nm = n => !n ? '?' : n.nodeType !== 1 ? nm(n.parentElement) + '>#text' : (n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (typeof n.className === 'string' && n.className ? '.' + n.className.trim().split(/\\s+/).slice(0, 3).join('.') : '') + (n.dataset && Object.keys(n.dataset).length ? '[' + Object.keys(n.dataset).slice(0, 3).join(',') + ']' : ''))
      const path = n => { const out = []; let e = n.nodeType === 1 ? n : n.parentElement; for (let i = 0; e && i < 3; i++, e = e.parentElement) out.push(nm(e)); return out.reverse().join(' > ') }
      const mo = new MutationObserver(ms => { for (const m of ms) { const k = m.type + (m.attributeName ? ':' + m.attributeName : '') + '  ' + path(m.target) + (m.type === 'characterData' ? ' >#text' : ''); c[k] = (c[k] ?? 0) + 1 } })
      mo.observe(document, { subtree: true, attributes: true, characterData: true, childList: true })
      setTimeout(() => { mo.disconnect(); const fr = (window.__m257raf?.() ?? 0) - f0
        const an = document.getAnimations().filter(a => a.playState === 'running').map(a => (a.animationName ?? a.transitionProperty ?? a.constructor.name) + ' @ ' + path(a.effect?.target ?? document.body) + ' iter ' + a.effect?.getTiming?.().iterations)
        res({ fr, top: Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 25), an: an.slice(0, 25), nan: an.length }) }, ${MUT_S * 1000}) })`)
    log(`MUTATIONS over ${MUT_S}s = ${r?.fr} frames:`); for (const [k, v] of r?.top ?? []) log(`  ${v} (${(v / Math.max(1, r.fr)).toFixed(2)}/frame)  ${k}`)
    log(`RUNNING ANIMATIONS ${r?.nan}:`); for (const a of r?.an ?? []) log(`  ${a}`)
    const M0 = Object.fromEntries((await P.send('Performance.getMetrics')).result.metrics.map(x => [x.name, x.value])); const f0 = await ev(`window.__m257raf?.() ?? 0`); await sleep(10000)
    const M1 = Object.fromEntries((await P.send('Performance.getMetrics')).result.metrics.map(x => [x.name, x.value])); const f1 = await ev(`window.__m257raf?.() ?? 0`)
    log(`10s: frames ${f1 - f0} styles +${M1.RecalcStyleCount - M0.RecalcStyleCount} layouts +${M1.LayoutCount - M0.LayoutCount}`)
  }
  if (snap0) { const snap1 = await snapshot()
    const g = Object.keys({ ...snap0, ...snap1 }).map(k => [k, (snap1[k]?.[0] ?? 0) - (snap0[k]?.[0] ?? 0), ((snap1[k]?.[1] ?? 0) - (snap0[k]?.[1] ?? 0)) / 1048576])
    log('SNAPSHOT top count growers:'); for (const [k, c, mb] of [...g].sort((a, b) => b[1] - a[1]).slice(0, 25)) log(`  +${c} (${mb.toFixed(2)} MB)  ${k}`)
    log('SNAPSHOT top size growers:'); for (const [k, c, mb] of [...g].sort((a, b) => b[2] - a[2]).slice(0, 15)) log(`  ${mb.toFixed(2)} MB (+${c})  ${k}`) }
  log('DONE')
} catch (e) { log('ERROR', String(e).slice(0, 300)); if (!rc) rc = 1 }
finally {
  await ev(`(() => { const v = localStorage.getItem('ather:m257:prevParty'); if (v) localStorage.setItem('ather:mp:party', v); else localStorage.removeItem('ather:mp:party'); localStorage.removeItem('ather:m257:prevParty'); return true })()`).catch(() => {})
  P.close(); B.close() }
process.exit(rc)
