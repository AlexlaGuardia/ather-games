// BETA M460 s2 LOOK SHOTS (sprites-looks 12-06): the s2 legs of m460-loose-check.mts (same test garden, same aims), framed for Alex:
// each subject centred and zoomed to the lens's closest (BUILD_CAM.HMIN), and each REFUSAL shot with the ghost still on the refused
// spot and the game's own refusal line on screen. Not a pass/fail check: the asserts stay in m460-loose-check.mts.
//   6a floor on floor 25%: planned  6b floor on floor 50%: refused  7a wall panel on wall panel 25%: planned  7b 50%: refused
//   8a the slab ghost aimed off the metre lines in a closed 3x3 room, snapped flush  8b set
// DESKTOP 1280x800, fresh profile, a TEST garden seeded in localStorage (never a live save; POSTs stubbed).
//   npx tsx scripts/m460-s2-look.mts [--url ...] [--out dir]
import puppeteer from 'puppeteer-core'
import { showTab, pickCard as pickCardLib } from './lib/plan-menu.mts'
import { mkdirSync } from 'fs'
import * as THREE from 'three'
import { TABLE, KEEP_CLEAR, benchOf } from '../src/app/shimmer/open/ather/rooms'
import { SCENERY } from '../src/app/shimmer/open/ather/scenery'
import { buildCatalog, BUILD_PIECES } from '../src/app/shimmer/open/ather/build-catalog'
import { STARTING_SQUARES, squareAt, sqId, GROUND_Y } from '../src/app/shimmer/open/ather/plot'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m460-look')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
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
  const shot = async (n: string) => { await hideCard(); try { await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 86 }); console.log(`   shot ${n}`) } catch { /* slow frame */ } }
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
  const why = () => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-hud="messages"] [data-say]')].map(e => e.innerText).join(' | ').slice(0, 160))
  const hasWalls = async (i0: number, i1: number, j: number) => { const w = (await read()).walls ?? {}; for (let i = i0; i < i1; i++) if (!w[`h,${i},${j}`]) return false; return true }
  const wallDrafts = async () => Object.entries((await read()).walls ?? {}).filter(([, v]: any) => v.draft).map(([k]) => k)
  const look = (x: number, z: number) => p.evaluate((x: number, z: number) => (window as any).__build.to(x, z, 0), x, z).then(() => sleep(500))
  await load(); await sleep(1500)
  ok(await fly(), `   ${N}: plan mode`)
  const zoomIn = async () => { const h0 = (await view()).h; await unblock(W / 2, H / 2 + 60); await p.mouse.move(W / 2, H / 2 + 60); for (let k = 0; k < 8; k++) { await p.mouse.wheel({ deltaY: -400 }); await sleep(120) } await reblock(); await sleep(1500); console.log(`   zoom h ${h0.toFixed(1)} -> ${(await view()).h.toFixed(1)}`) }
  const frame = async (x: number, z: number) => { await look(x, z); await zoomIn(); await settled(); await sleep(600) }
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
  const FZ = RZ - 4   // 6 floor on floor: a wide slab over X0..X0+2 x FZ-1..FZ+1
  await frame(X0 + 1.5, FZ)
  await pickCard('goldwood_slab_wide'); const f0 = await tryPlan(X0 + 1, FZ)
  ok(f0 === 'planned', `6. a wide floor slab planned at (${X0 + 1}, ${FZ}) (${f0})`)
  await stop(); await pickCard('goldwood_slab')
  const f1 = await tryPlan(X0 + 2.25, FZ - 0.5); ok(f1 === 'planned', `6. a 1 m floor slab sharing 25% of itself with it is ACCEPTED (${f1})`)
  await stop(); await sleep(600); await shot('6a-floor-25-planned'); await pickCard('goldwood_slab')
  const f2 = await tryPlan(X0 + 2, FZ + 0.5); ok(f2.startsWith('refused'), `6. a 1 m floor slab sharing 50% is BLOCKED (${f2})`)
  await sleep(150); await shot('6b-floor-50-refused')
  await stop()
  const WZ = RZ - 7   // 7 wall on wall: a wide panel over X0..X0+2 along z = WZ
  await frame(X0 + 1.5, WZ)
  await pickCard('goldwood_panel_wide'); const w0 = await tryPlan(X0 + 1, WZ)
  ok(w0 === 'planned', `7. a wide wall panel planned along z ${WZ} (${w0})`)
  await stop(); await pickCard('goldwood_panel')
  const w1 = await tryPlan(X0 + 2.25, WZ); ok(w1 === 'planned', `7. a 1 m wall panel sharing 25% of itself with it is ACCEPTED (${w1})`)
  await stop(); await sleep(600); await shot('7a-wall-25-planned'); await pickCard('goldwood_panel')
  const w2 = await tryPlan(X0, WZ); ok(w2.startsWith('refused'), `7. a 1 m wall panel sharing 50% is BLOCKED (${w2})`)
  await sleep(150); await shot('7b-wall-50-refused')
  await stop()
  // 8 a closed 3 x 3 room, then a wide slab aimed OFF its metre lines inside it: it lands flush on the room's cells
  const RX = X0 + 5, RZ0 = RZ - 9
  await look(RX + 1.5, RZ0 + 1.5); await pickCardLib(p, 'walls:goldwood'); await sleep(500)
  const roomKeys = [0, 1, 2].flatMap(n => [`h,${RX + n},${RZ0}`, `h,${RX + n},${RZ0 + 3}`, `v,${RX},${RZ0 + n}`, `v,${RX + 3},${RZ0 + n}`])
  const closed = async () => { const w = (await read()).walls ?? {}; return roomKeys.every(k => !!w[k]) }
  const sides: [number, number, number, number][] = [[RX, RZ0, RX + 3, RZ0], [RX + 3, RZ0, RX + 3, RZ0 + 3], [RX + 3, RZ0 + 3, RX, RZ0 + 3], [RX, RZ0 + 3, RX, RZ0]]
  for (let t = 0; t < 3 && !(await closed()); t++) for (const [a, b, c, d] of sides) await line(a, b, c, d)
  ok(await closed(), `8. a 3 x 3 room drawn closed at (${RX}, ${RZ0})`)
  await frame(RX + 1.5, RZ0 + 1.5)
  await pickCard('goldwood_slab_wide'); await sleep(400)
  { const a8 = await aimTo(RX + 1.75, RZ0 + 2.75); console.log(`   8a aimed ${a8.ok}`); await sleep(500); await shot('8a-room-ghost-snapped') }
  const s8 = await tryPlan(RX + 1.75, RZ0 + 2.75)   // the grid alone would set it at (RX+1.75, RZ0+2.75): across the cell lines, through the far wall
  const sp = await lastPlanned()
  const flush = !!sp && sp.item === 'goldwood_slab_wide' && Number.isInteger(sp.x - 1) && Number.isInteger(sp.z - 1) && sp.x - 1 >= RX && sp.x + 1 <= RX + 3 && sp.z - 1 >= RZ0 && sp.z + 1 <= RZ0 + 3
  ok(s8 === 'planned' && flush && sp.x === RX + 2 && sp.z === RZ0 + 2, `8. aimed off the metre lines, the slab SNAPS flush into the room: at (${sp?.x}, ${sp?.z}), room cells ${RX}..${RX + 3} x ${RZ0}..${RZ0 + 3} (${s8})`)
  await stop(); await p.mouse.move(40, 300); await sleep(800); await shot('8b-room-slab-set')
  { const { openHouse } = await import('./lib/plan-menu.mts'); await openHouse(p); await tapEl('[data-act="walls-down"]'); await sleep(1200); await frame(RX + 1.5, RZ0 + 1.5); await p.mouse.move(40, 300); await sleep(600); await shot('8c-room-slab-walls-down') }
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''}`)
  await p.close()
}
try { await run() } catch (e) { ok(false, String(e).slice(0, 300)) }
await br.close(); console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
