// M257 v2 (magi-loan, 12-05): DRIVES the two real-GPU perf_probe windows (Windows Chrome on the EliteDesk, UHD 630) through the
// same moments on the v2 Wilds and on ?wilds1=1, so /root/cortex/scripts/perf_probe.sh's CSV (Shift+Esc memory + GPU shared/dedicated
// per profile) gets MARKS at each moment, and this prints the in-page numbers beside it (JS heap, renderer geometries/textures,
// ground pieces built). Plain Node 22+ (global WebSocket), no deps: it runs on WINDOWS node (the debug ports bind Windows 127.0.0.1).
//   perf_probe.sh start --windows 2 --url about:blank --tag m257v2
//   ssh ajin@edesk "'/mnt/c/Program Files/nodejs/node.exe' 'C:\Users\user\serberus\perf-probe\m257-v2-probe-drive.mjs'"
// Saves are stubbed (POSTs to save/garden/owner answered locally); both windows join one throwaway party (two distinct players);
// each profile's prior party key is put back at the end.
// s2 (magi-M257driver, 12-05), after the first unattended run read hidden windows as numbers:
//   * GUARD before every sampling phase: each window must be document.visibilityState=visible, ground pieces built > 0 and have a
//     position; otherwise it prints `ABORT <phase> ...`, marks the CSV, restores the party key and exits 3. No silent bad reading.
//   * position: __ather.state() (walker.tsx loco px/pz), falling back to __ather.wmGround() (page.tsx pos x/z); `pos` names the source.
//   * GPU objects: the Wilds has no __glMemory (only program-keeper-view mounts it), so the driver counts LIVE WebGL objects itself
//     (create* minus delete* on the context prototypes, installed before the page's scripts): glTex / glBuf / glProg. Read-only.
//   * env: M257_PORTS (default 9222,9223), M257_DRY=1 (load v2, guard, one tp, sample, exit 0; no CSV marks off Windows).
//   Dry-run proof: scripts/m257-v2-driver-dry-check.mts (headless Chrome on the EliteDesk).
// s4 (magi-M257plateau, 12-05): M257_SKIP_MOMENTS=1 (straight to a 60 s Greg idle = loop 0, then the loops); M257_LOOP_KIND=near
//   = the same walk TIME but a zig-zag inside M257_NEAR_M (100) m of Greg (no ground piece dropped or newly streamed after the first
//   trip: build ring fogFar+70, drop ring fogFar+190) = the no-streaming control; M257_MEMDUMP=1 = a Chrome memory-infra dump
//   (browser CDP Tracing, per-process allocator totals: partition_alloc / blink_gc / v8 / malloc / gpu / cc ...) at loop 0, 1, 5 and N.
// s3 (magi-M257rerun, 12-05): M257_MAPS=v1|v2|v2,v1 (default v2,v1) so each map can run in a FRESH probe start (the 12-05 v1
//   reading was the same tab after v2 = dirty); M257_LOOPS=N adds a LEAK LOOP after v2's phases: walk Greg->Brightstead->Greg N
//   times, M257_LOOP_IDLE (60) s idle at Greg after each, every leg marked, guard before each leg.
import { execFile } from 'node:child_process'
const URL0 = process.env.M257_URL ?? 'https://ather.games/shimmer/open/ather?hour=14&waymark=greg'
const IDLE = +(process.env.M257_IDLE ?? 90), SPEED = +(process.env.M257_SPEED ?? 15)
const sleep = ms => new Promise(r => setTimeout(r, ms))
const CODE = 'MV' + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z2-9]/g, 'X')
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true }
const PORTS = (process.env.M257_PORTS ?? '9222,9223').split(',').map(Number), DRY = process.env.M257_DRY === '1'
const MAPS = (process.env.M257_MAPS ?? 'v2,v1').split(','), LOOPS = +(process.env.M257_LOOPS ?? 0), LOOP_IDLE = +(process.env.M257_LOOP_IDLE ?? 60)
const SKIP_MOMENTS = process.env.M257_SKIP_MOMENTS === '1', KIND = process.env.M257_LOOP_KIND ?? 'path', NEAR_M = +(process.env.M257_NEAR_M ?? 100), MEMDUMP = process.env.M257_MEMDUMP === '1'
const mark = t => process.platform !== 'win32' ? Promise.resolve() : new Promise(r => execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'C:\\Users\\user\\serberus\\perf-probe\\perf-probe.ps1', 'mark', t], () => r()))
const log = (...a) => console.log(new Date().toTimeString().slice(0, 8), ...a)

