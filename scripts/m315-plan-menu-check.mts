// ── BETA M315, PLAYED: the planning menu, one Erase for everything (assets-M315, 2026-11-30) ─────────────────────────────────
// Alex 11-30: "the catalog button makes sense but the button for erase only works for walls not rooms.. and then there's buttons for
// doors and other pieces that should be part of the catalog". SETUP (stated): a non-owner browser at 1280x800 (a dummy keeper, its
// own context), the works seeded with a built 4 m goldwood wall run on the start ground and no rooms, a bag of goldwood logs.
// Through the planning table (real E + clicks; placing and erasing take real mouse clicks):
// A. the bar is Catalog · Erase · House: no Walls / floor / column / stairs / door / window / paint buttons; the Catalog holds
//    Door, Window, Open floor, Column and Stairs cards (nothing the old buttons reached is lost)
// B. a Rinnshop placed from the Catalog, then Erase aimed at it: the hint names it (data-erase-target=room), a click takes it down,
//    every log is back in the bag, and a reload keeps it so
// C. a Door picked from the Catalog cut into the wall, then Erase aimed at it (target door) fills it back in
// D. an Erase DRAG along the wall still takes the run down (into the catalog's store)
//   npx tsx scripts/m315-plan-menu-check.mts [--url https://ather.games] [--out dir]
import puppeteer from 'puppeteer-core'
import { showTab } from './lib/plan-menu.mts'   // M210 s2: the Catalog's tabs
import { mkdirSync } from 'fs'
import { TABLE, canPlace, ROOMS, type Works } from '../src/app/shimmer/open/ather/rooms'
import { STARTING_SQUARES } from '../src/app/shimmer/open/ather/plot'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m315')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const owned = new Set<string>(STARTING_SQUARES), empty = { v: 1, rooms: [], chests: [], pieces: [] } as unknown as Works
// a room spot S on held ground, and a wall run 8 m in front of it (x S.x-2 .. S.x+2 at z S.z+8), its corners on held ground too
let S: { x: number; z: number } | null = null
for (let x = -150; x <= -70 && !S; x += 2) for (let z = 70; z <= 160 && !S; z += 2)
  if (canPlace(empty, owned, 'rinnshop', x, z, 0).ok && canPlace(empty, owned, 'rinnshop', x, z + 8, 0).ok) S = { x, z }
