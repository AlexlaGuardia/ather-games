// ── M276 (Alex 11-29): room cap 5 per kind + his account's early rooms + stale guns, PLAYED on a scratch copy ───────────────
// Alex: "the guns are stale plus the rooms that i built early still have walls and it seems i can only build a total of 1.. lets
// raise the total rooms of a single type you can place in one plot to at least 5".
// SETUP (stated): an anonymous (non-owner) browser at 390x844. The garden's works = a COPY of Alex's saved works (--alex <backup
// json>: his rooms as saved, 5 of the 6 from before M97 with no shell flag, plus his pieces/walls), the loadout = a copy of his active
// keeper's (6 guns, 4 of them lent by 'All guns' on 11-24, no Twins). Without --alex a synthetic stand-in of the same shape is used.
// The real store is never written (no session in this browser); with --db its row hash is printed before/after as info.
// 1. his old rooms load as shells (after the first placement saves the works, every room in it carries shell)
// 2. the cap: Rinnshops placed through the planning table (real clicks) until 5 stand; the card then reads full, no Build button
// 3. his guns: the Armory's primary slot offers every range gun, the Twins among them
//   npx tsx scripts/m276-rooms-account-check.mts [--url https://ather.games] [--alex .shimmer-backups/.../serberus-open-*.json] [--db data/accounts.db --uid u_...]
import puppeteer from 'puppeteer-core'
import { showTab } from './lib/plan-menu.mts'   // M210 s2: the Catalog's tabs
import { mkdirSync, readFileSync } from 'fs'
import { createHash } from 'crypto'
import { execFileSync } from 'child_process'
import { TABLE, tableAt, canPlace, ROOMS_PER_KIND, type Works } from '../src/app/shimmer/open/ather/rooms'
import { STARTING_SQUARES } from '../src/app/shimmer/open/ather/plot'
import { RANGE_GUNS } from '../src/app/shimmer/open/shared/gunplay'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m276'), alexPath = flag('--alex', ''), db = flag('--db', ''), uid = flag('--uid', '')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const rowHash = () => db && uid ? createHash('sha256').update(execFileSync('sqlite3', ['-readonly', db, `select data from saves where user_id='${uid.replace(/[^a-z0-9_]/gi, '')}' and game='open'`])).digest('hex').slice(0, 16) : ''
const h0 = rowHash()

// the scratch copy
let works: Works, loadout: Record<string, unknown>
if (alexPath) {
  const sv = JSON.parse(readFileSync(alexPath, 'utf8')), g = sv.garden.keys, k = sv.keepers.find((x: { id: string }) => x.id === sv.active)
  const parse = (v: unknown) => (typeof v === 'string' ? JSON.parse(v) : v)
  works = parse(g['open.works.v1']); loadout = parse(k.keys['open.loadout.v1'])
} else {
  works = { v: 1, chests: [], pieces: [], rooms: [
    { id: 'farm-old', kind: 'farm', x: -114, z: 113, q: 2, placedAt: 1, doneAt: 2 }, { id: 'cooking-old', kind: 'cooking', x: -124, z: 113, q: 2, placedAt: 1, doneAt: 2 },
    { id: 'rinnshop-old', kind: 'rinnshop', x: -124, z: 146, q: 0, placedAt: 1, doneAt: 2 }] } as Works
  loadout = { v: 1, guns: ['repeater', 'spitter', 'backbone', 'roar', 'lance', 'charred-rifle'], primary: 'spitter', secondary: 'charred-rifle', kael: true,
    vessels: [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: null }, { id: 'starter-glove', kind: 'glove', label: 'Glove', word: null }],
    tactical: 'starter-bracelet', signature: 'starter-glove', lent: ['spitter', 'backbone', 'roar', 'lance'] }
}
const oldIds = works.rooms.filter(r => !r.shell).map(r => r.id)
ok(oldIds.length > 0, `setup: ${oldIds.length} pre-M97 room(s) without a shell flag in the copy (${works.rooms.length} rooms)`)
ok(!(loadout.guns as string[]).includes('twins') && !!(loadout.lent as string[] | undefined)?.length, 'setup: the copied loadout is lent and has no Twins')
// spots for the Rinnshops on the start ground, clear of the copy's rooms/pieces/walls (canPlace, the game's own rule, minus the count)
const owned = new Set<string>(STARTING_SQUARES), have0 = works.rooms.filter(r => r.kind === 'rinnshop').length
const spots: { x: number; z: number }[] = []
{ let w = { ...works, rooms: [...works.rooms] } as Works
  for (let x = -150; x <= -70 && spots.length < ROOMS_PER_KIND - have0; x += 2) for (let z = 70; z <= 160 && spots.length < ROOMS_PER_KIND - have0; z += 2) {
    const v = canPlace(w, owned, 'farm', x, z, 0)   // the Farm's footprint is the Rinnshop's (8 x 6); a proxy kind skips the count rule
    if (v.ok) { spots.push({ x, z }); w = { ...w, rooms: [...w.rooms, { id: `s${x}${z}`, kind: 'rinnshop', x, z, q: 0, placedAt: 1, doneAt: 2, shell: true }] } }
  } }
