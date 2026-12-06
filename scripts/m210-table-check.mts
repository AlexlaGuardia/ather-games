// BETA M210 s1 on prod: the planning table = the overhead builder, HER garden only. DESKTOP 1280x760 only (the phone leg retired with M305, 11-30), fresh profile,
// a fresh keeper with the starting garden (POSTs answered in-page: nothing is written to the server).
//  1 E at the table lifts straight into the builder (no table panel)  2 no hotbar, no 'Back to keeper' bar in the middle; a big
//  'Back to the garden' + key guides; the floor 1/2/3 toggle is there  3 the lens is boxed to her plot (a pan 200 m off stops at its
//  edge)  4 E (desktop) / Catalog (phone) opens the catalog, the table's rooms in it  5 a piece off her ground is refused  6 two
//  catalog pieces planned on floor 1 and an upper floor on floor 2: drafts only, nothing paid  7 Back to the garden lands; reload
//  keeps the plan; the table again shows the M138 card (Edit / Cancel plan / Build)  8 0 page errors
// s2 (12-02): E = ONE panel with Homes / Rooms / Exterior tabs (each shows its own cards), the panel's storey toggle moves the floor the
//  walls draw on (a run on floor 1, the same run on floor 2 lands in upper[0]), and a piece from Exterior lands in the plan + its bill
//   npx tsx scripts/m210-table-check.mts [--url ...] [--out dir] [--only phone|desktop]
import puppeteer from 'puppeteer-core'
import { showTab } from './lib/plan-menu.mts'   // M210 s2: the Catalog's tabs
import { mkdirSync } from 'fs'
import * as THREE from 'three'
import { TABLE, KEEP_CLEAR } from '../src/app/shimmer/open/ather/rooms'
import { STARTING_SQUARES, squareAt, sqId, GROUND_Y } from '../src/app/shimmer/open/ather/plot'
import { plotBounds } from '../src/app/shimmer/open/ather/plan-bounds'
import { levelBase } from '../src/app/shimmer/open/ather/plot-floors'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m210-s2-2026-12-02')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
let W = 390, H = 844; const PITCH = 0.98   // = build-mode.tsx BUILD_CAM.PITCH

