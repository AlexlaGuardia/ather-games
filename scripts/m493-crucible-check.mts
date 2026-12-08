// ── BETA M493 s2: THE CRUCIBLE'S CITY FLOOR, GRAYBOX (?crucible=1, owner) ────────────────────────────────────────────────────
// PROD, OWNER (OWNER_KEY: env / .env; the EliteDesk has it in owner.env). One throwaway keeper, no account; saves stubbed (m360).
// PASS =
//   c1 ?crucible=1&pad=0 as the owner: __crucible is up (20 pads, 8 stairs, every part drawn in one instanced mesh) and the keeper
//      was SET DOWN on pad 0 (within 2 m of it, standing on the floor's surface)
//   c2 one pad in EACH chamber (0, 5, 10, 15) walks on the REAL walker (W held, the yaw steered at the route's waypoints, crucible-
//      map.ts padRoute): out through its chamber's inner door (passed within 4 m of it), to the centre (within 6 m), on to a stair
//      and up it (s3: a full storey): ends on the stair's top on the Dawn (y = floor + 30, within 0.3) within 2 m of it. Waits count GAME time.
//   c3 shots: each chamber from above + at street level (pad 2 looking in) -> docs/looks/m493-s2-<date>/
//   c4 the gate: the same URL as a NON-owner = no City (keeper not on the floor); and the owner with NO flag = no City (default
//      load unchanged: the keeper lands where the page always puts it, not on a pad)
//   c5 0 page errors
//   ── s2b (BETA M493 slice 2b) ──
//   c6 PERF on pad 0 looking across the City: the same page, the same pose, the City drawn vs hidden (__crucible.show): fps, draw
//      calls, triangles reported (renderer.info per frame, medians); the City adds <= 4 draw calls (ONE instanced mesh: its main
//      pass + shadow passes). The no-flag reading at the same x/z on the Wilds ground is printed beside it (separate load, not asserted)
//   c7 HOLLOWS (forced with &hollowtest=N, default 12: near Greg a fresh keeper's Wilds raise no strays): standing on pad 0 for
//      --hold game s (default 120), sampled every 2 game s: Hollows alive round the pad, 0 ever inside the City's footprint (on or
//      under the floor), no champion under it. CONTROL (non-vacuous): the owner with NO flag at the same x/z on the Wilds' ground,
//      same hollowtest: Hollows ARE raised inside that footprint
//   npx tsx scripts/m493-crucible-check.mts --gl d3d12   (the EliteDesk's real GPU; default swiftshader)
//   npx tsx scripts/m493-crucible-check.mts [--url https://ather.games] [--out docs/looks/m493-s2-2026-12-07] [--pads 0,5,10,15]
import puppeteer, { type Page, type BrowserContext } from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { installGameClock, waitFor, walkUntilNoProgress } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', `docs/looks/m493-s2-${new Date().toISOString().slice(0, 10)}`)
const PADS = flag('--pads', '0,5,10,15').split(',').filter(Boolean).map(Number)
const GL = flag('--gl', 'swiftshader'), HOLD = Number(flag('--hold', '120')), HT_N = Number(flag('--hollowtest', '12'))
const glArgs = GL === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = GL === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs, '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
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
/** fps + the per-frame draw calls / triangles (medians over ms of rAF frames). src = the City's probe when up, else combat's calls */
const perf = (p: Page, ms = 5000) => p.evaluate((ms: number) => new Promise<{ fps: number; calls: number; tris: number | null; vis: string }>(res => {
  const w = window as any, rd = () => w.__crucible?.info?.() ?? { calls: w.__ather.calls?.() ?? -1, tris: null }
  const C: number[] = [], T: number[] = [], t0 = performance.now(); let n = 0
  const med = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : -1 }
  const f = () => { n++; const r = rd(); C.push(r.calls); if (r.tris !== null) T.push(r.tris); if (performance.now() - t0 < ms) requestAnimationFrame(f); else res({ fps: n * 1000 / (performance.now() - t0), calls: med(C), tris: T.length ? med(T) : null, vis: document.visibilityState }) }
  requestAnimationFrame(f)
}), ms)
/** the Wilds' Hollows + champion now: total, and those inside the rect (x, z, half) */
const hollowsIn = (p: Page, cx: number, cz: number, h: number) => p.evaluate((cx: number, cz: number, h: number) => {
  const C = (window as any).__ather.combat?.(); if (!C) return null
  const inR = (o: { x: number; z: number }) => Math.abs(o.x - cx) <= h && Math.abs(o.z - cz) <= h
  return { all: C.hollows.length, inside: C.hollows.filter(inR).length, champ: !!C.champ && inR(C.champ), champAny: !!C.champ }
}, cx, cz, h)
const state = (p: Page) => p.evaluate(() => (window as any).__ather.state()) as Promise<{ px: number; py: number; pz: number }>

