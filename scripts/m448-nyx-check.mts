// ── M448 check (Alex 12-05): Nyx's surface shows the Travelers Station only, and the Passage sits right under his sculpt ──
// A fresh Star-born keeper on the continent (no spine): (1) at Rune Hold / Ashfeld / Gale Haven the towns stand with no
// building but the Station (window.__towns), the Station's door is lit, shots: an overview of Rune Hold + the Station;
// (2) THE PASSAGE: the bore's east mouth was fitted to the published ground (window.__passageFit), the keeper stands on
// the road outside it, walks IN on foot (steered down the bore's centre line), with no drop or climb at the mouth, to the
// market's side door, walks into the hall, and E at the vessel counter opens it. 0 page errors.
//   npx tsx scripts/m448-nyx-check.mts [--url https://ather.games] [--out docs/looks/m448-2026-12-05]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { dismissStartCard } from './lib/start-card.mts'
import { makeRegion, boreAt, type RegionMeta } from '../src/app/shimmer/open/region'
import { doorsCached } from '../src/app/shimmer/open/business/doors'
import { cleanEdits } from '../src/app/shimmer/open/ather/wilds-edits'
import { applyNyxLayer } from '../src/app/shimmer/world/nyx-builder'
import { fitBoreMouths } from '../src/app/shimmer/open/continent/passage-fit'
import { buildCavern } from '../src/app/shimmer/open/cavern'
import { cachedPlan } from '../src/app/shimmer/open/foot-solids'
import { setNyxClear } from '../src/app/shimmer/world/nyx-clear'
import { setNyxPads, PADS_DEFAULT, foundationKind } from '../src/app/shimmer/world/nyx-foundations'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m448-2026-12-05'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(500) } return false }

// the world as the page builds it: the export + Alex's published layer + the M448 fit (the bore + the market in node)
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
applyNyxLayer(R.meta as never, R.h, cleanEdits(JSON.parse(readFileSync('src/app/shimmer/world/nyx-edits.json', 'utf8'))))
fitBoreMouths(R)
const T = R.meta.network!.tunnels![0], LEN = T.pts.slice(1).reduce((a, p, k) => a + Math.hypot(p[0] - T.pts[k][0], p[1] - T.pts[k][1]), 0)
const cave = buildCavern(R)!
const doorMid = (cave.doorS[0] + cave.doorS[1]) / 2
const station = doorsCached(R, 'rune-hold').find(d => d.key === 'front:station')!
const yawTo = (dx: number, dz: number) => Math.atan2(-dx, -dz)   // the walker faces (dx, dz)
// ★ M448 s2 CHANGED THIS (the ruling changed, Alex 12-05 17:52): the stand-ins (world/nyx-clear.ts NYX_STAND_INS) stand with the
// Station, so a town's drawn buildings = its cleared plan's (Rune Hold: the Station + 3 stand-ins; Ashfeld, Gale Haven: none)
// ★ M448 s6 CHANGED THIS (foundations ON by default, world/nyx-foundations.ts PADS_DEFAULT): a store / bar / office door stands on
// a FOUNDATION (pad + desk), not on its stand-in building, so the town draws only its OUTDOOR doors' buildings (+ the Station).
// Node has no URL, so the switch is set to the page's default here (the page reads the same constant)
setNyxPads(PADS_DEFAULT)
setNyxClear(true)
const standing = new Map(meta.places.map((q, i) => [q.id, cachedPlan(R, i).buildings.length] as const))
// ★ M461 follow-up (magi-m448fix 12-06): with the Station cut laid (spine on: page.tsx cutStationFor, continent/station-cut.ts)
// the walk-in hall (station-hall.tsx, window.__hall) stands where the Station block stood, and foot-solids.ts withoutHall drops
// every front:'station' building from Rune Hold's shown plan. This node region has no cut, so count those blocks here and
// subtract them when the page says the hall is up (the count comes from the plan, never a literal)
const rhi = meta.places.findIndex(q => q.id === 'rune-hold')
const rhStation = cachedPlan(R, rhi).buildings.filter(b => b.front === 'station').length
const rhStandIns = cachedPlan(R, rhi).buildings.length - rhStation
// ★ M448 s4 CHANGED THIS (s3, Alex 12-06 morning: "ALL working shops back as Nyx stand-ins"): every door the full plan binds is a
// stand-in, so a town's cleared plan = exactly the buildings its lit doors stand on (Rune Hold: + the Station). Pinned per town
const doorBuildings = new Map(meta.places.map(q => [q.id, new Set(doorsCached(R, q.id).filter(d => !(PADS_DEFAULT && foundationKind(d.key, !!d.offer) !== 'outdoor')).map(d => d.b)).size] as const))
const offPlan = meta.places.filter(q => standing.get(q.id) !== doorBuildings.get(q.id)).map(q => `${q.id} ${standing.get(q.id)}/${doorBuildings.get(q.id)}`)
setNyxClear(null)
ok(rhStation === 1 && offPlan.length === 0, `every town's cleared plan = the buildings its lit doors stand on (Rune Hold: the Station ${rhStation} + ${rhStandIns} stand-ins)${offPlan.length ? ': ' + offPlan.join(', ') : ''}`)

