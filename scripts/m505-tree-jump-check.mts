// M505 (Alex 12-08: NO TREE CLIMB). M446 (12-07) took the wall catch / climb / hang / mantle off tree trunks, but a keeper who runs
// up to a Pearlwood's 1.6 m trunk and jumps + DOUBLE jumps still landed on the trunk box's top and stood inside the crown. Since M505
// a trunk is a column for the body (terrain-world bodyTop): no top to stand on. This check: a fresh keeper on the home Green, the
// Green layer served with ONE Pearlwood (green-edits intercepted in the page, nothing written anywhere), runs at the trunk with W
// held from 10 m out; a page rAF driver presses Space when the keeper is within D m of the trunk's middle and again near the apex
// (the double jump), frame-rate proof. Three runs (D = 0.9, 1.1, 1.5: the bands where the old walker landed at 20-60 fps).
// PASS = no run ever stands within 0.6 m of the trunk's middle above the ground (feet <= ground + 0.5 near the trunk), the double
// jump did fire, 0 page errors. The control (a wall still catches) is m446-wall-catch-check.
// No OWNER_KEY needed.   npx tsx scripts/m505-tree-jump-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
import { dismissStartCard } from './lib/start-card.mts'
import { onGreen } from '../src/app/shimmer/open/ather/plot'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
type W = any
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

// the tree 9 m out of the ring's face (m272-green-creative's spot); each run starts 10 m further out on the same line
const TREE = onGreen(0, 9), START = onGreen(0, 19)
const layer = { v: 1, props: [{ id: 'pm505a', k: 'decor:pearlwood', x: TREE.x, z: TREE.z, q: 0, s: 1 }] }
const yaw = Math.atan2(-(TREE.x - START.x), -(TREE.z - START.z))   // the game's yaw: facing = (-sin, -cos)

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errs: string[] = []
try {
  const g = await (await br.createBrowserContext()).newPage(); g.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await g.setViewport({ width: 1280, height: 800 }); await g.evaluateOnNewDocument('window.__name = (f) => f')
  const clk = await installGameClock(g)
  await g.evaluateOnNewDocument(() => { localStorage.setItem('ather:shimmer:birthRune', 'star'); if (!sessionStorage.getItem('m505tut')) { sessionStorage.setItem('m505tut', '1'); localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true })) } })
  await g.setRequestInterception(true)
  let served = 0
  g.on('request', q => { if (q.url().includes('/shimmer/open/green-edits')) { served++; q.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(layer) }) } else q.continue() })
  await g.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 }); await g.waitForFunction(() => typeof (window as W).__ather?.travel === 'function', { timeout: 240000 })
  const inPlot = await waitFor(clk, () => g.evaluate(() => (window as W).__ather?.zone?.() === 'plot'), { gameS: 30, capRealS: 180 })
  ok(inPlot.ok, 'the keeper wakes on the home Green (zone plot)')
  await dismissStartCard(g, 30000).catch(e => console.log('  ' + String(e)))
  const drawn = await waitFor(clk, () => g.evaluate(() => !!(window as W).__scenery?.()?.items?.some((i: any) => i.k === 'decor:pearlwood')), { gameS: 30, capRealS: 120 })
  const treeY = await g.evaluate(() => (window as W).__scenery?.()?.items?.find((i: any) => i.k === 'decor:pearlwood')?.y ?? null)
  ok(drawn.ok && served > 0 && Number.isFinite(treeY), `the Green draws the served Pearlwood (green-edits served ${served}x, tree at y ${treeY})`)

  for (const D of [0.9, 1.1, 1.5]) {
    await g.evaluate((x: number, z: number, y: number) => { const a = (window as W).__ather; a.combat?.()?.hollows && (a.combat().hollows.length = 0); a.tp(x, z, y); a.look?.(y, -0.1) }, START.x, START.z, yaw)
    await waitGameSeconds(clk, 1, { minRealS: 2 })
    const g0 = await g.evaluate(() => (window as W).__ather.state().py as number)
    // the driver: Space down when grounded within D of the trunk, up the next frame, down again once airborne and vy < 2 (the double
    // jump), up the next frame. It also records every frame: feet over the trunk's middle while grounded, the closest approach.
    await g.evaluate((tx: number, tz: number, D: number) => { const w = window as W
      const key = (t: string) => window.dispatchEvent(new KeyboardEvent(t, { code: 'Space', key: ' ', bubbles: true }))
      w.__m505 = { tr: [] as string[], ph: 0, jumps: 0, airJ: 0, topOn: -1e9, topNear: -1e9, minD: 1e9, done: false }
      const tick = () => { const r = w.__m505, s = w.__ather.state(), d = Math.hypot(s.px - tx, s.pz - tz)
        r.minD = Math.min(r.minD, d)
        if (r.ph < 4) w.__ather.look?.(Math.atan2(-(tx - s.px), -(tz - s.pz)), -0.1)   // steer at the trunk's middle, as a player would (W = camera forward)
        if (!s.airborne && d < 0.6) r.topOn = Math.max(r.topOn, s.py)
        if (!s.airborne && d < 2) r.topNear = Math.max(r.topNear, s.py)
        if (s.airJumps > r.airJ) r.airJ = s.airJumps
        if (r.ph >= 1 && r.tr.length < 40) r.tr.push(`${d.toFixed(2)}/${s.py.toFixed(2)}/${s.vy.toFixed(1)}/${s.airborne ? 'A' : 'G'}/${Math.hypot(s.hvx, s.hvz).toFixed(1)}`)
        if (r.ph === 0 && !s.airborne && d < D) { key('keydown'); r.ph = 1; r.jumps++ }
        else if (r.ph === 1) { key('keyup'); r.ph = 2 }
        else if (r.ph === 2 && s.airborne && s.vy < 2) { key('keydown'); r.ph = 3; r.jumps++ }
        else if (r.ph === 3) { key('keyup'); r.ph = 4 }
        if (!r.done) requestAnimationFrame(tick) }
      requestAnimationFrame(tick) }, TREE.x, TREE.z, D)
    await g.keyboard.down('KeyW')
    const fin = await waitFor(clk, () => g.evaluate(() => (window as W).__m505.ph >= 4), { gameS: 8, capRealS: 240, pollMs: 200 })
    await waitGameSeconds(clk, 2.5, { minRealS: 2 })   // the landing (or not) after the double jump, W still held
    await g.keyboard.up('KeyW')
    const r = await g.evaluate(() => { const w = window as W; w.__m505.done = true; const s = w.__ather.state(); return { ...w.__m505, y: s.py, x: s.px, z: s.pz } })
    console.log(`  D ${D}: ground ${g0.toFixed(2)}, presses ${r.jumps}, air jumps ${r.airJ}, closest ${r.minD.toFixed(2)} m, grounded on the trunk ${r.topOn > -1e8 ? r.topOn.toFixed(2) : 'never'}, highest grounded feet within 2 m ${r.topNear.toFixed(2)}, end feet ${r.y.toFixed(2)}`)
    console.log(`    trace d/feet/vy/air/hv: ${r.tr.join(' ')}`)
    ok(fin.ok && r.jumps === 2 && r.airJ >= 1, `D ${D}: the run reached the trunk and did jump + DOUBLE jump (presses ${r.jumps}, air jumps ${r.airJ})`)
    ok(r.topOn < g0 + 0.5 && r.topNear < g0 + 0.5, `D ${D}: never stands on the Pearlwood's trunk: feet stay on the ground near it (max ${r.topNear.toFixed(2)} vs ground ${g0.toFixed(2)}, trunk top ${(treeY + 1.6).toFixed(2)})`)
  }
  await g.close()
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