// ── c1: the owner, ?crucible=1&pad=0 ──
const OW = await ctx(true)
const p = await open(OW, 'owner')
const clk = await installGameClock(p)
await load(p, '&crucible=1&pad=0')
const up = await waitFor(clk, () => p.evaluate(() => !!(window as any).__crucible && (window as any).__ather.zone() === 'wilds'), { gameS: 60, minRealS: 60, capRealS: 400 })
ok(up.ok, `c1. ?crucible=1 as the owner: the City is up, the keeper in the Wilds (${up.gameS.toFixed(0)} game s)`)
if (!up.ok) { console.log('errors:', errs); await br.close(); process.exit(1) }
const C = await p.evaluate(() => { const c = (window as any).__crucible; return { y: c.y, cx: c.cx, cz: c.cz, parts: c.parts, drawn: c.drawn(), pads: c.pads, stairs: c.stairs, doors: c.doors, centre: c.centre } })
{ const n0 = C.stairs.filter((s: { level?: number }) => (s.level ?? 0) === 0).length   // s3: stairs off every floor now; the City's are level 0
  ok(C.pads.length === 20 && n0 === 8 && C.doors.length === 16, `c1. 20 team pads, 8 City stairs, 16 inner doors (${C.pads.length}/${n0}/${C.doors.length})`) }
ok(C.drawn === C.parts && C.parts > 100, `c1. every part drawn in ONE instanced mesh (${C.drawn}/${C.parts})`)
await waitFor(clk, async () => { const s = await state(p); return Math.hypot(s.px - C.pads[0].x, s.pz - C.pads[0].z) < 2 && Math.abs(s.py - C.y) < 0.5 }, { gameS: 20, capRealS: 200 })
{ const s = await state(p); ok(Math.hypot(s.px - C.pads[0].x, s.pz - C.pads[0].z) < 2 && Math.abs(s.py - C.y) < 0.5, `c1. the keeper was set down on pad 0: (${s.px.toFixed(1)}, ${s.py.toFixed(2)}, ${s.pz.toFixed(1)}) vs pad (${C.pads[0].x.toFixed(1)}, ${C.y.toFixed(2)}, ${C.pads[0].z.toFixed(1)})`) }
await tough(p); await hideCard(p)
await p.screenshot({ path: `${out}/a-spawn-pad0.png` })
const HALF = await p.evaluate(() => (window as any).__crucible.half) as number

// ── c6: perf, same page + pose: the City drawn vs hidden (3 flips each, medians) ──
await p.evaluate((x: number, z: number, yw: number, y: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y); a.look(yw, -0.12) }, C.pads[0].x, C.pads[0].z, C.pads[0].yaw, C.y + 0.1)
await sleep(3000)
const perfOn: Awaited<ReturnType<typeof perf>>[] = [], perfOff: Awaited<ReturnType<typeof perf>>[] = []
for (let k = 0; k < 3; k++) for (const on of [true, false]) { await p.evaluate((v: boolean) => (window as any).__crucible.show(v), on); await sleep(800); (on ? perfOn : perfOff).push(await perf(p, 4000)) }
await p.evaluate(() => (window as any).__crucible.show(true))
const md = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1] }
const PON = { fps: md(perfOn.map(r => r.fps)), calls: md(perfOn.map(r => r.calls)), tris: md(perfOn.map(r => r.tris ?? -1)) }
const POFF = { fps: md(perfOff.map(r => r.fps)), calls: md(perfOff.map(r => r.calls)), tris: md(perfOff.map(r => r.tris ?? -1)) }
console.log(`  READING c6 [${GL}] pad 0, City DRAWN: ${PON.fps.toFixed(1)} fps, ${PON.calls} calls, ${PON.tris} tris | HIDDEN: ${POFF.fps.toFixed(1)} fps, ${POFF.calls} calls, ${POFF.tris} tris (visibility ${perfOn[0].vis})`)
ok(perfOn[0].vis === 'visible' && PON.calls > 0 && POFF.calls > 0 && PON.tris > 0, `c6. perf reported (fps ${PON.fps.toFixed(1)} / ${POFF.fps.toFixed(1)}, calls ${PON.calls} / ${POFF.calls}, tris ${PON.tris} / ${POFF.tris})`)
ok(PON.calls - POFF.calls <= 4, `c6. the City costs ${PON.calls - POFF.calls} draw calls (<= 4: one instanced mesh) and ${PON.tris - POFF.tris} triangles`)