async function cdp(port) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
  const t = list.find(x => x.type === 'page')
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j })
  let id = 0; const wait = new Map()
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id) }
    else if (/^Inspector\.(targetCrashed|detached)|^Runtime\.executionContextDestroyed/.test(d.method ?? '')) log(`CDP EVENT port ${port}: ${d.method} ${JSON.stringify(d.params ?? {})}`) }
  // s5: a closed socket leaves every pending evaluate unsettled (node exits 13, 12-05 page run): say so and exit 4 instead
  let closing = false
  ws.onclose = e => { if (closing) return; log(`CDP SOCKET CLOSED port ${port} code ${e.code} pending ${wait.size} -- this run is NOT a reading`); process.exit(4) }
  const send = (method, params = {}) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
  const ev = async (expr) => { const d = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return d.result?.result?.value }
  return { port, send, ev, close: () => { closing = true; ws.close() } }
}
const SEED = (code) => `(() => { if (location.protocol !== 'https:') return
  { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
  if (sessionStorage.getItem('m257v2')) return; sessionStorage.setItem('m257v2', '1')
  localStorage.setItem('ather:m257:prevParty', localStorage.getItem('ather:mp:party') ?? '')
  localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('ather:mp:party', ${JSON.stringify(code)})
  localStorage.setItem('open.tutorial.v1', ${JSON.stringify(JSON.stringify(TUT))})
  localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 })) })()`
// live WebGL objects per page (created minus deleted), counted on the context prototypes before any page script runs
const GLHOOK = `(() => { if (window.__m257gl) return; const c = window.__m257gl = { tex: 0, buf: 0, prog: 0, fb: 0, rb: 0, ctx: 0 }
  const K = { Texture: 'tex', Buffer: 'buf', Program: 'prog', Framebuffer: 'fb', Renderbuffer: 'rb' }
  for (const C of [self.WebGLRenderingContext, self.WebGL2RenderingContext]) { if (!C) continue; const P = C.prototype
    for (const [n, k] of Object.entries(K)) { const mk = P['create' + n], rm = P['delete' + n]; if (!mk || !rm) continue
      P['create' + n] = function (...a) { const o = mk.apply(this, a); if (o) c[k]++; return o }
      P['delete' + n] = function (o, ...a) { if (o && !o.__m257dead) { o.__m257dead = 1; c[k]-- } return rm.call(this, o, ...a) } } }
  const gc = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (t, ...a) { const r = gc.call(this, t, ...a); if (r && /webgl/.test(t) && !r.__m257) { r.__m257 = 1; c.ctx++ } return r } })()`
const SAMPLE = `(() => { const A = window.__ather ?? {}; let a = null; try { a = A.state?.() ?? null } catch (e) {}
  let x = a?.px, z = a?.pz, pos = 'state'
  if (!Number.isFinite(x)) { let w = null; try { w = A.wmGround?.() ?? null } catch (e) {} x = w?.x; z = w?.z; pos = 'wmGround' }
  if (!Number.isFinite(x)) pos = null
  const g = window.__m257gl ?? null, m = performance.memory ?? null, r = v => Number.isFinite(v) ? Math.round(v) : null
  return { vis: document.visibilityState, x: r(x), z: r(z), pos, stateKeys: a ? Object.keys(a).length : null,
    heap: m ? r(m.usedJSHeapSize / 1048576) : null, glTex: g?.tex ?? null, glBuf: g?.buf ?? null, glProg: g?.prog ?? null, glCtx: g?.ctx ?? null,
    calls: A.calls?.() ?? null, ground: window.__groundBuilt?.() ?? null, pend: window.__groundPending?.() ?? null, zone: A.zone?.() ?? null } })()`