const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await p.goto(`${url}/shimmer/open/continent?hour=13`, { waitUntil: 'domcontentloaded', timeout: 240000 })
  await p.evaluate(() => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.removeItem('open.loadout.v1') })
  await p.reload({ waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('!!window.__drive && !!window.__towns', { timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  await sleep(3000); await p.mouse.click(640, 380).catch(() => {}); await sleep(500)
  // the drive card ('Press any key to drive') covered every shot: a key press passes it
  for (let k = 0; k < 5 && /Press any key to drive/.test(await p.evaluate(() => document.body.innerText)); k++) { await p.keyboard.press('ShiftLeft'); await sleep(1200) }
  ok(!/Press any key to drive/.test(await p.evaluate(() => document.body.innerText)), 'the drive card is gone (shots are clear)')
  const foot = () => p.evaluate(() => (window as any).__drive.foot()) as Promise<{ mode: string; px: number; py: number; pz: number }>
  const tp = (x: number, z: number, yaw: number, pitch = -0.08) => p.evaluate(`window.__drive.footTp(${x}, ${z}, ${yaw}, ${pitch})`)
  const towns = () => p.evaluate(() => (window as any).__towns.shown()) as Promise<{ place: string; buildings: number; station: boolean }[]>

  // ── 1. THE SURFACE: only the Station
  ok(await p.evaluate(() => (window as any).__towns.nyxClear === true), 'the clear is on by default (no ?nyxclear)')
  const hallUp = await poll(() => p.evaluate(() => !!(window as any).__hall), 8000)   // the Station cut is laid: the hall replaces the Station block
  if (hallUp) standing.set('rune-hold', standing.get('rune-hold')! - rhStation)
  console.log(`(the Station hall is ${hallUp ? 'up: Rune Hold expects the plan minus the Station block' : 'not up: the Station block stands'}, ${standing.get('rune-hold')} building(s))`)
  for (const id of ['ashfeld', 'gale-haven', 'rune-hold']) {
    const q = meta.places.find(x => x.id === id)!
    await tp(q.x + 30, q.z + 30, yawTo(-1, -1), -0.12)
    const seen = await poll(async () => (await towns()).some(t => t.place === id), 30000)
    const t = (await towns()).find(x => x.place === id)
    ok(seen && !!t && t.buildings === standing.get(id) && (id === 'rune-hold' ? t.buildings === rhStandIns + (hallUp ? 0 : rhStation) : t.buildings > 0), `${id}: ${t?.buildings ?? '?'} building(s) drawn (${id === 'rune-hold' ? (hallUp ? `the ${rhStandIns} stand-ins; the Station is the walk-in hall` : `the Station + ${rhStandIns} stand-ins`) : `its ${standing.get(id)} stand-ins`})`)
    await sleep(2500); await p.screenshot({ path: `${out}/a-${id}.jpg`, quality: 80 })
  }
  const all = await towns()
  ok(all.every(t => t.buildings === standing.get(t.place)) && all.find(t => t.place === 'rune-hold')?.station === true, `every town drawn: only the Station + the stand-ins, its field stands (${JSON.stringify(all)})`)
  // the overview: Rune Hold from 70 m up the road, looking down on the Station
  const sx = station.b.x, sz = station.b.z, ox = station.at.x - station.b.x, oz = station.at.z - station.b.z, ol = Math.hypot(ox, oz) || 1
  await tp(sx + (ox / ol) * 70, sz + (oz / ol) * 70, yawTo(-ox, -oz), -0.18); await sleep(3500)
  await p.screenshot({ path: `${out}/b-overview-rune-hold.jpg`, quality: 80 })
  await tp(station.at.x + (ox / ol) * 9, station.at.z + (oz / ol) * 9, yawTo(-ox, -oz), -0.05); await sleep(3000)
  await p.screenshot({ path: `${out}/c-the-station.jpg`, quality: 80 })
  await tp(station.at.x + (ox / ol) * 1.2, station.at.z + (oz / ol) * 1.2, yawTo(-ox, -oz));
  ok(await poll(async () => (await p.evaluate(() => (window as any).__market?.reach?.())) === 'front:station', 15000), `the Station's door is lit (reach ${await p.evaluate(() => (window as any).__market?.reach?.())})`)

  // ── 2. THE PASSAGE: the fitted east mouth, walked in from the road
  const fit = await p.evaluate(() => (window as any).__passageFit) as { end: number; rise: number; ramp: number }[]
  ok(Array.isArray(fit) && fit.length === 1 && fit[0].end === 1 && fit[0].rise > 3, `the page fitted the east mouth to Alex's ground (${JSON.stringify(fit)})`)
  const e = boreAt(T, LEN), outX = e.x + e.ux * 14, outZ = e.z + e.uz * 14
  await tp(outX, outZ, yawTo(-e.ux, -e.uz), -0.05); await sleep(3000)
  const f0 = await foot()
  ok(Math.abs(f0.py - R.groundAt(outX, outZ)) < 1, `on the road outside the east mouth (y ${f0.py.toFixed(2)} vs ground ${R.groundAt(outX, outZ).toFixed(2)})`)
  await p.screenshot({ path: `${out}/d-passage-mouth.jpg`, quality: 80 })
  // steer down the centre line: every 0.4 s face the point 10 m further in from where the walker is
  const sOf = (x: number, z: number) => { let best = 0, bd = Infinity; for (let s = 0; s <= LEN; s += 1) { const b = boreAt(T, s), d = Math.hypot(b.x - x, b.z - z); if (d < bd) { bd = d; best = s } } return { s: best, d: bd } }
  await p.keyboard.down('KeyW')
  let prev = f0.py, worst = 0, worstAt = '', inBore = false, floorErr = 0, shotIn = false, reached = false
  const t0 = Date.now()
  // ~3 fps on the EliteDesk: a walker covers ~20 m in 2 min, so the walk proves the MOUTH (in 25 m past it), not the 180 m to the door.
  // M486 (M487's rule): the cap is the walker's PROGRESS, not the wall clock (the frame loop caps a frame at 0.1 s of game time, so a
  // slow runner walks slowly; JNlyRmQN9 reached s 507 of 522 when a flat 150 s ran out). It ends if the walker STALLS (gets no further
  // toward the point 15 m in for 20 s of wall clock) or 360 s pass. Progress is the straight distance to that point, not s: s sits at
  // LEN for the 14 m of road outside the mouth (its first run here 'stalled' at s 522 while the walker was walking).
  const goal = boreAt(T, LEN - 15)
  let bestD = Infinity, bestAt = Date.now()
  while (Date.now() - t0 < 360000) {
    const f = await foot(), { s, d } = sOf(f.px, f.pz)
    const dGoal = Math.hypot(f.px - goal.x, f.pz - goal.z)
    if (dGoal < bestD - 0.05) { bestD = dGoal; bestAt = Date.now() } else if (Date.now() - bestAt > 20000) break
    const jump = Math.abs(f.py - prev); if (jump > worst) { worst = jump; worstAt = `s ${s.toFixed(0)}` }
    prev = f.py
    if (s < LEN - 2 && d < 4) { inBore = true; floorErr = Math.max(floorErr, Math.abs(f.py - boreAt(T, s).y)) }
    if (!shotIn && s < LEN - 40) { shotIn = true; await p.screenshot({ path: `${out}/e-passage-bore.jpg`, quality: 80 }) }
    if (s <= LEN - 15) { reached = true; break }
    const g = boreAt(T, Math.max(0, s - 10))
    await p.evaluate(`window.__drive.look(${yawTo(g.x - f.px, g.z - f.pz)}, -0.05)`)
    await sleep(400)
  }
  await p.keyboard.up('KeyW')
  ok(inBore, 'walked INTO the bore from the road')
  ok(worst < 1.2, `no drop or climb on the way in (worst ${worst.toFixed(2)} m between samples at ${worstAt})`)
  ok(floorErr < 1, `on the bore's floor all the way (worst ${floorErr.toFixed(2)} m off it)`)
  ok(reached, `walked 15 m into the bore past the mouth (s ${sOf((await foot()).px, (await foot()).pz).s.toFixed(0)} of ${LEN.toFixed(0)}, ${Math.round((Date.now() - t0) / 1000)} s${reached ? '' : ', stalled or capped'})`)
  // the side door: stand just inside it (on the carved floor 6 m off the bore's centre line) and walk on toward the hall
  const hall = cave.rooms.find(r => r.id === 'hall')!
  const bd = boreAt(T, doorMid), du = { x: bd.uz * cave.side, z: -bd.ux * cave.side }
  const din = { x: bd.x + du.x * 7, z: bd.z + du.z * 7 }
  ok(cave.inside(din.x, din.z), 'the side door\'s first metres are carved floor')
  await tp(din.x, din.z, yawTo(du.x, du.z)); await sleep(2500)
  await p.screenshot({ path: `${out}/e2-passage-side-door.jpg`, quality: 80 })
  const f1 = await foot(), d0 = Math.hypot(f1.px - hall.x, f1.pz - hall.z)
  await p.evaluate(`window.__drive.look(${yawTo(hall.x - f1.px, hall.z - f1.pz)}, -0.05)`)
  await p.keyboard.down('KeyW')
  let inCave = false
  const t1 = Date.now()
  while (Date.now() - t1 < 60000) {
    const f = await foot()
    if (Math.hypot(f.px - hall.x, f.pz - hall.z) < d0 - 6) { inCave = true; break }
    await p.evaluate(`window.__drive.look(${yawTo(hall.x - f.px, hall.z - f.pz)}, -0.05)`)
    await sleep(400)
  }
  await p.keyboard.up('KeyW')
  const f2 = await foot()
  ok(inCave && Math.abs(f2.py - cave.y) < 0.6, `walked on from the side door toward the market hall, on its floor (${Math.hypot(f2.px - hall.x, f2.pz - hall.z).toFixed(1)} m from its middle, y ${f2.py.toFixed(2)} vs floor ${cave.y.toFixed(2)})`)
  await sleep(1500); await p.screenshot({ path: `${out}/f-passage-hall.jpg`, quality: 80 })
  // the vessel counter
  const counter = await p.evaluate(() => { const c = (window as any).__vesselCounter; return c ? c() : null }) as { x: number; z: number } | null
  ok(!!counter, 'the vessel counter is in the market')
  if (counter) {
    await tp(counter.x + 1.4, counter.z, Math.atan2(1.4, 0), -0.2); await sleep(2000)
    await poll(async () => /E at the counter/i.test(await p.evaluate(() => document.body.innerText)), 20000)
    let opened = false
    for (let k = 0; k < 10 && !opened; k++) { await p.keyboard.press('KeyE'); opened = await poll(async () => !!(await p.$('[data-panel="vessel-shop"]')), 3000) }   // ~3 fps: the reach lags
    ok(opened, 'E at the vessel counter opens it')
    await sleep(800); await p.screenshot({ path: `${out}/g-vessel-counter.jpg`, quality: 80 })
    await p.keyboard.press('Escape'); await sleep(600)
  }
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `M448: ${fails} FAIL` : 'M448: ALL PASS')
process.exit(fails ? 1 : 0)