// ── c3a: the shots from above (each chamber), before the walks ──
const shot = async (x: number, y: number, z: number, yaw: number, pitch: number, file: string) => {
  await p.evaluate((x: number, y: number, z: number, yw: number, pt: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y); a.pin(true); a.look(yw, pt) }, x, y, z, yaw, pitch)
  await sleep(4000); await hideCard(p); await p.screenshot({ path: `${out}/${file}` })
  await p.evaluate(() => (window as any).__ather.pin(false))
}
const NAMES = ['nw', 'ne', 'se', 'sw']
const yawTo = (fx: number, fz: number, tx: number, tz: number) => Math.atan2(-(tx - fx), -(tz - fz))
await shot(C.cx - 260, C.y + 230, C.cz - 260, yawTo(-260, -260, 0, 0), -0.75, 'b-whole-from-above.png')
for (let k = 0; k < 4; k++) {
  const q = C.pads[k * 5 + 2], dx = (q.x - C.cx), dz = (q.z - C.cz), L = Math.hypot(dx, dz)
  // high over the chamber's outer edge, looking in across it toward the centre
  const hx = C.cx + dx / L * 240, hz = C.cz + dz / L * 240
  await shot(hx, C.y + 110, hz, yawTo(hx, hz, C.cx, C.cz), -0.55, `c-${NAMES[k]}-above.png`)
}