if (!S) { console.log('✗ setup: no clear spot on the start ground'); process.exit(1) }
const WZ = S.z + 8, WX = S.x - 2, LOGS = 240, COST = ROOMS.rinnshop.cost[0].n
const walls: Record<string, { mat: string; paid: number }> = {}; for (let i = 0; i < 4; i++) walls[`h,${WX + i},${WZ}`] = { mat: 'goldwood', paid: 1.5 }
const seeded = { ...empty, walls } as unknown as Works
console.log(`setup: room spot (${S.x}, ${S.z}); wall run h,${WX}..${WX + 3},${WZ}`)

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.evaluateOnNewDocument((w: string) => {
  if (sessionStorage.getItem('m315')) return; sessionStorage.setItem('m315', '1')
  localStorage.setItem('ather:shimmer:birthRune', 'star')
  const slots: unknown[] = Array(32).fill(null); for (let i = 8; i < 14; i++) slots[i] = { id: 'goldwood_log', n: 40 }
  localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
  localStorage.setItem('open.works.v1', w)
}, JSON.stringify(seeded))
const read = (k: string) => p.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), k)
const works = async () => ((await read('open.works.v1')) ?? {}) as { rooms?: { id: string; x: number; z: number }[]; walls?: Record<string, { kind?: string }> }
const logs = async () => (((await read('open.inv.v1'))?.slots ?? []) as ({ id: string; n: number } | null)[]).reduce((t, s) => t + (s?.id === 'goldwood_log' ? s.n : 0), 0)
const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
const tp = async (x: number, z: number, yaw: number) => { await p.evaluate((a, b, c) => (window as any).__ather.tp(a, b, c), x, z, yaw); await sleep(1500) }
const click = async (sel: string) => { const b = await p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (b) await p.mouse.click(b.x, b.y); await sleep(350); return !!b }
const openTable = async () => { await tp(TABLE.x + 1.6, TABLE.z + 1.6, Math.PI / 4); await p.keyboard.press('e'); await sleep(1500); return p.evaluate(() => !!document.querySelector('[data-act="wall-catalog"]')) }
const catOpen = () => p.evaluate(() => !!document.querySelector('[data-catalog]'))
const openCat = async () => { if (!(await catOpen())) await click('[data-act="wall-catalog"]'); await sleep(600); return catOpen() }
const closeCat = async () => { if (await catOpen()) await click('[data-act="wall-catalog"]'); await sleep(400) }
const tool = () => p.evaluate(() => (window as any).__build?.tool?.())
const target = () => p.evaluate(() => document.querySelector('[data-build-hint]')?.getAttribute('data-erase-target') ?? null)
const hint = () => p.evaluate(() => document.querySelector('[data-build-hint]')?.textContent ?? '')
const eraseOn = async () => { if ((await tool()) !== 'erase') await click('[data-wall-tools] [data-tool="erase"]'); await sleep(400); return (await tool()) === 'erase' }
const view = async (x: number, z: number) => { await p.evaluate((a, b) => (window as any).__build.to(a, b), x, z); await sleep(2500) }
// aim the pointer at a ground point: a local linear fit of screen -> ground (three probes), jump, repeat (fast on a slow box)
const aim = async (t: { x: number; z: number }) => {
  const vw = await p.evaluate(() => [innerWidth, innerHeight]) as number[]
  const at = async (gx: number, gy: number) => { await p.mouse.move(gx, gy); await sleep(150); return p.evaluate(() => (window as any).__build.point()) as Promise<{ x: number; z: number } | null> }
  let cx = vw[0] / 2, cy = vw[1] / 2 + 60, best = { x: cx, y: cy, d: Infinity }
  for (let it = 0; it < 6; it++) {
    const q0 = await at(cx, cy), qx = await at(cx + 30, cy), qy = await at(cx, cy + 30)
    if (!q0 || !qx || !qy) { cy -= 40; continue }
    const d0 = Math.hypot(q0.x - t.x, q0.z - t.z); if (d0 < best.d) best = { x: cx, y: cy, d: d0 }
    if (d0 < 0.15) break
    const a = (qx.x - q0.x) / 30, b = (qy.x - q0.x) / 30, c = (qx.z - q0.z) / 30, d = (qy.z - q0.z) / 30, det = a * d - b * c
    if (Math.abs(det) < 1e-9) break
    const ex = t.x - q0.x, ez = t.z - q0.z
    cx = Math.max(20, Math.min(vw[0] - 20, cx + (d * ex - b * ez) / det)); cy = Math.max(200, Math.min(vw[1] - 120, cy + (-c * ex + a * ez) / det))
  }
  const q = await at(cx, cy); if (q) { const dd = Math.hypot(q.x - t.x, q.z - t.z); if (dd < best.d) best = { x: cx, y: cy, d: dd } }
  await p.mouse.move(best.x - 3, best.y); await sleep(200); await p.mouse.move(best.x, best.y); await sleep(600)
  return best
}