// memory-infra dump through the BROWSER target: per process, the top-level allocators' effective size (MB) + partition_alloc partitions
async function memDump(tag) {
  if (!MEMDUMP) return
  try {
    const v = await (await fetch(`http://127.0.0.1:${PORTS[0]}/json/version`)).json()
    const ws = new WebSocket(v.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j })
    let id = 0; const wait = new Map(), evs = []; let done = null; const fin = new Promise(r => done = r)
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id) }
      if (d.method === 'Tracing.dataCollected') evs.push(...d.params.value); if (d.method === 'Tracing.tracingComplete') done() }
    const send = (method, params = {}) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
    await send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['disabled-by-default-memory-infra'], excludedCategories: ['*'], memoryDumpConfig: { triggers: [] } } })
    await sleep(1000); const r = await send('Tracing.requestMemoryDump', { deterministic: false, levelOfDetail: 'detailed' }); await sleep(1000)
    await send('Tracing.end'); await Promise.race([fin, sleep(60000)]); ws.close()
    const names = {}; for (const e of evs) if (e.ph === 'M' && e.name === 'process_name') names[e.pid] = e.args?.name
    const hex = a => a ? parseInt(a.value, 16) / 1048576 : 0
    for (const e of evs) { if (e.ph !== 'v' || !e.args?.dumps?.allocators) continue
      const A = e.args.dumps.allocators, top = {}
      for (const [k, x] of Object.entries(A)) { const eff = hex(x.attrs?.effective_size ?? x.attrs?.size)
        if (!k.includes('/') || /^partition_alloc\/partitions\/[^/]+$/.test(k) || /^v8\/main\/(heap|malloc|zapped)$/.test(k) || /^(gpu|cc|skia)\/[^/]+$/.test(k)) if (eff >= 1) top[k] = Math.round(eff * 10) / 10 }
      const pt = e.args.dumps.process_totals ?? {}
      log(`MEMDUMP [${tag}] pid ${e.pid} ${names[e.pid] ?? '?'} resident ${Math.round(hex(pt.resident_set_bytes))} priv ${Math.round(hex(pt.private_footprint_bytes))} ${JSON.stringify(top)}`) }
    log(`MEMDUMP [${tag}] ok=${r.result?.success} events ${evs.length}`)
  } catch (e) { log(`MEMDUMP [${tag}] failed: ${e}`) }
}
const all = (ps, f) => Promise.all(ps.map(f))
async function sample(ps, tag) { const s = await all(ps, p => p.ev(SAMPLE)); s.forEach((v, i) => log(`[${tag}] ${'AB'[i]}`, JSON.stringify(v))); return s }
const restoreParty = ps => all(ps, p => p.ev(`(() => { const v = localStorage.getItem('ather:m257:prevParty'); if (v) localStorage.setItem('ather:mp:party', v); else localStorage.removeItem('ather:mp:party'); localStorage.removeItem('ather:m257:prevParty'); return true })()`))
// GUARD: a hidden / not-rendering / position-less window is not a reading. Abort loudly before the phase, never after the run.
async function guard(ps, tag) {
  const s = await sample(ps, `${tag} guard`), bad = []
  s.forEach((v, i) => { const w = 'AB'[i]
    if (!v) { bad.push(`${w}: page did not answer`); return }
    if (v.vis !== 'visible') bad.push(`${w}: visibilityState=${v.vis}`)
    if (!(v.ground > 0)) bad.push(`${w}: ground built=${v.ground}`)
    if (v.x === null || v.z === null) bad.push(`${w}: no position (state keys ${v.stateKeys})`) })
  if (!bad.length) { log(`GUARD OK [${tag}]`); return }
  log(`ABORT [${tag}] ${bad.join('; ')} -- this run is NOT a reading`); await mark(`ABORT ${tag}`)
  await restoreParty(ps).catch(() => {}); ps.forEach(p => p.close()); process.exit(3)
}
// s5: M257_SAMPLE_S (default 15) = in-page sample period in idles and still/page legs; a large value leaves only the guards
//   (2 evaluates a leg) = the no-instrument control for the probe's own sampling
const SAMPLE_MS = 1000 * +(process.env.M257_SAMPLE_S ?? 15)
async function idle(ps, secs, tag) { await guard(ps, tag); const t0 = Date.now(); while (Date.now() - t0 < secs * 1000) { if (SAMPLE_MS <= 15000) await sample(ps, tag); await sleep(Math.min(SAMPLE_MS, secs * 1000)) } }
const tp = (p, x, z, dx = 0) => p.ev(`window.__ather.tp(${x + dx}, ${z + dx}, 0)`)

