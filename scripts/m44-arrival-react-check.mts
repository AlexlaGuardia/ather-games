// m44-arrival-react-check (BETA M44): NO React task over 50 ms once the arrival veil has lifted, on a settlement-heavy Wilds
// arrival (straight from the plot to the generated settlement with the most trade houses) and a Wilds waymark arrival.
// Per leg: Chrome trace (v8 cpu profiler) from the travel call to 10 s after the veil drops below half opacity. A long main-thread
// task counts as REACT when it is not a frame callback (no FireAnimationFrame: R3F's own loop is the GPU wait on SwiftShader, not
// React) and >= 30% of its samples sit in the reconciler chunk (found as the chunk of the hook dispatcher's `useMemo` frame).
// The settlement leg also asserts the settlement's buildings stand by the end (so the leg saw what it claims to).
// M446 s29 (12-09): the settlement is picked from the network the GAME loaded (window.__atherNet = bake + the live settlement-edit
// layer, routed), not the bake file: an owner's move/remove in the World Builder moves the target with it.
//   --move      serve the page a settlement layer that REMOVES the bake's richest settlement (interception; the live pick must follow)
//   --mut-bake  MUTATION: pick from the bake file again (with --move: the removed settlement is the target, its houses never stand: RED)
//   npx tsx scripts/m44-arrival-react-check.mts [origin] [--secs 10] [--out dir] [--move] [--mut-bake]
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { withGlade, type Network } from '../src/app/shimmer/open/ather/network'
import { settlementLots } from '../src/app/shimmer/open/ather/settlement-lots'
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
const a = process.argv.slice(2)
const origin = a.find(x => x.startsWith('http')) ?? 'https://ather.games'
const arg = (k: string, d: string) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d }
const SECS = +arg('--secs', '10'), outDir = arg('--out', path.join(os.tmpdir(), 'm44-arrival-react'))
fs.mkdirSync(outDir, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const MOVE = a.includes('--move'), MUT_BAKE = a.includes('--mut-bake')
const richest = (n: Network) => n.settlements.filter(s => s.id !== 'moonwell').map(s => ({ s, n: settlementLots(s, n.season).length })).sort((x, y) => y.n - x.n)[0]
const bake = withGlade(JSON.parse(fs.readFileSync(WILDS_DIR + 'network-s1.json', 'utf8')) as Network), bakeTop = richest(bake)
const exe = process.env.CHROME ?? ['/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(x => fs.existsSync(x))
const b = await puppeteer.launch({ protocolTimeout: 300000, executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
const errors: string[] = []; p.on('pageerror', e => errors.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
let served = false
if (MOVE) {   // the live layer as an owner's edit would publish it: the bake's richest settlement removed
  await p.setRequestInterception(true)
  p.on('request', async rq => {
    const u = new URL(rq.url())
    if (rq.method() !== 'GET' || !u.pathname.endsWith('/wilds-edits')) { rq.continue(); return }
    try {
      const r = await fetch(rq.url(), { cache: 'no-store' } as RequestInit), j = r.ok ? await r.json() : {}
      j.settlements = [...((j.settlements as unknown[]) ?? []), { id: bakeTop.s.id, removed: true }]; served = true
      rq.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(j) })
    } catch { rq.continue() }
  })
}
await p.evaluateOnNewDocument(() => {
  localStorage.setItem('ather:shimmer:birthRune', 'star')
  // a folded keeper (arrival-programs-check, M67 s1b-3): ?home=1 is the plot, not the closed Glade
  if (!localStorage.getItem('open.tutorial.v1')) localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }))
  const w = window as any; w.__lifts = []; w.__ups = []; let veil: HTMLElement | null = null, lastOp = 0
  const tick = (t: number) => {
    if (!veil || !veil.isConnected) veil = Array.from(document.querySelectorAll<HTMLElement>('div')).find(d => d.style.background === 'rgb(246, 241, 228)' && d.style.transition.includes('opacity')) ?? null
    const op = veil ? parseFloat(veil.style.opacity || '0') : 0
    if (op > 0.5 && lastOp <= 0.5) w.__ups.push(t)
    if (op <= 0.5 && lastOp > 0.5) { w.__lifts.push(t); performance.mark('m44-lift') }
    lastOp = op; requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})
await p.goto(`${origin}/shimmer/open/ather?spine=0&hour=13&home=1`, { waitUntil: 'load', timeout: 240000 })
await p.waitForFunction(() => typeof (window as any).__ather?.wmGoto === 'function' && (window as any).__ather.zone() === 'plot', { timeout: 240000 }); await sleep(4000)
// the settlement the game knows (bake + live layer); null = the page never loaded its network
await p.waitForFunction(() => typeof (window as any).__atherNet === 'function', { timeout: 120000 }).catch(() => {})
const live = await p.evaluate(() => { const n = (window as any).__atherNet?.(); return n ? { season: n.season, settlements: n.settlements } : null }) as Network | null
if (!live) { console.log('FAIL the page reported no network (window.__atherNet)'); await b.close(); process.exit(1) }
const liveTop = richest(live)
const st = MUT_BAKE ? bakeTop : liveTop
console.log(`bake pick: ${bakeTop.s.id} ${bakeTop.n} houses at ${Math.round(bakeTop.s.x)},${Math.round(bakeTop.s.z)} · game pick: ${liveTop.s.id} ${liveTop.n} houses at ${Math.round(liveTop.s.x)},${Math.round(liveTop.s.z)} (${live.settlements.length} settlements)${MOVE ? ` · --move served=${served}` : ''}${MUT_BAKE ? ' · MUTATION --mut-bake: the bake pick' : ''}`)
console.log(`settlement leg: ${st.s.name} (${st.s.id}) ${st.n} trade houses at ${Math.round(st.s.x)},${Math.round(st.s.z)}`)
if (MOVE && (!served || live.settlements.some(s => s.id === bakeTop.s.id))) { console.log(`FAIL --move did not apply (served ${served}; ${bakeTop.s.id} still in the game's list)`); await b.close(); process.exit(3) }

const CATS = ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'v8.execute', 'blink.user_timing', 'disabled-by-default-v8.cpu_profiler', 'toplevel']
type Task = { at: number; ms: number; react: number; comps: string }
function reactTasks(file: string): { tasks: Task[]; lifted: boolean } {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8')); const evs: any[] = Array.isArray(raw) ? raw : raw.traceEvents
  const mains = new Set(evs.filter(e => e.ph === 'M' && e.name === 'thread_name' && e.args?.name === 'CrRendererMain').map(e => `${e.pid}:${e.tid}`))
  const onMain = (e: any) => mains.has(`${e.pid}:${e.tid}`)
  const lift = evs.filter(e => e.name === 'm44-lift' && onMain(e)).pop(); if (!lift) return { tasks: [], lifted: false }
  const prof = new Map<string, { nodes: Map<number, any>; samples: [number, number][]; t: number }>()
  for (const e of evs) {
    if (e.name === 'Profile') prof.set(`${e.pid}:${e.id}`, { nodes: new Map(), samples: [], t: e.args?.data?.startTime ?? e.ts })
    else if (e.name === 'ProfileChunk') {
      const k = `${e.pid}:${e.id}`; if (!prof.has(k)) prof.set(k, { nodes: new Map(), samples: [], t: e.ts }); const pr = prof.get(k)!
      const cp = e.args?.data?.cpuProfile, td = e.args?.data?.timeDeltas ?? []
      for (const n of cp?.nodes ?? []) pr.nodes.set(n.id, n)
      ;(cp?.samples ?? []).forEach((s: number, i: number) => { pr.t += td[i] ?? 0; pr.samples.push([pr.t, s]) })
    }
  }
  const all: [number, any[]][] = []   // [t, stack leaf..root of call frames]
  for (const pr of prof.values()) for (const [t, id] of pr.samples) { const st: any[] = []; let n = pr.nodes.get(id); while (n) { st.push(n.callFrame); n = n.parent != null ? pr.nodes.get(n.parent) : undefined } all.push([t, st]) }
  all.sort((x, y) => x[0] - y[0])
  // the reconciler chunk: where the hook dispatcher's useMemo lives (the shim `r.useMemo` calls it)
  const cnt = new Map<string, number>()
  for (const [, st] of all) for (let i = 0; i < st.length - 1; i++) if (st[i].functionName === 'useMemo' && st[i + 1].functionName.endsWith('useMemo')) cnt.set(st[i].url, (cnt.get(st[i].url) ?? 0) + 1)
  const rec = [...cnt].sort((x, y) => y[1] - x[1])[0]?.[0]
  const name = (cf: any) => `${cf.functionName || '(anon)'}@${String(cf.url).split('/').pop()}:${cf.lineNumber}:${cf.columnNumber}`
  const tasks: Task[] = []
  for (const t of evs.filter(e => e.ph === 'X' && e.name === 'RunTask' && onMain(e) && e.dur > 50000 && e.ts >= lift.ts).sort((x, y) => x.ts - y.ts)) {
    const raf = evs.some(e => e.ph === 'X' && onMain(e) && e.name === 'FireAnimationFrame' && e.ts >= t.ts && e.ts <= t.ts + t.dur)
    let tot = 0, inRec = 0; const comps = new Map<string, number>()
    for (let i = 0; i < all.length; i++) {
      const [ts, st] = all[i]; if (ts < t.ts || ts > t.ts + t.dur) continue
      const dt = ((all[i + 1]?.[0] ?? ts) - ts) / 1000; if (dt > 100) continue; tot += dt
      if (!rec || !st.some(cf => cf.url === rec)) continue; inRec += dt
      // the component: the first frame (from the root down) outside the reconciler chunk, under a reconciler frame
      for (let j = st.length - 1; j > 0; j--) if (st[j].url === rec && st[j - 1].url && st[j - 1].url !== rec) { const k = name(st[j - 1]); comps.set(k, (comps.get(k) ?? 0) + dt); break }
    }
    const react = !raf && tot > 0 && inRec / tot >= 0.3 ? t.dur / 1000 : 0
    tasks.push({ at: Math.round((t.ts - lift.ts) / 1000), ms: Math.round(t.dur / 1000), react: Math.round(react), comps: [...comps].sort((x, y) => y[1] - x[1]).slice(0, 5).map(([k, v]) => `${k} ${Math.round(v)}`).join(' | ') + (raf ? ' [rAF]' : '') })
  }
  return { tasks, lifted: true }
}