ok(spots.length === ROOMS_PER_KIND - have0, `setup: ${spots.length} clear Rinnshop spots found (want ${ROOMS_PER_KIND - have0})`)
const table = tableAt(works) ?? TABLE

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.evaluateOnNewDocument((w: string, l: string) => {
  if (sessionStorage.getItem('m276')) return; sessionStorage.setItem('m276', '1')
  localStorage.setItem('ather:shimmer:birthRune', 'star')
  const slots: unknown[] = Array(32).fill(null); for (let i = 8; i < 14; i++) slots[i] = { id: 'goldwood_log', n: 40 }
  localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
  localStorage.setItem('open.works.v1', w); localStorage.setItem('open.loadout.v1', l)
}, JSON.stringify(works), JSON.stringify(loadout))
const read = (k: string) => p.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), k)
const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
const tp = async (x: number, z: number, yaw: number) => { await p.evaluate((a, b, c) => (window as any).__ather.tp(a, b, c), x, z, yaw); await sleep(1500) }
const click = async (sel: string) => { const b = await p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (b) await p.mouse.click(b.x, b.y); await sleep(350); return !!b }
const rinnshops = async () => (((await read('open.works.v1'))?.rooms ?? []) as { kind: string }[]).filter(r => r.kind === 'rinnshop').length
// E at the planning table lifts into the planner; its Catalog lists the rooms (M210 s1); a room's card has the Build button
const openTable = async () => { await tp(table.x + 1.6, table.z + 1.6, Math.PI / 4); await p.keyboard.press('e'); await sleep(1500); return p.evaluate(() => !!document.querySelector('[data-act="wall-catalog"]')) }
const openCard = async (k: string) => { await click('[data-act="wall-catalog"]'); await sleep(600); const on = await click(`[data-pick="${k}"]`); await sleep(500); return on }

