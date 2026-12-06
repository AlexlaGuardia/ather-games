// BETA M460 on prod (Alex 12-05 "floors and walls are blocking each other ... very loose"): in plan mode a floor and a wall never block
// each other. DESKTOP 1280x800 (M305), fresh profile, a TEST garden seeded in localStorage (never a live save; POSTs stubbed).
//  1 a floor slab planned, then a wall drawn across it: accepted  2 a wall drawn, then a floor slab planned across it: accepted
//  3 a wall drawn, then open floor (Floor tool) dragged across it: accepted  4 the plan saved, kept over a reload
//  5 Build: everything stands, saved; a reload renders the built plot with 0 page errors
// s2: 6 floor on floor 25% yes / 50% no  7 wall panel on wall panel 25% yes / 50% no  8 a slab aimed off the metre lines inside
//  a closed room snaps flush onto its cells; the plan kept over a reload
//   npx tsx scripts/m460-loose-check.mts [--url ...] [--out dir] [--leg8]
//   --leg8: leg 8 alone (room snap + its reload) on a fresh test garden; the full run passes the 500 s box-browser cap (sprites-M460refuse)
import puppeteer from 'puppeteer-core'
import { showTab, pickCard as pickCardLib } from './lib/plan-menu.mts'
import { mkdirSync } from 'fs'
import * as THREE from 'three'
import { TABLE, KEEP_CLEAR, benchOf } from '../src/app/shimmer/open/ather/rooms'
import { SCENERY } from '../src/app/shimmer/open/ather/scenery'
import { buildCatalog, BUILD_PIECES } from '../src/app/shimmer/open/ather/build-catalog'
import { STARTING_SQUARES, squareAt, sqId, GROUND_Y } from '../src/app/shimmer/open/ather/plot'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m460')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const LEG8 = process.argv.includes('--leg8')
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
let W = 1280, H = 800; const PITCH = 0.98   // = build-mode.tsx BUILD_CAM.PITCH

