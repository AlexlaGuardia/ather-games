// ── M377: TWO FARM ROOMS ARE TWO FARMS, ONE STORE (Alex 12-02: "a shared store and individual beds and composter to farm") ──
// A fresh anonymous keeper (never a real save) loads with an OLD-shaped garden: two Farm rooms A (older) + B, each with its
// own store (A: 3 Goldleaf seed, B: 4 Ather Wheat seed), and the pre-M377 farm save (one farm: bed 1 Goldleaf growing,
// composter 20). The check then:
//   1. opens B's panel: its beds are EMPTY and its composter 0 (old: B showed A's planted bed + 20), and the store shows
//      BOTH rooms' seeds (the shared store; old: only B's own)
//   2. in B: plants Ather Wheat on bed 2 from the shared store, puts 12 logs into B's composter
//   3. opens A's panel: bed 1 still Goldleaf, bed 2 still empty, composter still 20 (A untouched by B's work); the store
//      shows the wheat seed one down
//   4. reload: the save holds A's farm (the old one) + B's own farm; nothing lost. 0 page errors.
//   5. (s2) REPLANT, on a SECOND fresh keeper: a farmer Moglin keeps A; B's bed 1 is a ready Goldleaf (D); the shared store
//      holds 1 Goldleaf seed. Harvest it in B's panel: the bed is planted again with Goldleaf D right away, and the store
//      holds 1 + 2 back - 1 = 2 seeds (old: the bed empty, 3 seeds).
//   6. (s3 + M378) TAKE DOWN, on a THIRD fresh keeper: two Farm rooms, A with a growing bed, B empty. The Herb Pad panel and the
//      build catalog name none of the six old room names (Farm / Cooking room / Carpentry room / Rinnshop / Smithy / Stonery).
//      Plan mode, Erase: B (empty beds) comes down at once, no ask. A (a plant growing) asks first: Keep it = A still stands
//      with its plant; Take it down = A gone, its beds gone from the save (the plant is lost), its logs back in the bag.
//   npx tsx scripts/m377-room-copies-check.mts [--url https://ather.games] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { benchOf, ROOMS, TABLE, type Room } from '../src/app/shimmer/open/ather/rooms'
import { seedId } from '../src/app/shimmer/open/ather/farming'
import { aimAt } from './lib/aim.mts'
import { showTab } from './lib/plan-menu.mts'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m377')
mkdirSync(out, { recursive: true })
const SG = seedId('goldleaf'), SW = seedId('ather_wheat')
const A: Room = { id: 'farm-m377a', kind: 'farm', x: -100, z: 100, q: 0, placedAt: 1, doneAt: 2, shell: true, store: [{ id: SG, n: 3 }] }
const B: Room = { id: 'farm-m377b', kind: 'farm', x: -100 + ROOMS.farm.w + 8, z: 100, q: 0, placedAt: 2, doneAt: 3, shell: true, store: [{ id: SW, n: 4 }] }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.evaluateOnNewDocument((a: Room, b: Room, sg: string) => {
  if (sessionStorage.getItem('m377')) return; sessionStorage.setItem('m377', '1')
  localStorage.setItem('ather:shimmer:birthRune', 'star')
  const slots: unknown[] = Array(32).fill(null)
  slots[0] = { id: 'repeater', n: 1 }; slots[1] = { id: 'waymark', n: 12 }; slots[12] = { id: 'goldwood_log', n: 12 }
  localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
  localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [b, a], chests: [], pieces: [] }))   // B first in the save: age decides, not order
  const beds = [{ crop: sg.split(':')[1], grade: 'D', plantedAt: Date.now(), watered: false }, null, null, null, null, null]
  localStorage.setItem('open.farm.v1', JSON.stringify({ v: 1, farm: { beds, charge: 20 }, starter: true }))   // the pre-M377 shape
}, A, B, SG)
const read = (k: string) => p.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), k)
const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
const click = async (sel: string) => { const b = await p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (b) await p.mouse.click(b.x, b.y); await sleep(400); return !!b }
const poll = async (fn: () => Promise<boolean>, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await sleep(500) } return false }
const hideCard = () => p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => /Click to play|Tap to start|Tap to drive/i.test(d.textContent ?? '')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' }).catch(() => {})
const openPanel = async (r: Room) => {
  if (await p.$('[data-panel="farm"]')) { await p.keyboard.press('Escape'); await sleep(800) }
  const b = benchOf(r)
  for (let t = 0; t < 3; t++) {
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), b.x, b.z - 1.2); await sleep(1500)
    await aimAt(p, b.x, b.z, 0.6)
    await p.keyboard.down('e'); await sleep(1200); await p.keyboard.up('e')
    if (await poll(async () => !!(await p.$('[data-panel="farm"]')), 6000)) return true
  }
  return false
}
const panel = () => p.evaluate(() => ({
  beds: [...document.querySelectorAll('[data-panel="farm"] [data-bed]')].map(e => e.getAttribute('data-plant') || ''),
  charge: Number(document.querySelector('[data-panel="farm"] [data-composter]')?.getAttribute('data-compost-charge') ?? -1),
  store: [...document.querySelectorAll('[data-room-store="farm"] [data-room-slot]')].map(e => e.getAttribute('title') ?? ''),
}))
const res: Record<string, unknown> = { url }
await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 })
await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2500); await hideCard()