await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&home=1`, { waitUntil: 'load', timeout: 180000 })
await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2500)
await dismissStartCard(p)

// 2. the cap, through the table
for (const [i, s] of spots.entries()) {
  const before = await rinnshops()
  const up = i === 0 ? await openTable() : true
  const built = up && (await openCard('rinnshop')) && (await click('[data-build-card="rinnshop"] [data-act="build"] button')); await sleep(1200)
  await p.evaluate((x, z) => (window as any).__build.to(x, z), s.x, s.z); await sleep(2500)
  const mid = await p.evaluate(() => { const r = document.querySelector('canvas')!.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
  // the ghost follows the pointer's ray to the ground: find the screen point whose ground point is the spot (a coarse grid, then the best)
  let best = { x: mid.x, y: mid.y, d: Infinity }
  // 11-30 sweep (M305 desktop only): the grid spans the whole 1280x800 canvas (it was the 390-wide phone screen: x <= 350 missed the spot)
  const vw = await p.evaluate(() => [innerWidth, innerHeight]) as number[]
  for (let gy = 200; gy <= vw[1] - 60; gy += 50) for (let gx = 40; gx <= vw[0] - 40; gx += 60) {
    await p.mouse.move(gx, gy); await sleep(120)
    const q = await p.evaluate(() => (window as any).__build.point()) as { x: number; z: number } | null
    if (q) { const d = Math.hypot(q.x - s.x, q.z - s.z); if (d < best.d) best = { x: gx, y: gy, d } }
  }
  mid.x = best.x; mid.y = best.y
  await p.mouse.move(mid.x - 3, mid.y); await sleep(300); await p.mouse.move(mid.x, mid.y); await sleep(800)
  await shot(`m276-0-aim-${i}`)
  await p.mouse.click(mid.x, mid.y); await sleep(1500)
  await shot(`m276-0-after-${i}`)
  const after = await rinnshops()
  ok(!!built && after === before + 1, `Rinnshop #${before + 1} placed at (${s.x}, ${s.z}) through the table (${before} -> ${after})`)
  if (i === 0) {
    // 1. the works were saved by that placement: every room of the copy now carries shell
    const rooms = ((await read('open.works.v1'))?.rooms ?? []) as { id: string; shell?: boolean }[]
    const still = oldIds.filter(id => rooms.find(r => r.id === id)?.shell !== true)
    ok(still.length === 0 && oldIds.every(id => rooms.some(r => r.id === id)), `his ${oldIds.length} early room(s) load as shells, none lost${still.length ? ` (still walled: ${still.join(', ')})` : ''}`)
  }
}
ok(await rinnshops() === ROOMS_PER_KIND, `${ROOMS_PER_KIND} Rinnshops stand (${await rinnshops()})`)
// the catalog strip carries each room's state (it closes when a card is picked, so read it first)
await click('[data-act="wall-catalog"]'); await sleep(600); await showTab(p, '[data-pick="rinnshop"]')   // M210 s2: rooms sit under the Rooms tab
const strip = await p.evaluate(() => ({ r: document.querySelector('[data-pick="rinnshop"]')?.getAttribute('data-state'), f: document.querySelector('[data-pick="farm"]')?.getAttribute('data-state') }))
await click('[data-pick="rinnshop"]'); await sleep(500)
const card = await p.evaluate(() => ({ state: '', build: !!document.querySelector('[data-build-card="rinnshop"] [data-act="build"] button:not([disabled])'), text: document.querySelector('[data-build-card="rinnshop"]')?.textContent ?? '' }))
await shot('m276-1-full-card'); card.state = strip.r ?? ''
ok(card.state === 'full' && !card.build && /That is all a plot holds/.test(card.text), `the 6th is refused: card ${card.state}, Build button ${card.build ? 'shown' : 'gone'}`)
const farmCard = strip.f
ok(!!farmCard && farmCard !== 'full', `the cap is per kind: the Farm card is ${farmCard}`)
await p.keyboard.press('Escape'); await sleep(600); await click('[data-act="land"]'); await sleep(1500)
await p.evaluate((x, z) => (window as any).__ather.tp(x, z, Math.PI), spots[0].x, spots[0].z + 14); await sleep(1500); await shot('m276-2-rooms')

// 3. his guns
await p.keyboard.press('KeyP'); await sleep(1500)
await click('[data-slot-id="primary"] > button'); await sleep(800)
const offered = await p.evaluate(() => [...document.querySelectorAll('[data-slot-id="primary"] [data-option]')].map(e => e.getAttribute('data-option')))
await shot('m276-3-armory')
const missing = RANGE_GUNS.map(g => g.id).filter(id => !offered.includes(id))
ok(missing.length === 0 && offered.includes('twins'), `the Armory offers every range gun (${offered.length}: ${offered.join(', ')})${missing.length ? ` MISSING ${missing.join(', ')}` : ''}`)

ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
// INFO, not an assert: the check runs anonymous and never reaches the store, but the real row moves whenever Alex plays (rev climbs)
if (h0) console.log(`  info: real save row ${h0} -> ${rowHash()} (Alex may be playing; this browser holds no session)`)
await br.close()
console.log(fails ? `m276-rooms-account-check: ${fails} FAIL` : 'PASS: 5 Rinnshops through the table, the 6th refused; his early rooms load as shells; his lent guns include the Twins')
process.exit(fails ? 1 : 0)