let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const legs: [string, () => Promise<unknown>, string, string | null][] = [
  ['plot -> settlement ' + st.s.id, () => p.evaluate((x: number, z: number) => (window as any).__ather.wmGoto(x, z), st.s.x + 14, st.s.z + 14), 'wilds', st.s.id],
  ['settlement -> Wilds waymark (the old Glade spot)', () => p.evaluate(() => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 0, made: 0 } })), 'wilds', null],
]
for (const [li, [name, go, zone, sid]] of legs.entries()) {
  console.log(`\n=== LEG ${li + 1}: ${name} ===`)
  const n0 = await p.evaluate(() => (window as any).__lifts.length), u0 = await p.evaluate(() => (window as any).__ups.length)
  const tr = path.join(outDir, `leg${li + 1}-${Date.now()}.json`)
  await p.tracing.start({ path: tr, categories: CATS })
  for (let i = 0; i < 10; i++) { await go(); await sleep(3000); if (await p.evaluate((u: number) => (window as any).__ups.length > u, u0)) break }
  const lifted = await (async () => { const t = Date.now(); while (Date.now() - t < 120000) { if (await p.evaluate((n: number) => (window as any).__lifts.length > n, n0)) return true; await sleep(500) } return false })()
  await sleep(SECS * 1000)
  await p.tracing.stop()
  ok(lifted, `veil rose and lifted; zone ${await p.evaluate(() => (window as any).__ather.zone())} (want ${zone})`)
  if (sid) {
    const built = await p.evaluate((id: string) => (((window as any).__settlements?.built?.() ?? []) as { id: string; lots: unknown[] }[]).find(x => x.id === id)?.lots.length ?? 0, sid)
    ok(built === st.n, `${sid}: ${built}/${st.n} trade houses stand by the end`)
  }
  const r = reactTasks(tr)
  for (const t of r.tasks) console.log(`  task +${t.at}ms after lift ${t.ms}ms ${t.react ? 'REACT' : 'other'} | ${t.comps}`)
  const worst = Math.max(0, ...r.tasks.map(t => t.react))
  ok(r.lifted && worst <= 50, `no React task over 50 ms in the ${SECS} s after the veil lifted (worst ${worst} ms, ${r.tasks.filter(t => t.react).length} React tasks > 50 ms; trace ${tr})`)
  await sleep(1500)
}
ok(errors.length === 0, `0 page errors (${errors.length}) ${errors.slice(0, 2).join(' | ')}`)
await b.close()
console.log(fails ? `m44-arrival-react-check: FAIL ${fails}` : 'm44-arrival-react-check: PASS'); process.exit(fails ? 1 : 0)