await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&home=1`, { waitUntil: 'load', timeout: 180000 })
await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2500)
await dismissStartCard(p)
ok((await works()).rooms?.length === 0 && Object.keys((await works()).walls ?? {}).length === 4 && (await logs()) === LOGS, 'setup: no rooms, the 4 m wall run, 240 logs')

// A. the menu
const up = await openTable()
await view(S.x, S.z + 4); await shot('m315-a0-bar')
const bar = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-wall-tools] button')].map(b => (b.getAttribute('data-tool') ?? b.getAttribute('data-act') ?? '') + ':' + b.textContent?.trim()))
console.log(`  bar: ${bar.join(' | ')}`)
const stale = bar.filter(b => /^(walls|floor|column|stairs|door|window|paint):/.test(b))
ok(up && bar.some(b => b.startsWith('wall-catalog:')) && bar.some(b => b.startsWith('erase:')), 'A. the bar has Catalog and Erase')
ok(stale.length === 0, `A. no stale tool buttons on the bar${stale.length ? ' (found ' + stale.join(', ') + ')' : ''}`)
await openCat(); await shot('m315-a1-catalog')
const cards = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-catalog] [data-cat]')].map(c => c.getAttribute('data-cat')))
const want = ['door', 'window', 'floor', 'column', 'stairs', 'railing']
ok(want.every(k => cards.includes(k)), `A. the Catalog holds ${want.join(', ')} (missing: ${want.filter(k => !cards.includes(k)).join(', ') || 'none'})`)
ok(cards.some(c => c?.startsWith('walls:')) && cards.some(c => c?.startsWith('paint:')), 'A. walls and floor patterns stay in the Catalog')

// B. a room placed from the Catalog, then erased
const built = (await showTab(p, '[data-pick="rinnshop"]')) && (await click('[data-catalog] [data-pick="rinnshop"]')) && (await click('[data-build-card="rinnshop"] [data-act="build"] button')); await sleep(1200)
await view(S.x, S.z)
let a = await aim(S); await p.mouse.click(a.x, a.y); await sleep(1500)
const r1 = (await works()).rooms ?? []
ok(!!built && r1.length === 1 && (await logs()) === LOGS - COST, `B. a Rinnshop placed from the Catalog (rooms ${r1.length}, logs ${await logs()}, aim off ${a.d.toFixed(2)} m)`)
const onB = await eraseOn()
a = await aim({ x: S.x + 1, z: S.z - 1 }); await sleep(600)
const tB = await target(), hB = await hint(); await shot('m315-b0-erase-room-aim')
ok(onB && tB === 'room', `B. Erase aimed at the room lights it (target ${tB}; hint "${hB}")`)
await p.mouse.click(a.x, a.y); await sleep(1500); await shot('m315-b1-room-erased')
ok(((await works()).rooms ?? []).length === 0 && (await logs()) === LOGS, `B. a click takes the room down: rooms ${((await works()).rooms ?? []).length}, logs ${await logs()} (all ${COST} back)`)
await p.keyboard.press('Escape'); await sleep(1500)
await p.reload({ waitUntil: 'load', timeout: 180000 }); await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2500); await dismissStartCard(p)
ok(((await works()).rooms ?? []).length === 0 && (await logs()) === LOGS, `B. after a reload: still no room, logs ${await logs()}`)

// C. a door from the Catalog, then erased
await openTable(); await view(WX + 2, WZ)
await openCat(); const dpick = await click('[data-catalog] [data-cat="door"]'); await sleep(500)
ok(dpick && (await tool()) === 'door' && !(await catOpen()), `C. the Door card picks the door tool (tool ${await tool()}); the bar shows it on`)
await shot('m315-c0-door-tool')
a = await aim({ x: WX + 1.5, z: WZ }); await p.mouse.click(a.x, a.y); await sleep(1200)
const doors = () => works().then(w => Object.values(w.walls ?? {}).filter(x => x.kind === 'door').length)
ok((await doors()) === 2, `C. a door cut into the wall (door pieces ${await doors()})`)
const onC = await eraseOn(); a = await aim({ x: WX + 1.5, z: WZ }); await sleep(600)
const tC = await target(); await shot('m315-c1-erase-door-aim')
ok(onC && tC === 'door', `C. Erase aimed at the door lights it (target ${tC})`)
await p.mouse.click(a.x, a.y); await sleep(1200)
ok((await doors()) === 0 && Object.keys((await works()).walls ?? {}).length === 4, `C. a click fills the door back in (door pieces ${await doors()}, wall pieces ${Object.keys((await works()).walls ?? {}).length})`)

// D. an Erase drag along the wall takes the run down
const a0 = await aim({ x: WX, z: WZ }), a1 = await aim({ x: WX + 4, z: WZ })
await p.mouse.move(a0.x, a0.y); await p.mouse.down(); await sleep(150)
for (let k = 1; k <= 12; k++) { await p.mouse.move(a0.x + ((a1.x - a0.x) * k) / 12, a0.y + ((a1.y - a0.y) * k) / 12); await sleep(60) }
await sleep(300); await shot('m315-d0-wall-drag'); await p.mouse.up(); await sleep(1200)
const left = Object.keys((await works()).walls ?? {}).length, stored = (await read('open.works.v1'))?.stored ?? {}
ok(left === 0, `D. the Erase drag takes the wall run down (pieces left ${left}; stored ${JSON.stringify(stored)})`)
await shot('m315-d1-wall-gone')
await p.keyboard.press('Escape'); await sleep(600)
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
await br.close()
console.log(fails ? `m315-plan-menu-check: ${fails} FAIL` : 'PASS: Catalog · Erase · House; a room, a door and a wall run all erase; the room\'s logs are back in the bag after a reload')
process.exit(fails ? 1 : 0)
