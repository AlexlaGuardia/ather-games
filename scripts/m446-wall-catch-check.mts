// M446 (Alex RULED 12-07: no wall-catch climb on tree trunks): the control. A WALL still catches. A fresh keeper on the home Green
// (folded save, as m272-green-creative seeds it) sprints 12 m straight at the nearest mist wall of the starting squares (a tall box,
// no noClimb tag) with W held; a page rAF recorder reads the walker every frame. PASS = the wall catch fired (wallCatchT > 0 or
// catchClimb) at the wall. The tree half (a trunk never catches) is m272-green-creative-check's 'never on top' assert.
// No OWNER_KEY needed.   npx tsx scripts/m446-wall-catch-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
import { dismissStartCard } from './lib/start-card.mts'
import { mistWalls, plotShape, STARTING_SQUARES, HOME_LANDING } from '../src/app/shimmer/open/ather/plot'
import { terrainWorld } from '../src/app/shimmer/open/terrain-world'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
type W = any
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

// the run: the mist wall nearest the landing whose 12 m approach (square to its face) is clear, flat-ish land, nothing in the way
const owned = new Set<string>(STARTING_SQUARES), shape = plotShape(owned), w = terrainWorld(shape), RUN = 12
let best: { x: number; z: number; yaw: number; wx: number; wz: number; d: number } | null = null
for (const b of mistWalls(owned)) {
  const alongX = b.x1 - b.x0 > b.z1 - b.z0
  for (let t = 0.25; t <= 0.75; t += 0.25) {
    const mx = alongX ? b.x0 + (b.x1 - b.x0) * t : (b.x0 + b.x1) / 2, mz = alongX ? (b.z0 + b.z1) / 2 : b.z0 + (b.z1 - b.z0) * t
    for (const s of [-1, 1]) {
      const nx = alongX ? 0 : s, nz = alongX ? s : 0   // from the wall out to the start
      const sx = mx + nx * (RUN + 0.3), sz = mz + nz * (RUN + 0.3)
      const g0 = shape.ground(sx, sz); if (!Number.isFinite(g0)) continue
      let clear = true
      for (let m = 0.8; m <= RUN && clear; m += 0.4) {
        const x = mx + nx * (0.3 + m), z = mz + nz * (0.3 + m), g = shape.ground(x, z)
        if (!Number.isFinite(g) || Math.abs(g - g0) > 0.6 || !w.bodyFree(x, z, g + 0.02)) clear = false
      }
      if (!clear) continue
      const d = Math.hypot(sx - HOME_LANDING.x, sz - HOME_LANDING.z)
      if (!best || d < best.d) best = { x: sx, z: sz, yaw: Math.atan2(nx, nz), wx: mx, wz: mz, d }   // yaw: facing -n (the game's yaw = atan2(-fx, -fz))
    }
  }
}
ok(!!best, `found a clear ${RUN} m run at a mist wall ${best ? `(start ${best.x.toFixed(1)}, ${best.z.toFixed(1)} -> wall ${best.wx.toFixed(1)}, ${best.wz.toFixed(1)})` : ''}`)

const br = await puppeteer.launch({ protocolTimeout: 240000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
try {
  if (!best) throw new Error('no run')
  const g = await (await br.createBrowserContext()).newPage(); g.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await g.setViewport({ width: 1280, height: 800 }); await g.evaluateOnNewDocument('window.__name = (f) => f')
  const clk = await installGameClock(g)
  await g.evaluateOnNewDocument(() => { localStorage.setItem('ather:shimmer:birthRune', 'star'); if (!sessionStorage.getItem('m446tut')) { sessionStorage.setItem('m446tut', '1'); localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true })) } })
  await g.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 }); await g.waitForFunction(() => typeof (window as W).__ather?.travel === 'function', { timeout: 240000 })
  const inPlot = await waitFor(clk, () => g.evaluate(() => (window as W).__ather?.zone?.() === 'plot'), { gameS: 30, capRealS: 180 })
  ok(inPlot.ok, 'the keeper wakes on the home Green (zone plot)')
  await dismissStartCard(g, 30000).catch(e => console.log('  ' + String(e)))
  await g.evaluate((x: number, z: number, yaw: number) => { const a = (window as W).__ather; a.combat?.()?.hollows && (a.combat().hollows.length = 0); a.tp(x, z, yaw); a.look?.(yaw, -0.1) }, best.x, best.z, best.yaw)
  await waitGameSeconds(clk, 1, { minRealS: 2 })
  const st = await g.evaluate(() => { const s = (window as W).__ather.state(); return { x: s.px, z: s.pz } })
  ok(Math.hypot(st.x - best.x, st.z - best.z) < 1, `stood at the run's start (${st.x.toFixed(1)}, ${st.z.toFixed(1)})`)
  await g.evaluate(() => { const w = window as W; w.__m446 = { caught: false, maxHv: 0, catchHv: 0, minD: 1e9 }
    const tick = () => { const s = w.__ather.state(), r = w.__m446; const hv = Math.hypot(s.hvx, s.hvz); r.maxHv = Math.max(r.maxHv, hv)
      if (!r.caught && (s.wallCatchT > 0 || s.catchClimb)) { r.caught = true; r.catchHv = r.maxHv }
      if (!r.done) requestAnimationFrame(tick) }
    requestAnimationFrame(tick) })
  await g.keyboard.down('KeyW')
  const hit = await waitFor(clk, () => g.evaluate(() => (window as W).__m446.caught), { gameS: 6, capRealS: 240, pollMs: 200 })
  await g.keyboard.up('KeyW')
  const r = await g.evaluate(() => { const w = window as W; w.__m446.done = true; const s = w.__ather.state(); return { ...w.__m446, x: s.px, z: s.pz, y: s.py } })
  const dWall = best.yaw === 0 || Math.abs(best.yaw) === Math.PI ? Math.abs(r.z - best.wz) : Math.abs(r.x - best.wx)
  console.log(`  run: top speed ${r.maxHv.toFixed(2)} m/s, caught ${r.caught} (at ${r.catchHv.toFixed(2)} m/s), ended ${dWall.toFixed(2)} m from the wall's middle plane, feet ${r.y.toFixed(2)}`)
  ok(hit.ok && r.caught, `a sprint into a WALL still catches (wall catch fired, top speed ${r.maxHv.toFixed(2)} m/s)`)
  await g.close()
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