async function loadAll(ps, q) {
  await all(ps, p => p.send('Page.navigate', { url: URL0 + q }))
  await sleep(5000)
  for (let i = 0; i < 80; i++) { const ok = await all(ps, p => p.ev(`window.__ather?.zone?.() === 'wilds' && typeof window.__ather?.tp === 'function'`)); if (ok.every(Boolean)) break; await sleep(3000) }
  for (let i = 0; i < 40; i++) { const pend = await all(ps, p => p.ev(`window.__groundPending?.() ?? 0`)); if (pend.every(n => !n)) break; await sleep(3000) }
}
// after a far tp the ring streams in: give it up to 30 s to build ground before the guard reads it
async function groundWait(ps) { await sleep(3000); for (let i = 0; i < 9; i++) { const g = await all(ps, p => p.ev(`window.__groundBuilt?.() ?? 0`)); if (g.every(n => n > 0)) return; await sleep(3000) } }
// s5 (magi-M257s4ctl): M257_DRIVE=cdp (default: one Runtime.evaluate per tp step, ~400 distinct scripts a loop) | page (the step
//   list is installed once; each leg is ONE constant-string evaluate that runs the tp steps from a page setTimeout chain) | still
//   (no movement at all: the keeper stands at Greg for the same step count x step time). Same 15 s sampling in every mode.
const DRIVE = process.env.M257_DRIVE ?? 'cdp', STEP_MS = +(process.env.M257_STEP_MS ?? 520)
const steps = pts => { const out = []; for (let k = 1; k < pts.length; k++) { const [ax, az] = pts[k - 1], [bx, bz] = pts[k], d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(d / (SPEED / 2)))
  for (let s = 1; s <= n; s++) out.push([ax + (bx - ax) * s / n, az + (bz - az) * s / n]) } return out }