const held = new Set(STARTING_SQUARES), BOX = plotBounds(held)!
const isHeld = (x: number, z: number) => { const s = squareAt(x, z); return !!s && held.has(sqId(s.i, s.j)) }
let spot: { x: number; z: number } | null = null
for (const R of [10, 8, 6]) {
  for (let z = -150; z <= 150 && !spot; z++) for (let x = -150; x <= 150 && !spot; x++) {
    let good = KEEP_CLEAR.every(c => Math.hypot(c.x - x, c.z - z) > c.r + R)
    for (let a = 0; a < 16 && good; a++) for (const d of [0, R / 2, R]) { if (!isHeld(x + Math.cos(a * Math.PI / 8) * d, z + Math.sin(a * Math.PI / 8) * d)) good = false }
    if (good) spot = { x, z }
  }
  if (spot) break
}
if (!spot) { console.log('no clear held spot'); process.exit(1) }
// a point just OFF her ground but inside the lens's margin (the edge square's far side + 3 m)
const off = (() => { for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = dx > 0 ? BOX.x1 - 3 : dx < 0 ? BOX.x0 + 3 : spot.x, z = dz > 0 ? BOX.z1 - 3 : dz < 0 ? BOX.z0 + 3 : spot.z; if (!isHeld(x, z)) return { x, z } } return null })()
console.log(`plot box x ${BOX.x0}..${BOX.x1} z ${BOX.z0}..${BOX.z1} · spot ${spot.x},${spot.z} · off ${off?.x},${off?.z}`)
function screenOf(v: { x: number; z: number; h: number; yaw: number }, wx: number, wz: number, wy = 0) {
  const back = v.h / Math.tan(PITCH)
  const cam = new THREE.PerspectiveCamera(75, W / H, 0.05, 900)
  cam.position.set(v.x + Math.sin(v.yaw) * back, GROUND_Y + v.h, v.z + Math.cos(v.yaw) * back); cam.rotation.set(-PITCH, v.yaw, 0, 'YXZ'); cam.updateMatrixWorld()
  const p = new THREE.Vector3(wx, GROUND_Y + wy, wz).project(cam)
  return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H }
}

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
async function run(PHONE: boolean) {
  W = PHONE ? 390 : 1280; H = PHONE ? 844 : 760; const N = PHONE ? 'phone' : 'desktop'
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport(PHONE ? { width: W, height: H } : { width: W, height: H })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => {
    const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
    if (sessionStorage.getItem('m210')) return; sessionStorage.setItem('m210', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    const slots: unknown[] = Array(32).fill(null); slots[0] = { id: 'repeater', n: 1 }; slots[8] = { id: 'goldwood_plank', n: 6 }
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: [] }))
  })
  const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('open.works.v1') ?? '{}'))
  const planned = async () => ((await read()).planned ?? []) as any[]
  const stood = async () => ((await read()).pieces ?? []) as any[]
  const inv = () => p.evaluate(() => localStorage.getItem('open.inv.v1'))
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
  const tapEl = async (sel: string) => { const b = await p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (!b) return false; if (PHONE) await p.touchscreen.tap(b.x, b.y); else await p.mouse.click(b.x, b.y); return true }
  const poll = async (fn: () => Promise<boolean>, ms = 10000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(250) } return false }
  const view = () => p.evaluate(() => (window as any).__build.view())
  const building = () => p.evaluate(() => (window as any).__build?.on() === true)
  const settled = () => poll(async () => { const a = await view(); await sleep(500); const b = await view(); return Math.hypot(a.x - b.x, a.z - b.z) < 0.02 && Math.abs(a.yaw) < 0.01 && Math.abs(a.h - b.h) < 0.05 }, 60000)
  const unblock = (x: number, y: number) => p.evaluate((px: number, py: number) => { for (const e of document.elementsFromPoint(px, py)) { if (e.tagName === 'CANVAS') break; (e as HTMLElement).style.pointerEvents = 'none'; (e as HTMLElement).dataset.pe = '1' } }, x, y)
  const reblock = () => p.evaluate(() => document.querySelectorAll<HTMLElement>('[data-pe]').forEach(e => { e.style.pointerEvents = ''; delete e.dataset.pe }))
  const at = async (x: number, z: number) => { await settled(); const v = await view(), q = screenOf(v, x, z); await unblock(q.x, q.y); if (PHONE) await p.touchscreen.tap(q.x, q.y); else { await p.mouse.move(q.x, q.y); await sleep(500); await p.mouse.click(q.x, q.y) } await sleep(700); await reblock() }
  const openCat = async () => { if (await p.$('[data-catalog]')) return true; if (PHONE) await tapEl('[data-act="wall-catalog"]'); else await p.keyboard.press('e'); return poll(async () => !!(await p.$('[data-catalog]')), 3000) }
  const pickCard = async (id: string) => { await openCat(); await showTab(p, `[data-cat="piece:${id}"]`); const r = await tapEl(`[data-cat="piece:${id}"]`); await sleep(900); return r }
  const setAt = async (x: number, z: number) => { const n = (await planned()).length; for (let t = 0; t < 3 && (await planned()).length === n; t++) { await at(x, z); if (PHONE) { await tapEl('[data-act="place"]'); await sleep(800) } } return (await planned()).length === n + 1 }
  const stop = async () => { if (PHONE) await p.evaluate(() => { [...document.querySelectorAll<HTMLElement>('[data-placing] button')].find(b => /Cancel/.test(b.textContent ?? ''))?.click() }); else await p.keyboard.press('Escape'); await sleep(500) }
  const load = async () => {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3500)
    await dismissStartCard(p); await sleep(600); await p.evaluate(() => document.exitPointerLock?.())
  }
  const toTable = async () => {
    for (let t = 0; t < 3; t++) {
      await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z, Math.PI / 4), TABLE.x + 1.6, TABLE.z + 1.6); await sleep(1800)
      await p.keyboard.press('e')
      if (await poll(building, 5000)) return true
    }
    return false
  }
  await load(); await sleep(1000)
  // 1
  ok(await toTable(), `1. ${N}: E at the planning table lifts into the overhead builder`)
  ok(!(await p.$('[data-panel="planning-table"]')), `1. ${N}: no table panel in between`)
  await sleep(2500); await shot(`${N}-1-builder`)
  // 2
  const ui = await p.evaluate(() => {
    const vis = (e: Element | null) => { if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none' }
    const back = document.querySelector<HTMLElement>('[data-plan-back] [data-act="land"]')
    return { hotbar: vis(document.querySelector('[data-hud="hotbar"]')), keeper: [...document.querySelectorAll('button')].some(b => /Back to\s*keeper/i.test(b.textContent ?? '')),
      strip: !!document.querySelector('[data-build-bar] [data-build-strip]'), back: back?.textContent ?? '', backH: back?.getBoundingClientRect().height ?? 0,
      guides: [...document.querySelectorAll<HTMLElement>('[data-plan-guides] [data-guide]')].map(g => g.textContent), floors: document.querySelectorAll('[data-floor-switch] [data-floor]').length }
  })
  ok(!ui.hotbar, `2. ${N}: no hotbar in the builder`)
  ok(!ui.keeper && !ui.strip, `2. ${N}: no 'Back to keeper' bar in the middle (keeper button ${ui.keeper}, rooms strip in the bar ${ui.strip})`)
  ok(ui.back === 'Back to the garden' && ui.backH >= 48, `2. ${N}: a big '${ui.back}' (${Math.round(ui.backH)} px)`)
  ok(ui.guides.length >= 3 && (PHONE ? ui.guides.some(g => /^Catalog/.test(g ?? '')) : ui.guides.includes('E · catalog')), `2. ${N}: key guides: ${ui.guides.join(' / ')}`)
  ok(ui.floors === 3, `2. ${N}: the storey 1 / 2 / 3 toggle is kept (${ui.floors})`)
  // 3
  await p.evaluate((x: number, z: number) => (window as any).__build.to(x, z, 0), spot.x + 200, spot.z); await sleep(400); await settled()
  const far = await view()
  ok(far.x <= BOX.x1 + 12 && far.x > spot.x, `3. ${N}: a pan 200 m east stops at her plot's edge (lens x ${far.x.toFixed(1)}, box ${BOX.x1}; the old reach let it go 140 m)`)
  await shot(`${N}-3-edge`)
  // 4
  await p.evaluate((x: number, z: number) => (window as any).__build.to(x, z, 0), spot.x, spot.z); await sleep(400)
  ok(await openCat(), `4. ${N}: ${PHONE ? 'Catalog' : 'E'} opens the catalog`)
  const rooms = await p.evaluate(() => document.querySelectorAll('[data-catalog] [data-cat-group="rooms"] [data-pick]').length)
  ok(rooms > 0, `4. ${N}: the table's rooms are in the catalog (${rooms})`); await shot(`${N}-4-catalog`)
  // 5
  const inv0 = await inv()
  if (off) {
    await p.evaluate((x: number, z: number) => (window as any).__build.to(x, z, 0), off.x, off.z); await sleep(400)
    await pickCard('goldwood_slab'); const n = (await planned()).length; await at(off.x, off.z); if (PHONE) { await tapEl('[data-act="place"]'); await sleep(800) }
    ok((await planned()).length === n, `5. ${N}: a slab off her ground (${off.x}, ${off.z}) is refused`); await stop()
  } else ok(false, `5. ${N}: no off-plot point inside the margin to try`)
  // 6
  await p.evaluate((x: number, z: number) => (window as any).__build.to(x, z, 0), spot.x, spot.z); await sleep(400)
  await pickCard('goldwood_slab_wide'); ok(await setAt(spot.x - 2, spot.z - 2), `6. ${N}: floor 1: a wide slab planned`)
  ok(await setAt(spot.x + 2, spot.z - 2), `6. ${N}: floor 1: a second wide slab planned`); await stop()
  await pickCard('goldwood_panel_wide'); ok(await setAt(spot.x, spot.z + 2), `6. ${N}: floor 1: a wall panel planned`); await stop()
  await tapEl('[data-floor-switch] [data-floor="1"]'); await sleep(600)
  await pickCard('upper_floor')
  const lv2 = await p.evaluate(() => document.querySelector('[data-floor-switch] [data-floor="1"]')?.getAttribute('aria-pressed') === 'true')
  ok(lv2 && await setAt(spot.x, spot.z), `6. ${N}: floor 2: an upper floor planned, floor 2 still selected (${lv2})`); await stop()
  await sleep(1200); await shot(`${N}-6-planned`)
  ok((await planned()).length === 4 && (await stood()).length === 0 && await inv() === inv0, `6. ${N}: four drafts, nothing standing, the bag untouched (no second economy)`)
  ok(!!(await p.$('[data-plan-bom]')) && !!(await p.$('[data-act="edit-plan"]')) && !!(await p.$('[data-act="cancel-plan"]')) && !!(await p.$('[data-act="build-plan"]')), `6. ${N}: the M138 card: Edit / Cancel plan / Build`)
  // 7
  await tapEl('[data-plan-back] [data-act="land"]'); ok(await poll(async () => !(await building()), 5000), `7. ${N}: Back to the garden lands`)
  ok(await poll(async () => (await p.evaluate(() => { const e = document.querySelector('[data-hud="hotbar"]'); return !!e && getComputedStyle(e).display !== 'none' })), 3000), `7. ${N}: the hotbar is back`)
  await sleep(1500); await shot(`${N}-7-landed`)
  await load(); ok((await planned()).length === 4 && (await stood()).length === 0, `7. ${N}: after a reload the plan is still there (4 drafts)`)
  ok(await toTable(), `7. ${N}: the table again`); await sleep(1500)
  ok(!!(await p.$('[data-act="edit-plan"]')) && !!(await p.$('[data-act="cancel-plan"]')) && !!(await p.$('[data-act="build-plan"]')), `7. ${N}: the plan's card is back (Edit / Cancel plan / Build)`)
  await shot(`${N}-7-reload-card`)

  // ── s2: ONE panel, three tabs, a storey toggle in it ──
  const vis = () => p.evaluate(() => {
    const on = (e: Element) => (e as HTMLElement).offsetParent !== null
    return { cats: [...document.querySelectorAll('[data-catalog] [data-cat]')].filter(on).map(e => e.getAttribute('data-cat')), rooms: [...document.querySelectorAll('[data-catalog] [data-pick]')].filter(on).length,
      tab: document.querySelector('[data-catalog]')?.getAttribute('data-tab'), panels: document.querySelectorAll('[data-catalog]').length,
      tabs: [...document.querySelectorAll('[data-catalog] [data-cat-tab]')].map(e => `${e.getAttribute('data-cat-tab')}=${e.textContent}`) }
  })
  ok(await openCat(), `s2. ${N}: E opens the catalog panel`)
  let v0 = await vis()
  ok(v0.panels === 1 && v0.tabs.join() === 'homes=Homes,rooms=Rooms,exterior=Exterior', `s2. ${N}: one panel (${v0.panels}), tabs ${v0.tabs.join(' / ')}`)
  const seen: Record<string, Awaited<ReturnType<typeof vis>>> = {}
  for (const t of ['homes', 'rooms', 'exterior']) { await tapEl(`[data-cat-tab="${t}"]`); await sleep(700); seen[t] = await vis(); await shot(`${N}-s2-tab-${t}`) }
  const H_ = seen.homes, R_ = seen.rooms, X_ = seen.exterior
  ok(H_.tab === 'homes' && H_.cats.includes('walls:goldwood') && H_.cats.includes('piece:goldwood_slab') && H_.cats.includes('door') && !H_.cats.includes('piece:fence') && !H_.cats.includes('railing') && H_.rooms === 0, `s2. ${N}: Homes shows walls, slabs, doors; no fence, railing or rooms (${H_.cats.length} cards)`)
  ok(R_.tab === 'rooms' && R_.rooms > 0 && R_.cats.length === 0, `s2. ${N}: Rooms shows the rooms only (${R_.rooms} rooms, ${R_.cats.length} other cards)`)
  ok(X_.tab === 'exterior' && X_.cats.includes('piece:fence') && X_.cats.includes('railing') && X_.cats.includes('floor') && !X_.cats.includes('walls:goldwood') && !X_.cats.includes('piece:goldwood_slab') && X_.rooms === 0, `s2. ${N}: Exterior shows fences, railing, open floor; no walls or slabs (${X_.cats.length} cards)`)
  // the storey toggle: a wall run on floor 1, then the panel's floor 2 and the same run lands upstairs
  const wallsOf = async () => { const w = await read(); return { g: Object.keys(w.walls ?? {}).length, up: Object.keys(w.upper?.[0]?.walls ?? {}).length } }
  const drag = async (x0: number, z0: number, x1: number, z1: number, wy = 0) => {   // wy: the drawing plane (an upper floor's is levelBase up)
    await settled(); const v = await view(), a = screenOf(v, x0, z0, wy), b = screenOf(v, x1, z1, wy)
    await unblock(a.x, a.y); await unblock(b.x, b.y); await p.mouse.move(a.x, a.y); await sleep(300); await p.mouse.down(); await sleep(200)
    for (let k = 1; k <= 12; k++) { await p.mouse.move(a.x + (b.x - a.x) * k / 12, a.y + (b.y - a.y) * k / 12); await sleep(80) }
    await sleep(400); await p.mouse.up(); await sleep(1200); await reblock()
  }
  const wz = spot.z + 5
  await tapEl('[data-cat-tab="homes"]'); await sleep(500); await tapEl('[data-cat-floor] [data-floor="0"]'); await sleep(500)
  await tapEl('[data-cat="walls:goldwood"]'); await sleep(900)
  const w0 = await wallsOf(); await drag(spot.x - 2, wz, spot.x + 2, wz); const w1 = await wallsOf()
  ok(w1.g > w0.g && w1.up === w0.up, `s2. ${N}: Homes > Walls on floor 1: a run drawn (ground walls ${w0.g} -> ${w1.g}, upstairs ${w1.up})`)
  ok(await openCat(), `s2. ${N}: the panel again`)
  await tapEl('[data-cat-floor] [data-floor="1"]'); await sleep(700)
  const lvSet = await p.evaluate(() => ({ panel: document.querySelector('[data-cat-floor] [data-floor="1"]')?.getAttribute('aria-pressed'), side: document.querySelector('[data-floor-switch] [data-floor="1"]')?.getAttribute('aria-pressed') }))
  ok(lvSet.panel === 'true' && lvSet.side === 'true', `s2. ${N}: the panel's storey toggle picks floor 2 (panel ${lvSet.panel}, side switch ${lvSet.side})`)
  await shot(`${N}-s2-floor2`)
  await tapEl('[data-cat="walls:goldwood"]'); await sleep(900)
  await drag(spot.x - 2, wz, spot.x + 2, wz, levelBase(1)); const w2 = await wallsOf()
  ok(w2.up > 0 && w2.g === w1.g, `s2. ${N}: the same run on floor 2 lands upstairs (upstairs walls ${w2.up}, ground still ${w2.g})`)
  await tapEl('[data-act="tool-on"]'); await sleep(600); await shot(`${N}-s2-wall-floor2`)   // put the Walls tool down (Esc would land)
  ok(await p.evaluate(() => !!document.querySelector('[data-plan-bom] [data-bom-line="goldwood_plank"]')), `s2. ${N}: the walls are on the plan's bill (goldwood planks line)`)
  // a piece from Exterior lands in the plan and its bill
  const fenceAt = [[spot.x - 5, spot.z - 2], [spot.x + 5, spot.z - 2], [spot.x - 5, spot.z + 1]] as const
  await pickCard('fence'); let fenced = false
  for (const [fx, fz] of fenceAt) { if (await setAt(fx, fz)) { fenced = true; break } }
  await stop()
  const pl = await planned()
  ok(fenced && pl.some(x => x.item === 'fence'), `s2. ${N}: Exterior > Fence planned (${pl.map(x => x.item).join(', ')})`)
  ok(await p.evaluate(() => /Fence/.test(document.querySelector('[data-plan-bom] [data-bom-set]')?.textContent ?? '')), `s2. ${N}: the fence is on the plan's card (${await p.evaluate(() => document.querySelector('[data-plan-bom] [data-bom-set]')?.textContent ?? '')})`)
  ok((await stood()).length === 0 && await inv() === inv0, `s2. ${N}: still drafts only, the bag untouched`)
  await sleep(800); await shot(`${N}-s2-bom`)
  ok(errs.length === 0, `8. ${N}: 0 page errors${errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''}`)
  await p.close()
}
try { await run(false) /* M305 desktop only: the phone leg (and its key-guides assert) is retired */ } catch (e) { ok(false, String(e).slice(0, 300)) }
await br.close(); console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
