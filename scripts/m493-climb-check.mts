// ── BETA M493 s3: THE CRUCIBLE'S CLIMB, GRAYBOX (?crucible=1, owner): City -> Dawn -> Throne -> the Vault's wooden door ──────────
// PROD, OWNER (OWNER_KEY: env / .env; the EliteDesk has it in owner.env). One throwaway keeper, no account; saves stubbed (m360).
// PASS =
//   s1 ?crucible=1&pad=0 as the owner: __crucible up with 4 floors (each one storey over the last and narrower), the keeper set down
//      on pad 0, every part in ONE instanced mesh, and the climb route (crucible-map.ts climbRoute) exists
//   s2 THE CLIMB on the REAL walker (W held, yaw steered at the route's waypoints) from pad 0: City -> a City stair -> the Dawn ->
//      a Dawn stair -> the Throne -> the Vault stair -> the Vault's entrance. On each arrival (stair top / the door) the keeper's
//      feet are logged: y EXACT to that floor's surface (|dy| < 0.1); ends within 2 m of the Vault's entrance. Waits count GAME time.
//   s3 PERF, same page, same pose, the Crucible drawn vs hidden (__crucible.show): draw calls + triangles (+ fps) at pad 0 and on
//      the Throne; the whole pyramid adds <= 4 draw calls (one instanced mesh)
//   s4 the gate: the same URL as a NON-owner = no Crucible (the keeper not on a pad)
//   s5 0 page errors
//   shots -> docs/looks/m493-s3-<date>/
//   npx tsx scripts/m493-climb-check.mts [--url https://ather.games] [--out docs/looks/m493-s3-2026-12-08] [--pad 0] [--gl d3d12]
import puppeteer, { type Page, type BrowserContext } from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { installGameClock, waitFor, walkUntilNoProgress } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', `docs/looks/m493-s3-${new Date().toISOString().slice(0, 10)}`)
const PAD = Number(flag('--pad', '0')), GL = flag('--gl', 'swiftshader')
const glArgs = GL === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = GL === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs, '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const base = { 'open.tutorial.v1': { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true } }
async function ctx(owner: boolean): Promise<BrowserContext> {
  const c = await br.createBrowserContext()
  if (owner) { const op = await c.newPage(); await op.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await op.close() }
  return c
}
async function open(c: BrowserContext, tag: string): Promise<Page> {
  const p = await c.newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 0.5 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m493')) return; sessionStorage.setItem('m493', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
  }, JSON.stringify(base))
  const cdp = await p.createCDPSession(); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {}); await cdp.send('Page.setWebLifecycleState', { state: 'active' }).catch(() => {})
  return p
}
const load = async (p: Page, q: string) => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.wmNodes, { timeout: 240000, polling: 1000 })
}
const hideCard = (p: Page) => p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => (d.textContent ?? '').includes('Click to play')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' }).catch(() => {})
const tough = (p: Page) => p.evaluate(() => { const k = (window as any).__ather.combat?.()?.keeper; if (k) { k.maxHp = 1e6; k.hp = 1e6 } }).catch(() => {})
const perf = (p: Page, ms = 4000) => p.evaluate((ms: number) => new Promise<{ fps: number; calls: number; tris: number; vis: string }>(res => {
  const w = window as any, C: number[] = [], T: number[] = [], t0 = performance.now(); let n = 0
  const med = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : -1 }
  const f = () => { n++; const r = w.__crucible.info(); C.push(r.calls); T.push(r.tris); if (performance.now() - t0 < ms) requestAnimationFrame(f); else res({ fps: n * 1000 / (performance.now() - t0), calls: med(C), tris: med(T), vis: document.visibilityState }) }
  requestAnimationFrame(f)
}), ms)
const state = (p: Page) => p.evaluate(() => (window as any).__ather.state()) as Promise<{ px: number; py: number; pz: number }>
const yawTo = (fx: number, fz: number, tx: number, tz: number) => Math.atan2(-(tx - fx), -(tz - fz))
type Pt = { x: number; y: number; z: number }

// ── s1 ──
const OW = await ctx(true)
const p = await open(OW, 'owner')
const clk = await installGameClock(p)
await load(p, `&crucible=1&pad=${PAD}`)
const up = await waitFor(clk, () => p.evaluate(() => !!(window as any).__crucible && (window as any).__ather.zone() === 'wilds'), { gameS: 60, minRealS: 60, capRealS: 400 })
ok(up.ok, `s1. ?crucible=1 as the owner: the Crucible is up, the keeper in the Wilds (${up.gameS.toFixed(0)} game s)`)
if (!up.ok) { console.log('errors:', errs); await br.close(); process.exit(1) }
const C = await p.evaluate(() => { const c = (window as any).__crucible; return { y: c.y, cx: c.cx, cz: c.cz, parts: c.parts, drawn: c.drawn(), pads: c.pads, floors: c.floors, ve: c.vaultEntrance } }) as { y: number; cx: number; cz: number; parts: number; drawn: number; pads: (Pt & { yaw: number })[]; floors: { level: number; y: number; x0: number; x1: number; z0: number; z1: number }[]; ve: Pt }
ok(C.floors?.length === 4 && C.floors.every((f, l) => l === 0 || (Math.abs(f.y - C.floors[l - 1].y - 30) < 1e-6 && f.x1 - f.x0 < C.floors[l - 1].x1 - C.floors[l - 1].x0)),
  `s1. 4 floors stacked one storey apart, each narrower (${C.floors?.map(f => `${(f.x1 - f.x0).toFixed(0)} m @ +${(f.y - C.y).toFixed(0)}`).join(' / ')})`)