// 1. B: its own (empty) beds + composter, the shared store
console.log('leg 1-4')
res.openB = await openPanel(B); await sleep(1200)
res.b0 = await panel(); await shot('m377-1-B-before')
res.panelText = await p.evaluate(() => (document.querySelector('[data-panel="farm"]') as HTMLElement | null)?.innerText ?? '')
res.panelPads = (res.panelText as string).replace(/Rune Hold's Smithy/g, '')   // Rune Hold's Smithy = the TOWN shop that sells the tap, not a pad
// 2. plant Ather Wheat on B's bed 2 from the shared store, 12 logs into B's composter
await click('[data-panel="farm"] [data-bed="1"] button'); await sleep(400)
res.plantB = await click(`[data-plant-seed="${SW}"] button`); await sleep(600)
await click(`[data-compost-slot="12"]`); await click('[data-act="put-all"] button'); res.feedB = await click('[data-act="put-in"] button'); await sleep(600)
res.b1 = await panel(); await shot('m377-2-B-worked')
// 3. A: untouched
res.openA = await openPanel(A); await sleep(1200)
res.a1 = await panel(); await shot('m377-3-A')
// 4. reload: the save
await p.reload({ waitUntil: 'load', timeout: 180000 }); await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2000)
const sv = await read('open.farm.v1'), w = await read('open.works.v1')
res.save = { home: sv?.home, aBeds: sv?.farm?.beds?.map((b: { crop: string } | null) => b?.crop ?? ''), aCharge: sv?.farm?.charge, bBeds: sv?.rooms?.[B.id]?.beds?.map((b: { crop: string } | null) => b?.crop ?? ''), bCharge: sv?.rooms?.[B.id]?.charge }
res.stores = Object.fromEntries((w?.rooms ?? []).map((r: Room) => [r.id, r.store ?? []]))