// ── c2: one pad per chamber walks out a door, to the centre, up a stair stub ──
for (const pad of PADS) {
  const R = await p.evaluate((k: number) => (window as any).__crucible.route(k), pad) as { door: number; stair: number; pts: { x: number; y: number; z: number }[] } | null
  ok(!!R, `c2. pad ${pad}: the walk graph has a way out`)
  if (!R) continue
  const P0 = C.pads[pad]
  await p.evaluate((x: number, z: number, yw: number, y: number) => (window as any).__ather.tp(x, z, yw, y), P0.x, P0.z, P0.yaw, C.y + 0.2)
  await tough(p); await sleep(1500)
  await p.evaluate((R: { pts: { x: number; y: number; z: number }[] }, door: { x: number; z: number }, ctr: { x: number; z: number }) => {
    const w = window as any, pts = R.pts, c = w.__cwalk = { k: 1, minDoor: 1e9, minCentre: 1e9, rem: 1e9 }
    clearInterval(w.__cwalkTimer)
    w.__cwalkTimer = setInterval(() => {
      const s = w.__ather.state()
      c.minDoor = Math.min(c.minDoor, Math.hypot(s.px - door.x, s.pz - door.z)); c.minCentre = Math.min(c.minCentre, Math.hypot(s.px - ctr.x, s.pz - ctr.z))
      const q = pts[c.k]
      if (q && Math.hypot(q.x - s.px, q.z - s.pz) < 0.9 && Math.abs(s.py - q.y) < 1.5) c.k++
      const n = pts[Math.min(c.k, pts.length - 1)]
      let rem = Math.hypot(n.x - s.px, n.z - s.pz) + Math.abs(n.y - s.py)
      for (let i = c.k; i + 1 < pts.length; i++) rem += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z)
      c.rem = rem
      w.__ather.look(Math.atan2(-(n.x - s.px), -(n.z - s.pz)), -0.15)
    }, 33)
  }, R, C.doors[R.door] ?? { x: 1e9, z: 1e9 }, C.centre)
  await p.keyboard.down('KeyW')
  let tick = 0
  const res = await walkUntilNoProgress(clk, {
    dist: async () => { if (++tick % 20 === 0) await tough(p); return p.evaluate(() => (window as any).__cwalk.rem) },
    done: () => p.evaluate((n: number) => (window as any).__cwalk.k >= n, R.pts.length),
    stallGameS: 20, capRealS: 1500, minGain: 0.3,
  })
  await p.keyboard.up('KeyW')
  const W = await p.evaluate(() => { const w = window as any; clearInterval(w.__cwalkTimer); const s = w.__ather.state(); return { ...w.__cwalk, px: s.px, py: s.py, pz: s.pz } })
  const top = C.stairs[R.stair].top
  ok(res.ok, `c2. pad ${pad} (chamber ${C.pads[pad].chamber}): walked the route to its end (${W.k}/${R.pts.length}, ${res.why}, ${res.gameS.toFixed(0)} game s / ${res.realS.toFixed(0)} s)`)
  ok(R.door >= 0 && C.doors[R.door].chamber === C.pads[pad].chamber && W.minDoor < 4, `c2. pad ${pad}: out through its chamber's inner door (passed ${W.minDoor.toFixed(1)} m from it)`)
  ok(W.minCentre < 6, `c2. pad ${pad}: reached the centre (${W.minCentre.toFixed(1)} m)`)
  ok(Math.abs(W.py - top.y) < 0.3 && Math.hypot(W.px - top.x, W.pz - top.z) < 2, `c2. pad ${pad}: stands on stair ${R.stair}'s landing (y ${W.py.toFixed(2)} vs ${top.y.toFixed(2)}, ${Math.hypot(W.px - top.x, W.pz - top.z).toFixed(1)} m from its top)`)
  if (pad === PADS[0]) { await p.evaluate(() => { const a = (window as any).__ather; a.look(a.yaw() + Math.PI, -0.2) }); await sleep(2500); await hideCard(p); await p.screenshot({ path: `${out}/d-on-landing-pad${pad}.png` }) }
}

// ── c3b: street level, each chamber from its middle pad looking in ──
for (let k = 0; k < 4; k++) {
  const q = C.pads[k * 5 + 2]
  await p.evaluate((x: number, z: number, yw: number, y: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y); a.look(yw, -0.03) }, q.x, q.z, q.yaw, C.y + 0.1)
  await sleep(4000); await hideCard(p); await p.screenshot({ path: `${out}/e-${NAMES[k]}-street.png` })
}
{ const s = C.stairs[0]
  await p.evaluate((x: number, z: number, yw: number, y: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y); a.look(yw, 0.1) }, s.foot.x, s.foot.z, yawTo(s.foot.x, s.foot.z, s.top.x, s.top.z), C.y + 0.1)
  await sleep(4000); await hideCard(p); await p.screenshot({ path: `${out}/f-stair-stub.png` }) }
await p.close()