ok(C.drawn === C.parts && C.parts > 1000, `s1. every part drawn in ONE instanced mesh (${C.drawn}/${C.parts})`)
await waitFor(clk, async () => { const s = await state(p); return Math.hypot(s.px - C.pads[PAD].x, s.pz - C.pads[PAD].z) < 2 && Math.abs(s.py - C.y) < 0.5 }, { gameS: 20, capRealS: 200 })
{ const s = await state(p); ok(Math.hypot(s.px - C.pads[PAD].x, s.pz - C.pads[PAD].z) < 2 && Math.abs(s.py - C.y) < 0.5, `s1. set down on pad ${PAD}: (${s.px.toFixed(1)}, ${s.py.toFixed(2)}, ${s.pz.toFixed(1)})`) }
await tough(p); await hideCard(p)
const R = await p.evaluate((k: number) => (window as any).__crucible.climb(k), PAD) as { pts: Pt[]; landings: { level: number; y: number; idx: number; stair: number }[] } | null
ok(!!R && R.landings.length === 4, `s1. the climb route: ${R ? `${R.pts.length} waypoints, arrivals at ${R.landings.map(l => l.idx).join('/')}` : 'NONE'}`)

// ── s3 perf (pad 0, before the walk) ──
const NAMES = ['city', 'dawn', 'throne', 'vault']
async function ab(tag: string) {
  const on: Awaited<ReturnType<typeof perf>>[] = [], off: Awaited<ReturnType<typeof perf>>[] = []
  for (let k = 0; k < 3; k++) for (const v of [true, false]) { await p.evaluate((v: boolean) => (window as any).__crucible.show(v), v); await sleep(800); (v ? on : off).push(await perf(p)) }
  await p.evaluate(() => (window as any).__crucible.show(true))
  const md = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1] }
  const A = { fps: md(on.map(r => r.fps)), calls: md(on.map(r => r.calls)), tris: md(on.map(r => r.tris)) }, B = { fps: md(off.map(r => r.fps)), calls: md(off.map(r => r.calls)), tris: md(off.map(r => r.tris)) }
  console.log(`  READING s3 [${GL}] ${tag}: DRAWN ${A.fps.toFixed(1)} fps, ${A.calls} calls, ${A.tris} tris | HIDDEN ${B.fps.toFixed(1)} fps, ${B.calls} calls, ${B.tris} tris (visibility ${on[0].vis})`)
  ok(on[0].vis === 'visible' && A.calls > 0 && A.tris > 0, `s3. ${tag}: perf reported`)
  ok(A.calls - B.calls <= 4, `s3. ${tag}: the Crucible costs ${A.calls - B.calls} draw calls (<= 4: one instanced mesh) and ${A.tris - B.tris} triangles`)
}
await p.evaluate((x: number, z: number, yw: number, y: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y); a.look(yw, -0.12) }, C.pads[PAD].x, C.pads[PAD].z, C.pads[PAD].yaw, C.y + 0.1)
await sleep(3000)
await ab(`pad ${PAD}`)

// ── shots from outside / above (before the walk) ──
const shot = async (x: number, y: number, z: number, yaw: number, pitch: number, file: string) => {
  await p.evaluate((x: number, y: number, z: number, yw: number, pt: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y); a.pin(true); a.look(yw, pt) }, x, y, z, yaw, pitch)
  await sleep(4000); await hideCard(p); await p.screenshot({ path: `${out}/${file}` })
  await p.evaluate(() => (window as any).__ather.pin(false))
}
await shot(C.cx - 300, C.y + 200, C.cz - 300, yawTo(-300, -300, 0, 0), -0.4, 'a-pyramid-from-outside.png')
await shot(C.cx - 120, C.floors[1].y + 80, C.cz + 120, yawTo(-120, 120, 0, 0), -0.6, 'b-dawn-throne-vault-above.png')