// 5. REPLANT (M377 s2): a second fresh keeper with a farmer Moglin
console.log('leg 5')
const B2: Room = { ...B, store: undefined }, A2: Room = { ...A, store: [{ id: SG, n: 1 }] }
p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.evaluateOnNewDocument((a: Room, b: Room, sg: string) => {
  if (sessionStorage.getItem('m377r')) return; sessionStorage.setItem('m377r', '1')
  localStorage.setItem('ather:shimmer:birthRune', 'star')
  const slots: unknown[] = Array(32).fill(null); slots[0] = { id: 'repeater', n: 1 }
  localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
  localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [b, a], chests: [], pieces: [] }))
  const empty = [null, null, null, null, null, null]
  const ready = [{ crop: sg.split(':')[1], grade: 'D', plantedAt: Date.now() - 48 * 3_600_000, watered: false }, null, null, null, null, null]
  localStorage.setItem('open.farm.v1', JSON.stringify({ v: 1, farm: { beds: empty, charge: 0 }, starter: true, home: a.id, rooms: { [b.id]: { beds: ready, charge: 0 } } }))
  localStorage.setItem('open.village.v1', JSON.stringify({ v: 1, lastTick: Date.now(), moglins: [{ id: 'm377-farmer', name: 'Pib', home: 's1', grades: { craft: 1, yield: 1, trade: 1 }, dream: '', profession: 'farmer', recruitedAt: Date.now(), room: a.id, acc: 0 }] }))
}, A2, B2, SG)
await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 })
await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2500); await hideCard()
res.openB2 = await openPanel(B2); await sleep(1200)
res.r0 = await p.evaluate(() => document.querySelector('[data-panel="farm"] [data-bed="0"]')?.getAttribute('data-phase') ?? '')
res.harvest = await click('[data-panel="farm"] [data-harvest="0"] button'); await sleep(1000)
res.r1 = await p.evaluate(() => { const e = document.querySelector('[data-panel="farm"] [data-bed="0"]'); return { plant: e?.getAttribute('data-plant') ?? '', grade: e?.getAttribute('data-grade') ?? '', phase: e?.getAttribute('data-phase') ?? '' } })
await shot('m377-5-B-replanted')
const sv2 = await read('open.farm.v1'), w2 = await read('open.works.v1')
res.replant = { bed: sv2?.rooms?.[B2.id]?.beds?.[0] ?? null, store: (w2?.rooms ?? []).find((r: Room) => r.id === A2.id)?.store ?? [] }
// 6. TAKE DOWN (M377 s3) + the pad names (M378): a third fresh keeper
console.log('leg 6')
const A3: Room = { ...A, store: undefined }, B3: Room = { ...B, store: undefined }
for (const old of await br.pages()) await old.close().catch(() => {})   // one tab: pointer lock wants the focused page
p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.evaluateOnNewDocument((a: Room, b: Room, sg: string) => {
  if (sessionStorage.getItem('m377t')) return; sessionStorage.setItem('m377t', '1')
  localStorage.setItem('ather:shimmer:birthRune', 'star')
  const slots: unknown[] = Array(32).fill(null); slots[0] = { id: 'repeater', n: 1 }
  localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
  localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [b, a], chests: [], pieces: [] }))
  const empty = [null, null, null, null, null, null], growing = [{ crop: sg.split(':')[1], grade: 'D', plantedAt: Date.now(), watered: false }, null, null, null, null, null]
  localStorage.setItem('open.farm.v1', JSON.stringify({ v: 1, farm: { beds: growing, charge: 0 }, starter: true, home: a.id, rooms: { [b.id]: { beds: empty, charge: 0 } } }))
}, A3, B3, SG)
await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&home=1`, { waitUntil: 'load', timeout: 180000 })
await p.bringToFront()
await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2500); await dismissStartCard(p)
const logs3 = async () => (((await read('open.inv.v1'))?.slots ?? []) as ({ id: string; n: number } | null)[]).reduce((t, x) => t + (x?.id === 'goldwood_log' ? x.n : 0), 0)
const rooms3 = async () => (((await read('open.works.v1'))?.rooms ?? []) as Room[]).map(r => r.id)
const tool = () => p.evaluate(() => (window as any).__build?.tool?.())
const target = () => p.evaluate(() => document.querySelector('[data-build-hint]')?.getAttribute('data-erase-target') ?? null)
const ask = () => p.evaluate(() => { const e = document.querySelector<HTMLElement>('[data-down-ask]'); return e ? { id: e.getAttribute('data-down-ask'), text: e.innerText } : null })
const view = async (x: number, z: number) => { await p.evaluate((a, b) => (window as any).__build.to(a, b), x, z); await sleep(2500) }
const aim = async (t: { x: number; z: number }) => {   // m315-plan-menu-check's pointer fit: screen -> ground, three probes a step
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
  await p.mouse.move(best.x - 3, best.y); await sleep(200); await p.mouse.move(best.x, best.y); await sleep(600)
  return best
}
const eraseRoom = async (r: Room) => { await view(r.x, r.z); const a = await aim({ x: r.x + 1, z: r.z - 1 }); await sleep(500); const t = await target(); await p.mouse.click(a.x, a.y); await sleep(1500); return t }
res.logs0 = await logs3()
await p.evaluate((x, z) => (window as any).__ather.tp(x, z, Math.PI / 4), TABLE.x + 1.6, TABLE.z + 1.6); await sleep(1500)
for (let t = 0; t < 3 && !(await p.$('[data-act="wall-catalog"]')); t++) { await p.keyboard.down('e'); await sleep(1200); await p.keyboard.up('e'); await sleep(2000) }   // the same E hold the bench legs use
res.table = await p.evaluate(() => !!document.querySelector('[data-act="wall-catalog"]'))
await click('[data-act="wall-catalog"]'); await sleep(600); await showTab(p, '[data-cat-group="rooms"]'); await sleep(400)
res.catText = await p.evaluate(() => (document.querySelector('[data-catalog]') as HTMLElement | null)?.textContent ?? '')
await shot('m377-6-catalog-pads')
await click('[data-act="wall-catalog"]'); await sleep(400)
res.eraseOn = (await click('[data-wall-tools] [data-tool="erase"]')) && (await tool()) === 'erase'
res.tB = await eraseRoom(B3); res.askB = await ask(); res.roomsB = await rooms3()
res.tA = await eraseRoom(A3); res.askA = await ask(); await shot('m377-7-A-ask')
res.keep = await click('[data-down-ask-keep]'); await sleep(800)
res.afterKeep = { rooms: await rooms3(), ask: await ask(), bed: (await read('open.farm.v1'))?.farm?.beds?.[0]?.crop ?? null }
res.tA2 = await eraseRoom(A3); res.askA2 = await ask()
res.go = await click('[data-down-ask-go]'); await sleep(1500); await shot('m377-8-A-down')
const sv3 = await read('open.farm.v1')
res.afterGo = { rooms: await rooms3(), ask: await ask(), plants: [sv3?.farm?.beds ?? [], ...Object.values(sv3?.rooms ?? {}).map((f: any) => f?.beds ?? [])].flat().filter(Boolean).length, logs: await logs3() }
res.errs = errs
console.log(JSON.stringify(res, null, 1))
const b0 = res.b0 as any, b1 = res.b1 as any, a1 = res.a1 as any, s = res.save as any, st = res.stores as Record<string, { id: string; n: number }[]>
const n = (rs: { id: string; n: number }[] | undefined, id: string) => (rs ?? []).reduce((x, y) => x + (y.id === id ? y.n : 0), 0)
const checks: [boolean, string][] = [
  [res.openB === true, 'B panel opened'],
  [b0.beds.length === 6 && b0.beds.every((c: string) => c === ''), `B starts with its own EMPTY beds (got ${b0.beds})`],
  [b0.charge === 0, `B's composter starts at 0 (got ${b0.charge})`],
  [b0.store.length === 2, `B shows the shared store: both rooms' seeds (got ${b0.store.length} stacks)`],
  [b1.beds[1] === 'ather_wheat' && b1.charge === 12, `B worked: bed 2 wheat, composter 12 (got ${b1.beds[1]} / ${b1.charge})`],
  [res.openA === true, 'A panel opened'],
  [a1.beds[0] === 'goldleaf' && a1.beds[1] === '' && a1.charge === 20, `A untouched: bed 1 goldleaf, bed 2 empty, composter 20 (got ${a1.beds} / ${a1.charge})`],
  [a1.store.length === 2, 'A shows the same shared store'],
  [s.home === A.id && s.aBeds?.[0] === 'goldleaf' && s.aCharge === 20, 'save: the old farm stays on A (the original room)'],
  [s.bBeds?.[1] === 'ather_wheat' && s.bCharge === 12, 'save: B has its own farm'],
  [n(st[A.id], SG) === 3 && n(st[A.id], SW) === 3 && n(st[B.id], SW) === 0, 'save: one store on A holds both (wheat 4 -> 3), nothing lost'],
  [res.openB2 === true && res.r0 === '3', `replant: B panel opened on a ready bed 1 (got ${res.openB2} / phase ${res.r0})`],
  [res.harvest === true && (res.r1 as any).plant === 'goldleaf' && (res.r1 as any).grade === 'D' && (res.r1 as any).phase !== '3', `replant: harvested bed 1 is planted again, same seed (got ${JSON.stringify(res.r1)})`],
  [(res.replant as any).bed?.crop === 'goldleaf' && (res.replant as any).bed?.grade === 'D', 'replant: the save holds the replanted bed on B'],
  [n((res.replant as any).store, SG) === 2 && n((res.replant as any).store, 'crop:goldleaf:D') === 1, `replant: the seed came from the shared store (1 + 2 - 1 = 2, got ${n((res.replant as any).store, SG)})`],
  ...(['Farm', 'Cooking room', 'Carpentry room', 'Rinnshop', 'Smithy', 'Stonery'] as const).flatMap(old => [
    [!new RegExp(`\\b${old}\\b`).test(res.panelPads as string), `M378: the Herb Pad panel does not say '${old}' (Rune Hold's Smithy, the town shop, aside)`] as [boolean, string],
    [!new RegExp(`\\b${old}\\b`).test(res.catText as string), `M378: the build catalog does not say '${old}'`] as [boolean, string]]),
  [/Herb Pad/.test(res.panelText as string), `M378: the panel is titled Herb Pad (got ${(res.panelText as string).slice(0, 40)})`],
  [['Herb Pad', 'Hearth Pad', 'Woodwork Pad', 'Rinn Pad', 'Smith Pad', 'Stone Pad'].every(x => (res.catText as string).includes(x)), 'M378: the catalog lists the six pads'],
  [res.table === true && res.eraseOn === true, `take down: plan table + Erase on (${res.table} / ${res.eraseOn})`],
  [res.tB === 'room' && res.askB === null && !(res.roomsB as string[]).includes(B3.id), `take down: B (empty beds) comes down at once, no ask (target ${res.tB}, ask ${JSON.stringify(res.askB)}, rooms ${res.roomsB})`],
  [res.tA === 'room' && (res.askA as any)?.id === A3.id && /plant/.test((res.askA as any)?.text ?? ''), `take down: A (a plant growing) ASKS first (${JSON.stringify(res.askA)})`],
  [res.keep === true && (res.afterKeep as any).rooms.includes(A3.id) && (res.afterKeep as any).ask === null && (res.afterKeep as any).bed === 'goldleaf', `take down: Keep it = A stands, its plant too (${JSON.stringify(res.afterKeep)})`],
  [(res.askA2 as any)?.id === A3.id && res.go === true && !(res.afterGo as any).rooms.includes(A3.id) && (res.afterGo as any).ask === null, `take down: Take it down = A gone (${JSON.stringify(res.afterGo)})`],
  [(res.afterGo as any).plants === 0, `take down: the plant is lost, no bed holds it (${(res.afterGo as any).plants})`],
  [(res.afterGo as any).logs === (res.logs0 as number) + 2 * ROOMS.farm.cost[0].n, `take down: both rooms' logs back in the bag (${res.logs0} -> ${(res.afterGo as any).logs})`],
  [errs.length === 0, '0 page errors'],
]
for (const [c, m] of checks) console.log(`${c ? 'PASS' : 'FAIL'} ${m}`)
const pass = checks.every(c => c[0])
console.log(pass ? 'ALL PASS: two Farm rooms = two farms (own beds + composter), one shared store, old save on the original room; the farmer Moglin replants a harvested bed from the store; taking down a growing Herb Pad asks first; no old room names' : 'FAIL')
await br.close(); process.exit(pass ? 0 : 1)