const held = new Set(STARTING_SQUARES)
const isHeld = (x: number, z: number) => { const s = squareAt(x, z); return !!s && held.has(sqId(s.i, s.j)) }
let spot: { x: number; z: number } | null = null
for (const R of [14, 12, 10, 8]) {
  for (let z = -150; z <= 150 && !spot; z++) for (let x = -150; x <= 150 && !spot; x++) {
    let good = KEEP_CLEAR.every(c => Math.hypot(c.x - x, c.z - z) > c.r + R)
    for (let a = 0; a < 16 && good; a++) for (const d of [0, R / 2, R]) { if (!isHeld(x + Math.cos(a * Math.PI / 8) * d, z + Math.sin(a * Math.PI / 8) * d)) good = false }
    if (good) spot = { x, z }
  }
  if (spot) break
}
if (!spot) { console.log('no clear held spot'); process.exit(1) }
const X0 = spot.x - 3, X1 = spot.x + 3, Z0 = spot.z - 3, Z1 = spot.z + 3   // 6 x 6
console.log(`room ${X0}..${X1} x ${Z0}..${Z1}`)
// plan mode's lens (build-mode.tsx lensFor) → screen pixels
function screenOf(v: { x: number; z: number; h: number; yaw: number }, wx: number, wz: number, wy = 0) {
  const back = v.h / Math.tan(PITCH)
  const cam = new THREE.PerspectiveCamera(75, W / H, 0.05, 900)
  cam.position.set(v.x + Math.sin(v.yaw) * back, GROUND_Y + v.h, v.z + Math.cos(v.yaw) * back); cam.rotation.set(-PITCH, v.yaw, 0, 'YXZ'); cam.updateMatrixWorld()
  const p = new THREE.Vector3(wx, GROUND_Y + wy, wz).project(cam)
  return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H }
}

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const RZ = (Z0 + Z1) / 2
const PHONE = false, N = 'desktop'
async function run() {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: W, height: H })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const works = { v: 1, rooms: [], chests: [], pieces: [] }
  await p.evaluateOnNewDocument((works: string) => {
    const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
    if (sessionStorage.getItem('m460')) return; sessionStorage.setItem('m460', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    const slots: unknown[] = Array(32).fill(null); slots[0] = { id: 'repeater', n: 1 }; slots[8] = { id: 'goldwood_plank', n: 99 }; slots[9] = { id: 'goldwood_plank', n: 99 }; slots[10] = { id: 'stone_brick', n: 40 }
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
    localStorage.setItem('open.works.v1', works)
  }, JSON.stringify(works))
  const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('open.works.v1') ?? '{}'))
  const planks = () => p.evaluate(() => (JSON.parse(localStorage.getItem('open.inv.v1') ?? '{"slots":[]}').slots as any[]).filter(s => s?.id === 'goldwood_plank').reduce((a, s) => a + s.n, 0))
  const stores = () => p.evaluate(() => JSON.stringify([(JSON.parse(localStorage.getItem('open.inv.v1') ?? '{}').slots), Object.keys(localStorage).filter(k => /bank/.test(k)).sort().map(k => localStorage.getItem(k))]))
  const drafts = (w: any) => [w.walls, w.cols, ...(w.upper ?? []).map((u: any) => u.walls)].flatMap(m => Object.entries(m ?? {})).filter(([, v]: any) => v.draft).map(([k]) => k)
  const hideCard = () => p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => /Click to play|Tap to play/.test(d.textContent ?? '')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' })
  const shot = async (n: string) => { await hideCard(); try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
  const tapEl = async (sel: string) => { const b = await p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (!b) return false; await (PHONE ? p.touchscreen : { tap: (x: number, y: number) => p.mouse.click(x, y) }).tap(b.x, b.y); return true }
  const poll = async (fn: () => Promise<boolean>, ms = 10000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(250) } return false }
  const view = () => p.evaluate(() => (window as any).__build.view())
  const settled = () => poll(async () => { const a = await view(); await sleep(500); const b = await view(); return Math.hypot(a.x - b.x, a.z - b.z) < 0.02 && Math.abs(a.yaw) < 0.01 && Math.abs(a.h - b.h) < 0.05 }, 60000)
  const unblock = (x: number, y: number) => p.evaluate((px: number, py: number) => { for (const e of document.elementsFromPoint(px, py)) { if (e.tagName === 'CANVAS') break; (e as HTMLElement).style.pointerEvents = 'none'; (e as HTMLElement).dataset.pe = '1' } }, x, y)
  const reblock = () => p.evaluate(() => document.querySelectorAll<HTMLElement>('[data-pe]').forEach(e => { e.style.pointerEvents = ''; delete e.dataset.pe }))
  const drag = async (a: { x: number; y: number }, b: { x: number; y: number }) => {
    await unblock(a.x, a.y); await unblock(b.x, b.y)
    if (PHONE) { await p.touchscreen.touchStart(a.x, a.y); for (let n = 1; n <= 10; n++) { await p.touchscreen.touchMove(a.x + (b.x - a.x) * n / 10, a.y + (b.y - a.y) * n / 10); await sleep(40) } await p.touchscreen.touchEnd() }
    else { await p.mouse.move(a.x, a.y); await p.mouse.down(); for (let n = 1; n <= 10; n++) { await p.mouse.move(a.x + (b.x - a.x) * n / 10, a.y + (b.y - a.y) * n / 10); await sleep(40) } await p.mouse.up() }
    await reblock(); await sleep(900)
  }
  const line = async (x0: number, z0: number, x1: number, z1: number) => { await settled(); const v = await view(); await drag(screenOf(v, x0, z0), screenOf(v, x1, z1)) }
  const grid = () => p.evaluate(() => { const g = (window as any).__planGrid; return g ? { seg: g.segments, lv: g.lv, id: g.id, y: g.y() } : null })
  const has = (x: number, z: number) => p.evaluate((x, z) => !!(window as any).__planGrid?.has(x, z), x, z)
  const load = async () => {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3500); await hideCard()
    if (PHONE) await p.touchscreen.tap(W / 2, H - 200); else await p.mouse.click(W / 2, H / 2); await sleep(800)
    await p.evaluate(() => document.exitPointerLock?.())
  }
  const fly = async () => {
    for (let t = 0; t < 3; t++) {
      await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z, Math.PI / 4), TABLE.x + 1.6, TABLE.z + 1.6); await sleep(1800)
      await p.keyboard.press('e'); await sleep(1200)
      if (await poll(() => p.evaluate(() => (window as any).__build?.on() === true), 4000)) break   // M210 s1: E at the table lifts straight into the builder (was: the table panel, then PLAN)
    }
    await p.evaluate((x: number, z: number) => (window as any).__build.to(x, z, 0), X0 + 2, RZ); await sleep(500)
    return await p.evaluate(() => (window as any).__build?.on() === true)
  }
  const planned = async () => ((await read()).planned ?? []) as any[]
  const stood = async () => ((await read()).pieces ?? []) as any[]
  const bagOf = (id: string) => p.evaluate((id: string) => (JSON.parse(localStorage.getItem('open.inv.v1') ?? '{"slots":[]}').slots as any[]).filter(s => s?.id === id).reduce((a, s) => a + s.n, 0), id)
  const at = async (x: number, z: number) => { await settled(); const v = await view(), q = screenOf(v, x, z); await unblock(q.x, q.y); if (PHONE) await p.touchscreen.tap(q.x, q.y); else { await p.mouse.move(q.x, q.y); await sleep(500); await p.mouse.click(q.x, q.y) } await sleep(700); await reblock() }
  const pickCard = async (id: string) => { if (!(await p.$('[data-catalog]'))) { await tapEl('[data-act="wall-catalog"]'); await sleep(700) } await showTab(p, `[data-cat="piece:${id}"]`); const r = await tapEl(`[data-cat="piece:${id}"]`); await sleep(900); return r }
  const setAt = async (x: number, z: number) => { const n = (await planned()).length; for (let t = 0; t < 3 && (await planned()).length === n; t++) { await at(x, z); if (PHONE) { await tapEl('[data-act="place"]'); await sleep(800) } } return (await planned()).length === n + 1 }
  const stop = async () => { if (PHONE) await p.evaluate(() => { [...document.querySelectorAll<HTMLElement>('[data-placing] button')].find(b => /Cancel/.test(b.textContent ?? ''))?.click() }); else await p.keyboard.press('Escape'); await sleep(500) }
  const why = () => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-hud="messages"] [data-say]')].map(e => e.innerText).join(' | ').slice(0, 160))   // the HUD message line (game-hud.tsx); was a selector that matched nothing
  const hasWalls = async (i0: number, i1: number, j: number) => { const w = (await read()).walls ?? {}; for (let i = i0; i < i1; i++) if (!w[`h,${i},${j}`]) return false; return true }
  const wallDrafts = async () => Object.entries((await read()).walls ?? {}).filter(([, v]: any) => v.draft).map(([k]) => k)
  const look = (x: number, z: number) => p.evaluate((x: number, z: number) => (window as any).__build.to(x, z, 0), x, z).then(() => sleep(500))
  await load(); await sleep(1500)
  ok(await fly(), `   ${N}: plan mode`)
  if (!LEG8) {
  // 1 floor, then a wall across it
  await look(X0 + 1, RZ)
  await pickCard('goldwood_slab_wide'); ok(await setAt(X0 + 1, RZ), `1. a wide floor slab planned at (${X0 + 1}, ${RZ})`); await stop()
  await pickCardLib(p, 'walls:goldwood'); await sleep(500)
  for (let t = 0; t < 3 && (await wallDrafts()).length < 4; t++) await line(X0 - 1, RZ, X0 + 3, RZ)
  const d1 = await wallDrafts(); ok(d1.length === 4, `1. a wall drawn ACROSS the planned floor is accepted (${d1.join(' ')}) ${d1.length < 4 ? await why() : ''}`)
  await settled(); await shot('m460-1-floor-then-wall')
  // 2 a wall, then a floor across it
  await look(X0 + 7, RZ)
  for (let t = 0; t < 3 && !(await hasWalls(X0 + 5, X0 + 9, RZ)); t++) await line(X0 + 5, RZ, X0 + 9, RZ)
  ok(await hasWalls(X0 + 5, X0 + 9, RZ), `2. a second wall drawn (${(await wallDrafts()).length} draft pieces)`)
  await pickCard('stone_slab_wide'); ok(await setAt(X0 + 7, RZ), `2. a floor slab planned ACROSS the drawn wall is accepted ${(await planned()).length < 2 ? await why() : ''}`); await stop()
  await settled(); await shot('m460-2-wall-then-floor')
  // 3 open floor (the Floor tool) dragged across a drawn wall
  await look(X0 + 1, RZ + 4)
  await pickCardLib(p, 'walls:goldwood'); await sleep(500)
  for (let t = 0; t < 3 && !(await hasWalls(X0 - 1, X0 + 3, RZ + 4)); t++) await line(X0 - 1, RZ + 4, X0 + 3, RZ + 4)
  const hasFloor = await pickCardLib(p, 'floor'); await sleep(500)
  const decks = async () => Object.keys((await read()).decks ?? {}).length
  const across = async () => { const d = (await read()).decks ?? {}; return [[0, 3], [1, 3], [0, 4], [1, 4]].every(([a, b]) => !!d[`${X0 + a},${RZ + b}`]) }
  for (let t = 0; t < 3 && hasFloor && !(await across()); t++) await line(X0 + 0.5, RZ + 3.5, X0 + 1.5, RZ + 4.5)
  ok(hasFloor && await across() && await hasWalls(X0 - 1, X0 + 3, RZ + 4), `3. open floor dragged ACROSS a drawn wall is accepted (${await decks()} cells, ${(await wallDrafts()).length} wall drafts)`)
  await settled(); await shot('m460-3-open-floor-across-wall')
  // 4 saved, kept over a reload
  const plan4 = await read()
  await load(); const r4 = await read()
  ok(JSON.stringify(r4.walls) === JSON.stringify(plan4.walls) && JSON.stringify(r4.planned) === JSON.stringify(plan4.planned) && JSON.stringify(r4.decks) === JSON.stringify(plan4.decks) && (r4.planned ?? []).length === 2, `4. the plan is saved and the same after a reload (${(r4.planned ?? []).length} slabs, ${Object.keys(r4.walls ?? {}).length} walls, ${Object.keys(r4.decks ?? {}).length} floor cells)`)
  // 5 build it, reload, it renders
  ok(await fly(), `   ${N}: plan mode again`); await look(X0 + 4, RZ + 1)
  await tapEl('[data-act="build-plan"] button'); await sleep(1500)
  const b5 = await read()
  ok((b5.planned ?? []).length === 0 && (b5.pieces ?? []).length === 2 && (await wallDrafts()).length === 0 && Object.keys(b5.walls ?? {}).length === Object.keys(plan4.walls ?? {}).length && Object.values(b5.decks ?? {}).every((d: any) => !d.draft), `5. Build: 2 slabs + every planned wall + the open floor stand (${(b5.pieces ?? []).length} pieces, ${Object.keys(b5.walls ?? {}).length} walls)`)
  await tapEl('[data-act="land"]'); await sleep(1500); await load(); await sleep(2000)
  const r5 = await read(); ok(JSON.stringify(r5.pieces) === JSON.stringify(b5.pieces) && JSON.stringify(r5.walls) === JSON.stringify(b5.walls), '5. after a reload the built plot is the same')
  await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z, Math.PI), X0 + 4, RZ - 5); await sleep(2500)
  ok(await fly(), `   ${N}: plan mode for the shot`); await look(X0 + 4, RZ + 1); await settled(); await shot('m460-5-built')
  }
  // ── s2 (Alex 12-05 21:1x): the SAME kind may overlap up to ~40% (the grid is a quarter metre: 25% yes, 50% no), and a slab
  // set inside a room the walls close snaps flush onto the room's metre cells. Aimed CLOSED-LOOP on __build.point() so the
  // ghost really sits on the target before the click (open-loop screenOf drags land off target at 1280x800).
  const SN = 0.25, sn = (v: number) => Math.round(v / SN) * SN
  const aimTo = async (x: number, z: number) => {
    await settled(); const v = await view(); let ax = x, az = z, q = screenOf(v, ax, az)
    for (let t = 0; t < 8; t++) {
      q = screenOf(v, ax, az); await unblock(q.x, q.y); await p.mouse.move(q.x, q.y); await sleep(350)
      const pt = await p.evaluate(() => (window as any).__build.point()); await reblock(); if (!pt) return { q, ok: false }
      if (Math.abs(sn(pt.x) - x) < 1e-6 && Math.abs(sn(pt.z) - z) < 1e-6) return { q, ok: true }
      ax += (x - pt.x) * 0.9; az += (z - pt.z) * 0.9
    }
    return { q, ok: false }
  }
  const tryPlan = async (x: number, z: number) => { const n = (await planned()).length, a = await aimTo(x, z); if (!a.ok) return 'off target'; await unblock(a.q.x, a.q.y); await p.mouse.click(a.q.x, a.q.y); await sleep(900); await reblock(); return (await planned()).length === n + 1 ? 'planned' : `refused: ${await why()}` }
  const lastPlanned = async () => (await planned()).at(-1)
  if (!LEG8) {
  const FZ = RZ - 4   // 6 floor on floor: a wide slab over X0..X0+2 x FZ-1..FZ+1
  await look(X0 + 1, FZ)
  await pickCard('goldwood_slab_wide'); const f0 = await tryPlan(X0 + 1, FZ)
  ok(f0 === 'planned', `6. a wide floor slab planned at (${X0 + 1}, ${FZ}) (${f0})`)
  await stop(); await pickCard('goldwood_slab')
  const f1 = await tryPlan(X0 + 2.25, FZ - 0.5); ok(f1 === 'planned', `6. a 1 m floor slab sharing 25% of itself with it is ACCEPTED (${f1})`)
  const f2 = await tryPlan(X0 + 2, FZ + 0.5); ok(f2.startsWith('refused'), `6. a 1 m floor slab sharing 50% is BLOCKED (${f2})`)
  ok(f2.includes('A planned piece is there.'), `6. the floor refusal SAYS why on the message line (${f2})`)
  await stop(); await settled(); await shot('m460-6-floor-overlap')
  const WZ = RZ - 7   // 7 wall on wall: a wide panel over X0..X0+2 along z = WZ
  await look(X0 + 1, WZ)
  await pickCard('goldwood_panel_wide'); const w0 = await tryPlan(X0 + 1, WZ)
  ok(w0 === 'planned', `7. a wide wall panel planned along z ${WZ} (${w0})`)
  await stop(); await pickCard('goldwood_panel')
  const w1 = await tryPlan(X0 + 2.25, WZ); ok(w1 === 'planned', `7. a 1 m wall panel sharing 25% of itself with it is ACCEPTED (${w1})`)
  const w2 = await tryPlan(X0, WZ); ok(w2.startsWith('refused'), `7. a 1 m wall panel sharing 50% is BLOCKED (${w2})`)
  ok(w2.includes('A planned piece is there.'), `7. the wall-panel refusal SAYS why on the message line, as the floor's does (${w2})`)
  await stop(); await settled(); await shot('m460-7-wall-overlap')
  }
  // 8 a closed 3 x 3 room, then a wide slab aimed OFF its metre lines inside it: it lands flush on the room's cells
  const RX = X0 + 5, RZ0 = RZ - 9
  await look(RX + 1.5, RZ0 + 1.5); await pickCardLib(p, 'walls:goldwood'); await sleep(500)
  const roomKeys = [0, 1, 2].flatMap(n => [`h,${RX + n},${RZ0}`, `h,${RX + n},${RZ0 + 3}`, `v,${RX},${RZ0 + n}`, `v,${RX + 3},${RZ0 + n}`])
  const closed = async () => { const w = (await read()).walls ?? {}; return roomKeys.every(k => !!w[k]) }
  const sides: [number, number, number, number][] = [[RX, RZ0, RX + 3, RZ0], [RX + 3, RZ0, RX + 3, RZ0 + 3], [RX + 3, RZ0 + 3, RX, RZ0 + 3], [RX, RZ0 + 3, RX, RZ0]]
  for (let t = 0; t < 3 && !(await closed()); t++) for (const [a, b, c, d] of sides) await line(a, b, c, d)
  ok(await closed(), `8. a 3 x 3 room drawn closed at (${RX}, ${RZ0})`)
  await pickCard('goldwood_slab_wide'); await sleep(400)
  const s8 = await tryPlan(RX + 1.75, RZ0 + 2.75)   // the grid alone would set it at (RX+1.75, RZ0+2.75): across the cell lines, through the far wall
  const sp = await lastPlanned()
  const flush = !!sp && sp.item === 'goldwood_slab_wide' && Number.isInteger(sp.x - 1) && Number.isInteger(sp.z - 1) && sp.x - 1 >= RX && sp.x + 1 <= RX + 3 && sp.z - 1 >= RZ0 && sp.z + 1 <= RZ0 + 3
  ok(s8 === 'planned' && flush && sp.x === RX + 2 && sp.z === RZ0 + 2, `8. aimed off the metre lines, the slab SNAPS flush into the room: at (${sp?.x}, ${sp?.z}), room cells ${RX}..${RX + 3} x ${RZ0}..${RZ0 + 3} (${s8})`)
  await stop(); await settled(); await shot('m460-8-room-snap')
  // and saved over a reload
  const p8 = await read(); await load(); const r8 = await read()
  ok(JSON.stringify(r8.planned) === JSON.stringify(p8.planned) && (r8.planned ?? []).length === (LEG8 ? 1 : 5), `8. the s2 plan (${LEG8 ? 1 : 5} planned pieces) is the same after a reload (${(r8.planned ?? []).length})`)
  ok(errs.length === 0, `5. 0 page errors${errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''}`)
  await p.close()
}
try { await run() } catch (e) { ok(false, String(e).slice(0, 300)) }
await br.close(); console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