// ── c4: the gate. A non-owner with the flag: no City. The owner with no flag: no City, the keeper not on a pad ──
for (const [tag, owner, q] of [['non-owner ?crucible=1', false, '&crucible=1&pad=0'], ['owner, no flag', true, '']] as const) {
  const c = owner ? OW : await ctx(false)
  const g = await open(c, tag), gc = await installGameClock(g)
  await load(g, q)
  const r = await waitFor(gc, () => g.evaluate(() => !!(window as any).__crucible), { gameS: 20, minRealS: 25, capRealS: 200 })
  const s = await state(g).catch(() => ({ px: 0, py: 0, pz: 0 }))
  const onPad = C.pads.some((d: { x: number; z: number }) => Math.hypot(s.px - d.x, s.pz - d.z) < 3) && Math.abs(s.py - C.y) < 1
  ok(!r.ok && !onPad, `c4. ${tag}: no City (${r.ok ? 'UP' : 'none'}), the keeper not on a pad (zone ${await g.evaluate(() => (window as any).__ather.zone()).catch(() => '?')}, y ${s.py.toFixed(1)})`)
  await g.close()
}
// ── c7: a fresh keeper's Wilds near Greg raise no strays (s2b run 1: 0 alive with OR without the City), so the Hollows are FORCED
// with ?hollowtest=N (hollow-test.ts testTopUp: N kept in a 14-38 m ring round the keeper, through the same fight terrain T.walkable
// as the strays). On pad 0 with the City up: Hollows rise round the pad (outside the footprint) and 0 ever inside it ──
{
  const h = await open(OW, 'c7'), hc = await installGameClock(h)
  await load(h, `&crucible=1&pad=0&hollowtest=${HT_N}`)
  await waitFor(hc, () => h.evaluate(() => !!(window as any).__crucible && (window as any).__ather.zone() === 'wilds' && !!(window as any).__ather.combat?.()), { gameS: 60, minRealS: 30, capRealS: 400 })
  await h.evaluate((x: number, z: number, yw: number, y: number) => (window as any).__ather.tp(x, z, yw, y), C.pads[0].x, C.pads[0].z, C.pads[0].yaw, C.y + 0.1)
  await sleep(2500)   // the page clears any Hollow raised under the City before it went up once a second (page.tsx dropUnderCrucible)
  let samples = 0, maxIn = 0, maxAll = 0, champUnder = 0
  await waitFor(hc, async () => { const r = await hollowsIn(h, C.cx, C.cz, HALF); if (r) { samples++; maxIn = Math.max(maxIn, r.inside); maxAll = Math.max(maxAll, r.all); if (r.champ) champUnder++ } return false }, { gameS: HOLD, capRealS: HOLD * 12, pollMs: 2000 })
  const s = await state(h)
  console.log(`  READING c7: ?hollowtest=${HT_N}, ${samples} samples over ${HOLD} game s on pad 0: Hollows alive max ${maxAll}, inside the footprint max ${maxIn}`)
  ok(samples >= 10 && maxAll > 0, `c7. Hollows raised round pad 0 (max ${maxAll} alive, ${samples} samples over ${HOLD} game s)`)
  ok(maxIn === 0 && champUnder === 0, `c7. 0 Hollows ever inside the City's footprint (max ${maxIn}), no champion under it (${champUnder})`)
  ok(Math.abs(s.py - C.y) < 0.5, `c7. the keeper still on the floor after the hold (y ${s.py.toFixed(2)} vs ${C.y.toFixed(2)})`)
  await h.close()
}
// ── c6 + c7 CONTROL: the owner, NO flag, at Greg's waymark in the Wilds, then set down at pad 0's x/z on the Wilds' own ground ──
{
  const g = await open(OW, 'control'), gc = await installGameClock(g)
  await g.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg&hollowtest=${HT_N}`, { waitUntil: 'load', timeout: 240000 })
  await waitFor(gc, () => g.evaluate(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__ather.combat?.()), { gameS: 60, minRealS: 30, capRealS: 400 })
  ok(!(await g.evaluate(() => !!(window as any).__crucible)), 'c7. CONTROL: no flag, no City')
  await g.evaluate((x: number, z: number, yw: number) => { const a = (window as any).__ather; a.tp(x, z, yw); a.look(yw, -0.12) }, C.pads[0].x, C.pads[0].z, C.pads[0].yaw)
  await tough(g); await sleep(3000)
  const P = await perf(g, 4000)
  console.log(`  READING c6 [${GL}] NO flag, pad 0's x/z on the Wilds ground (separate load): ${P.fps.toFixed(1)} fps, ${P.calls} calls`)
  let maxIn = 0, n = 0
  await waitFor(gc, async () => { const h = await hollowsIn(g, C.cx, C.cz, HALF); if (h) { n++; maxIn = Math.max(maxIn, h.inside) } await tough(g); return maxIn > 0 }, { gameS: HOLD, capRealS: HOLD * 12, pollMs: 2000 })
  await g.close()
  ok(maxIn > 0, `c7. CONTROL no City: Hollows ARE raised inside that footprint at the same spot (max ${maxIn}, ${n} samples) = the c7 zero is the fix, not an empty Wilds`)
  }
ok(errs.length === 0, `c5. no page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