async function walk(ps, tag, pts) {
  if (DRIVE === 'cdp') {
    let last = 0
    for (let k = 1; k < pts.length; k++) {
      const [ax, az] = pts[k - 1], [bx, bz] = pts[k], d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(d / (SPEED / 2)))
      for (let s = 1; s <= n; s++) { const x = ax + (bx - ax) * s / n, z = az + (bz - az) * s / n; await all(ps, (p, i) => tp(p, x, z, i * 3)); await sleep(500) }
      if (Date.now() - last > 15000) { await sample(ps, tag); last = Date.now() }
    }
    return
  }
  const st = steps(pts), t0 = Date.now(); let done = false
  const sampler = (async () => { while (!done) { await sleep(Math.min(SAMPLE_MS, 2000 + st.length * STEP_MS)); if (!done && SAMPLE_MS <= 15000) await sample(ps, tag) } })()
  if (DRIVE === 'page') {   // the leg's steps were installed by installLegs(); this evaluate is the same string every leg
    const leg = tag.endsWith('out') ? 'out' : 'back'
    const r = await all(ps, p => p.ev(`window.__m257go('${leg}')`)); log(`page leg ${leg}: ${JSON.stringify(r)} steps ${st.length}`)
  } else await sleep(st.length * STEP_MS)   // still: same time, no tp
  done = true; await sampler; log(`[${tag}] ${DRIVE} leg ${st.length} steps in ${((Date.now() - t0) / 1000).toFixed(0)} s`)
}
// page mode: ONE evaluate per run puts both legs' step lists in the page + a runner that tps from a setTimeout chain
async function installLegs(ps, out, back) {
  const src = `(() => { window.__m257legs = ${JSON.stringify({ out: steps(out), back: steps(back) })}; window.__m257go = (leg) => new Promise(res => {
    const L = window.__m257legs[leg]; let i = 0, t0 = performance.now(); const go = () => { if (i >= L.length) return res({ n: i, ms: Math.round(performance.now() - t0) })
      const q = L[i++]; window.__ather.tp(q[0], q[1], 0); setTimeout(go, ${STEP_MS}) }; go() }); return Object.keys(window.__m257legs).map(k => window.__m257legs[k].length) })()`
  log('installLegs', JSON.stringify(await all(ps, p => p.ev(src))))
}
// LEAK LOOP: the same round trip N times; a renderer floor that climbs loop over loop at Greg is a leak, a flat one is a cache
async function leakLoop(ps, label, net, n) {
  let fd = net.paths.find(p => p.a === 'greg' && p.b === 'brightstead'), back = [...fd.pts].reverse(); const G = fd.pts[0]
  if (KIND === 'near') {   // zig-zag Greg <-> a point NEAR_M along the path's first heading, as many legs as the full path is long
    const len = fd.pts.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - fd.pts[i][0], q[1] - fd.pts[i][1]), 0)
    const far = fd.pts.find(q => Math.hypot(q[0] - G[0], q[1] - G[1]) >= NEAR_M) ?? fd.pts[1], h = Math.hypot(far[0] - G[0], far[1] - G[1])
    const P = [G[0] + (far[0] - G[0]) * NEAR_M / h, G[1] + (far[1] - G[1]) * NEAR_M / h], zz = [G]
    for (let k = 0; k < Math.round(len / NEAR_M); k++) zz.push(k % 2 ? G : P)
    zz.push(G); fd = { pts: zz }; back = [...zz]; log(`near loop: ${zz.length - 1} legs of ${NEAR_M} m each way (path ${Math.round(len)} m)`)
  }
  if (DRIVE === 'page') await installLegs(ps, fd.pts, back)
  log(`drive mode ${DRIVE}`)
  await mark(`${label} loop 0 idle at Greg`); await idle(ps, LOOP_IDLE, `${label} loop0 greg`); await memDump('loop0')
  for (let L = 1; L <= n; L++) {
    await guard(ps, `${label} loop${L} out`); await mark(`${label} loop ${L} walk Greg->Brightstead`); log(`== ${label} loop ${L} out`)
    await walk(ps, `${label} loop${L} out`, fd.pts)
    await groundWait(ps); await guard(ps, `${label} loop${L} back`); await mark(`${label} loop ${L} walk Brightstead->Greg`); log(`== ${label} loop ${L} back`)
    await walk(ps, `${label} loop${L} back`, back)
    if (DRIVE !== 'still') await all(ps, (p, i) => tp(p, G[0] + 20, G[1] - 20, i * 3)); await sleep(3000)
    await mark(`${label} loop ${L} idle at Greg`); log(`== ${label} loop ${L} idle at Greg`); await idle(ps, LOOP_IDLE, `${label} loop${L} greg`)
    if (L === 1 || L === 5 || L === n) await memDump(`loop${L}`)
  }
}
async function moments(ps, label, net) {
  const fd = net.paths.find(p => p.a === 'greg' && p.b === 'brightstead'), city = net.paths.find(p => p.a === 'brightstead' && p.b === 'city-arid')
  const G = fd.pts[0], C = city.pts[city.pts.length - 1]
  await all(ps, (p, i) => tp(p, G[0] + 20, G[1] - 20, i * 3)); await sleep(3000)
  await mark(`${label} idle at Greg`); log(`== ${label} idle at Greg`); await idle(ps, IDLE, `${label} greg`)
  await guard(ps, `${label} walk`); await mark(`${label} walk path Greg->Brightstead`); log(`== ${label} walk`)
  await walk(ps, `${label} walk`, fd.pts)
  await mark(`${label} at Brightstead`); await sample(ps, `${label} brightstead`)
  // city-arid is a v2 network point (z ~ -3270): the old (?wilds1=1) map has no tiles there, so the 12-05 run's v1 city guard read
  // ground 0 and aborted. v1 skips the city moment (marked, not sampled) instead of reading empty ground.
  if (label === 'v2') {
    await all(ps, (p, i) => tp(p, C[0] + 30, C[1] + 30, i * 3)); await groundWait(ps)
    await mark(`${label} near city-arid`); log(`== ${label} city`); await idle(ps, IDLE, `${label} city`)
  } else { await mark(`${label} city skipped (v2-only point)`); log(`== ${label} city skipped: v2-only point`) }
  await all(ps, (p, i) => tp(p, G[0] + 20, G[1] - 20, i * 3)); await sleep(3000)
  await mark(`${label} back at Greg`); log(`== ${label} back`); await idle(ps, IDLE, `${label} back`)
}