// ── s2 THE CLIMB ──
if (R) {
  await p.evaluate((x: number, z: number, yw: number, y: number) => (window as any).__ather.tp(x, z, yw, y), C.pads[PAD].x, C.pads[PAD].z, C.pads[PAD].yaw, C.y + 0.2)
  await tough(p); await sleep(1500)
  await p.evaluate((pts: Pt[]) => {
    const w = window as any, c = w.__cwalk = { k: 1, rem: 1e9, ys: {} as Record<number, number>, lastK: 1 }
    clearInterval(w.__cwalkTimer)
    w.__cwalkTimer = setInterval(() => {
      const s = w.__ather.state(), q = pts[c.k]
      if (q && Math.hypot(q.x - s.px, q.z - s.pz) < 0.9 && Math.abs(s.py - q.y) < 1.5) { c.ys[c.k] = s.py; c.k++ }
      const n = pts[Math.min(c.k, pts.length - 1)]
      let rem = Math.hypot(n.x - s.px, n.z - s.pz) + Math.abs(n.y - s.py)
      for (let i = c.k; i + 1 < pts.length; i++) rem += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z) + Math.abs(pts[i + 1].y - pts[i].y)
      c.rem = rem
      w.__ather.look(Math.atan2(-(n.x - s.px), -(n.z - s.pz)), -0.15)
    }, 33)
  }, R.pts)
  await p.keyboard.down('KeyW')
  let tick = 0, shotStair = false
  const res = await walkUntilNoProgress(clk, {
    dist: async () => {
      if (++tick % 20 === 0) await tough(p)
      const k = await p.evaluate(() => (window as any).__cwalk.k)
      if (!shotStair && k === R.landings[0].idx) { shotStair = true; await hideCard(p); await p.screenshot({ path: `${out}/c-up-on-the-dawn.png` }) }
      return p.evaluate(() => (window as any).__cwalk.rem)
    },
    done: () => p.evaluate((n: number) => (window as any).__cwalk.k >= n, R.pts.length),
    stallGameS: 25, capRealS: 2400, minGain: 0.3,
  })
  await p.keyboard.up('KeyW')
  await sleep(1500)
  const W = await p.evaluate(() => { const w = window as any; clearInterval(w.__cwalkTimer); const s = w.__ather.state(); return { k: w.__cwalk.k, ys: w.__cwalk.ys, px: s.px, py: s.py, pz: s.pz } }) as { k: number; ys: Record<number, number>; px: number; py: number; pz: number }
  ok(res.ok, `s2. pad ${PAD}: walked the whole climb (${W.k}/${R.pts.length}, ${res.why}, ${res.gameS.toFixed(0)} game s / ${res.realS.toFixed(0)} s)`)
  for (const L of R.landings) {
    const y = W.ys[L.idx]
    ok(y !== undefined && Math.abs(y - L.y) < 0.1, `s2. arrived on the ${NAMES[L.level]}${L.stair < 0 ? " (the Vault's door)" : ''}: y ${y?.toFixed(3) ?? 'never'} vs the floor ${L.y.toFixed(3)} (+${(L.y - C.y).toFixed(0)} m)`)
  }
  ok(Math.abs(W.py - C.floors[3].y) < 0.1 && Math.hypot(W.px - C.ve.x, W.pz - C.ve.z) < 2, `s2. stands at the Vault's entrance: (${W.px.toFixed(1)}, ${W.py.toFixed(2)}, ${W.pz.toFixed(1)}), ${Math.hypot(W.px - C.ve.x, W.pz - C.ve.z).toFixed(1)} m from it`)
  await hideCard(p); await p.screenshot({ path: `${out}/d-at-the-vault-door.png` })
}
// ── views on each upper floor (teleported, after the walk) + the Throne perf ──
{
  const F = C.floors
  await p.evaluate((x: number, z: number, yw: number, y: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y); a.look(yw, -0.03) }, C.cx - 120, C.cz + 120, yawTo(-120, 120, 0, 0), F[1].y + 0.1)
  await sleep(4000); await hideCard(p); await p.screenshot({ path: `${out}/e-dawn-floor.png` })
  await p.evaluate((x: number, z: number, yw: number, y: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y); a.look(yw, 0.02) }, C.cx, C.cz + 70, 0, F[2].y + 0.1)
  await sleep(4000); await hideCard(p); await p.screenshot({ path: `${out}/f-throne-room.png` })
  await ab('the Throne')
  await p.evaluate((x: number, z: number, yw: number, y: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y); a.look(yw, 0.05) }, C.ve.x, C.ve.z + 18, 0, F[3].y + 0.1)
  await sleep(4000); await hideCard(p); await p.screenshot({ path: `${out}/g-vault-antechamber.png` })
}
await p.close()

// ── s4 the gate: a NON-owner, same URL ──
{
  const c = await ctx(false), g = await open(c, 'non-owner'), gc = await installGameClock(g)
  await load(g, `&crucible=1&pad=${PAD}`)
  const r = await waitFor(gc, () => g.evaluate(() => !!(window as any).__crucible), { gameS: 20, minRealS: 25, capRealS: 200 })
  const s = await state(g).catch(() => ({ px: 0, py: 0, pz: 0 }))
  const onPad = C.pads.some(d => Math.hypot(s.px - d.x, s.pz - d.z) < 3) && Math.abs(s.py - C.y) < 1
  ok(!r.ok && !onPad, `s4. non-owner ?crucible=1: no Crucible (${r.ok ? 'UP' : 'none'}), the keeper not on a pad (zone ${await g.evaluate(() => (window as any).__ather.zone()).catch(() => '?')}, y ${s.py.toFixed(1)})`)
  await g.close()
}
ok(errs.length === 0, `s5. no page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