const ps = [await cdp(PORTS[0]), ...await Promise.all(PORTS.slice(1).map(n => cdp(n).catch(() => null)))].filter(Boolean)
log(`windows ${ps.length}, party ${CODE}`)
for (const p of ps) { await p.send('Page.enable'); await p.send('Runtime.enable'); await p.send('Inspector.enable'); await p.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__name = (f) => f;' + GLHOOK + ';' + SEED(CODE) }) }
const Q = m => m === 'v1' ? '&wilds1=1' : ''
await mark(`${MAPS[0]} load`); await loadAll(ps, DRY ? (process.env.M257_DRY_Q ?? '') : Q(MAPS[0]))   // M257_DRY_Q='&wilds1=1' dry-runs the old Wilds
const net = await ps[0].ev(`fetch('/open/ather2/network-s1.json').then(r => r.json())`)
await guard(ps, `${MAPS[0]} loaded`)
if (DRY) { const G = net.paths.find(p => p.a === 'greg' && p.b === 'brightstead').pts[0]; await all(ps, (p, i) => tp(p, G[0] + 20, G[1] - 20, i * 3)); await sleep(8000)
  await guard(ps, 'dry at Greg'); await restoreParty(ps); log('DRY OK'); ps.forEach(p => p.close()); process.exit(0) }
for (const [i, m] of MAPS.entries()) {
  if (i > 0) { await mark(`${m} load${m === 'v1' ? ' (?wilds1=1)' : ''}`); await loadAll(ps, Q(m)); await guard(ps, `${m} loaded`) }
  if (!SKIP_MOMENTS) await moments(ps, m, net); else { const G = net.paths.find(p => p.a === 'greg' && p.b === 'brightstead').pts[0]; await all(ps, (p, i) => tp(p, G[0] + 20, G[1] - 20, i * 3)); await sleep(3000) }
  if (m === 'v2' && LOOPS > 0) await leakLoop(ps, m, net, LOOPS)
}
await restoreParty(ps)
await mark('done'); log('DONE'); ps.forEach(p => p.close()); process.exit(0)
