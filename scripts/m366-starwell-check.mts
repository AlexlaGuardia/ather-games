// ── BETA M366 s2 THE STARWELL ELIXIR + THE STARBLOOM'S SEED DOORS (2026-12-02, assets-M366starwell2) ─────────────────────
// Magii RULED-AFK athernyx 4d14800: a wild Starbloom in the DEEP Wilds gives its seed; a ripe Starbloom hands its seed back.
// Alex 12-02: the high-tier mana potion = Starwell Elixir (Pure Mana Core + Starbloom + Starwillow Sap), Alchemy 7.
// NON-OWNER (a fresh anonymous keeper, bare localStorage keys: Alex's save is never touched). Plot only, NO Wilds render
// (the box browser must not draw the Wilds): leg A reads the DEPLOYED Wilds index and runs the build's spot rules on it.
//  A. prod /open/wilds/tiles.json grows wild Starbloom spots, every one deep (2 km+ from the arrival waymark), none near it,
//     and a pick of one gives seed:starbloom:D.
//  B. a Farm (seeded room) + seed:starbloom:B in the bag: Plant -> the farm clock moves 45 min -> Harvest: the store holds
//     crop:starbloom:B AND seed:starbloom:B (the seed back).
//  C. an Alchemy Desk (seeded piece), bag = Pure Mana Core + Starbloom B + Starwillow Sap + a Mana Elixir D:
//     at Alchemy 6 the Starwell step is locked ("Opens at Alchemy 7"); at 7 Combine -> "Starwell Elixir · B" in the bag.
//     The Mana Elixir still restores 65 mana, no buff. Drinking the Starwell sets a 5 min Starwell buff and the page's
//     mana-refill multiplier (__ather.flow, what use-casts' manaTick gets) goes x1 -> x2.3 (B: 1 + 1.3). 0 page errors.
//   npx tsx scripts/m366-starwell-check.mts [--url https://ather.games] [--out docs/looks/m366-s2-2026-12-02]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { benchOf, type Room } from '../src/app/shimmer/open/ather/rooms'
import { freshFarmSave } from '../src/app/shimmer/open/ather/farmroom'
import { wildSpots, pickSpot, type IndexTile } from '../src/app/shimmer/open/ather/forage'
import { ARRIVAL } from '../src/app/shimmer/open/ather/relief'
import { STARWELL_REGEN } from '../src/app/shimmer/open/ather/alchemy-set'
import { aimAt } from './lib/aim.mts'
import { dismissStartCard } from './lib/start-card.mts'
import { WILDS_URL } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m366-s2-2026-12-02')
// --mut-level7 (M446 s37): seed Alchemy 7 before leg C, so 'C at Alchemy 6 the Starwell step is locked' must go RED. Reads the
// seeded level back after the reload; exit 3 'MUTATION NOT APPLIED' if it is not 7.
const mutLevel7 = process.argv.includes('--mut-level7')
mkdirSync(out, { recursive: true })
const DESK = { id: 'm366-desk', item: 'alc_desk', x: -130, z: 102.5, q: 0, placedAt: 1 }
const FARM: Room = { id: 'm366-farm', kind: 'farm', x: -100, z: 100, q: 0, placedAt: 1, doneAt: 2, store: [] }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }

// ── A. the deployed Wilds index (no render)
const idx = await fetch(`${new URL(url).origin}${WILDS_URL}/tiles.json`, { cache: 'no-store' }).then(r => r.json()) as { tiles: IndexTile[] }
const sb = wildSpots(idx.tiles).filter(s => s.kind === 'starbloom')
const dist = (s: { x: number; z: number }) => Math.hypot(s.x - ARRIVAL.x, s.z - ARRIVAL.z)
ok(sb.length > 0, `A prod's Wilds index grows wild Starbloom (${sb.length} spots)`)
ok(sb.every(s => dist(s) >= 1850), `A every one deep: nearest ${Math.round(Math.min(...sb.map(dist)))} m from the arrival waymark`)
const pk = sb[0] ? pickSpot({}, sb[0], Date.now()) : null
ok(!!pk && pk.give.length === 1 && pk.give[0].id === 'seed:starbloom:D', `A a pick gives ${JSON.stringify(pk?.give)}`)

const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((desk: unknown, farm: unknown, fs: unknown) => {
    if (sessionStorage.getItem('m366s2')) return; sessionStorage.setItem('m366s2', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    const slots: unknown[] = Array(32).fill(null)
    const put: [number, string, number][] = [[1, 'potion:mana:D', 1], [2, 'waymark', 12], [8, 'seed:starbloom:B', 1], [9, 'pure_mana_core', 1], [10, 'starwillow_sap', 1]]
    for (const [k, id, n] of put) slots[k] = { id, n }
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [farm], chests: [], pieces: [desk] }))
    localStorage.setItem('open.farm.v1', JSON.stringify(fs))
    localStorage.setItem('open.skills.v1', JSON.stringify([{ id: 'alchemy', level: 6, xp: 0 }]))
    for (const k of Object.keys(localStorage)) if (k.endsWith('open.alchemy.v1') || k.endsWith('open.buffs.v1')) localStorage.removeItem(k)
  }, DESK, FARM, { ...freshFarmSave(), starter: true })
  const read = (k: string) => p.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), k)
  const bag = async () => { const r: Record<string, number> = {}; for (const s of ((await read('open.inv.v1'))?.slots ?? []) as ({ id: string; n: number } | null)[]) if (s) r[s.id] = (r[s.id] ?? 0) + s.n; return r }
  const store = async () => { const r: Record<string, number> = {}; for (const s of ((await read('open.works.v1'))?.rooms?.[0]?.store ?? []) as ({ id: string; n: number } | null)[]) if (s) r[s.id] = (r[s.id] ?? 0) + s.n; return r }
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
  const click = async (sel: string) => { const b = await p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (!b) return false; await p.mouse.click(b.x, b.y); return true }
  const poll = async (fn: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(500) } return false }
  const A = (f: string, ...a: unknown[]) => p.evaluate((fn, args) => (window as any).__ather[fn](...(args as unknown[])), f, a)
  const load = async () => {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(2500)
    try { await dismissStartCard(p) } catch { /* best effort */ }
  }
  await load()

  // ── B. plant the Starbloom seed, grow it, harvest: the crop AND its seed
  const b = benchOf(FARM)
  await A('tp', b.x, b.z - 1.2, 0); await sleep(1800)
  await aimAt(p, b.x, b.z, 0.6); await p.keyboard.press('e'); await sleep(1200)
  ok(await p.evaluate(() => !!document.querySelector('[data-panel="farm"]')), 'B the Farm panel opens')
  await click('[data-bed="0"] button'); await sleep(400)
  await click('[data-plant-seed="seed:starbloom:B"] button'); await sleep(600)
  const planted = await p.evaluate(() => document.querySelector('[data-bed="0"]')?.getAttribute('data-plant') ?? null)
  ok(!!planted && /starbloom/.test(planted) && !(await bag())['seed:starbloom:B'], `B the B Starbloom seed is planted from the bag (${planted})`)
  await p.evaluate(() => (window as any).__farm.skew(46 * 60_000)); await sleep(1800)
  await shot('b-ripe')
  await click('[data-harvest="0"] button'); await sleep(800)
  const st = await store()
  ok((st['crop:starbloom:B'] ?? 0) >= 1, `B the harvest gives Starbloom · B (${st['crop:starbloom:B']})`)
  ok((st['seed:starbloom:B'] ?? 0) >= 1, `B and hands its seed back: seed:starbloom:B x${st['seed:starbloom:B']}`)
  await shot('b-harvested')
  await p.keyboard.press('Escape'); await sleep(500)

  // the bloom from the store into the bag for the desk (stated setup: the store->bag move is not under test)
  await p.evaluate(() => {
    const w = JSON.parse(localStorage.getItem('open.works.v1')!), inv = JSON.parse(localStorage.getItem('open.inv.v1')!)
    const s = w.rooms[0].store.find((x: { id: string }) => x.id === 'crop:starbloom:B'); s.n -= 1; w.rooms[0].store = w.rooms[0].store.filter((x: { n: number }) => x.n > 0)
    inv.slots[11] = { id: 'crop:starbloom:B', n: 1 }
    localStorage.setItem('open.works.v1', JSON.stringify(w)); localStorage.setItem('open.inv.v1', JSON.stringify(inv))
  })
  await load()

  // ── C. the desk: locked at 6, brews at 7
  const openDesk = async () => {
    await A('tp', DESK.x, DESK.z + 1.3, 0); await sleep(1800)
    await aimAt(p, DESK.x, DESK.z, 0.5); await p.keyboard.press('e'); await sleep(1200)
    return p.evaluate(() => document.querySelector('[data-panel="alchemy"] [data-alc-station]')?.getAttribute('data-alc-station') ?? null)
  }
  if (mutLevel7) {
    await p.evaluate(() => localStorage.setItem('open.skills.v1', JSON.stringify([{ id: 'alchemy', level: 7, xp: 0 }])))
    await load()
    const lv = ((await read('open.skills.v1')) as { id: string; level: number }[] | null)?.find(x => x.id === 'alchemy')?.level
    if (lv !== 7) { console.log(`MUTATION NOT APPLIED: --mut-level7 read alchemy level ${lv}`); await br.close().catch(() => {}); process.exit(3) }
    console.log('mutation applied: alchemy level 7 before the locked-at-6 leg')
  }
  ok(await openDesk() === 'desk', 'C the Alchemy Desk opens')
  const lock6 = await p.evaluate(() => ({ lock: document.querySelector('[data-alc-lock="starwell"]')?.textContent ?? null, can: document.querySelector('[data-alc-step="starwell:0"]')?.getAttribute('data-can') ?? null }))
  ok(lock6.lock === 'Opens at Alchemy 7' && lock6.can === '0', `C at Alchemy 6 the Starwell step is locked (${JSON.stringify(lock6)})`)
  await shot('c-locked')
  await p.keyboard.press('Escape'); await sleep(400)
  await p.evaluate(() => localStorage.setItem('open.skills.v1', JSON.stringify([{ id: 'alchemy', level: 7, xp: 0 }])))
  await load()
  await openDesk()
  const can7 = await p.evaluate(() => ({ lock: document.querySelector('[data-alc-lock="starwell"]')?.textContent ?? null, can: document.querySelector('[data-alc-step="starwell:0"]')?.getAttribute('data-can') ?? null, grade: document.querySelector('[data-alc-step="starwell:0"] [data-alc-grade]')?.textContent ?? null }))
  ok(can7.lock === null && can7.can === '1' && can7.grade === 'B', `C at Alchemy 7 it is open, makes grade B (${JSON.stringify(can7)})`)
  await shot('c-open')
  await click('[data-alc-step="starwell:0"] [data-act="alc-start"] button')
  ok(await poll(async () => ((await bag())['potion:starwell:B'] ?? 0) >= 1, 90000), 'C Combine -> a Starwell Elixir · B lands in the bag')
  const cb = await bag()
  ok(!cb.pure_mana_core && !cb.starwillow_sap && !cb['crop:starbloom:B'], `C the three inputs were spent (${JSON.stringify(cb)})`)
  await p.keyboard.press('Escape'); await sleep(500)
  await p.keyboard.press('KeyI'); await sleep(1200)
  const titles = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-panel="pack-bag"] [data-slot]')].map(e => e.title))
  ok(titles.includes('Starwell Elixir · B') && titles.includes('Mana Elixir · D'), `C the bag reads "Starwell Elixir · B" beside "Mana Elixir · D" (${titles.filter(t => /Elixir/.test(t)).join(' | ')})`)
  await shot('c-bag')
  await p.keyboard.press('Escape'); await sleep(500)

  // drinking: put a bottle in hand (slot 0 = Digit1), drink via the page's own drink path
  const holdSlot0 = async (id: string) => {
    await p.evaluate(target => { const inv = JSON.parse(localStorage.getItem('open.inv.v1')!); const k = inv.slots.findIndex((s: { id: string } | null) => s?.id === target); if (k > 0) { const t = inv.slots[0]; inv.slots[0] = inv.slots[k]; inv.slots[k] = t; localStorage.setItem('open.inv.v1', JSON.stringify(inv)) } }, id)
  }
  const rate = async (secs: number) => {   // mana gained per second at rest (after the refill pause)
    await A('setMana', 5); await sleep(4500)
    const m1 = await A('mana') as number, t1 = Date.now(); await sleep(secs * 1000)
    const m2 = await A('mana') as number; return (m2 - m1) / ((Date.now() - t1) / 1000)
  }
  // the Mana Elixir first (unchanged): +65, no buff
  await holdSlot0('potion:mana:D'); await load(); await p.keyboard.press('Digit1'); await sleep(800)
  const base = await rate(4), flow0 = await A('flow') as number
  await A('setMana', 10); await sleep(300)
  await A('drink'); await sleep(600)
  const afterMana = await A('mana') as number, buffs0 = await A('buffs') as Record<string, number>
  ok(afterMana >= 74 && afterMana <= 80 && Object.keys(buffs0).length === 0, `C the Mana Elixir still restores 65 (10 -> ${afterMana.toFixed(1)}), no buff`)
  await holdSlot0('potion:starwell:B'); await load(); await p.keyboard.press('Digit1'); await sleep(800)
  await A('drink'); await sleep(800)
  const buffs = await A('buffs') as Record<string, number>, left = (buffs.starwell_B ?? 0) - Date.now()
  ok(left > 4.5 * 60_000 && left <= 5 * 60_000 && !(await bag())['potion:starwell:B'], `C drinking it starts a 5 min Starwell (B) and spends the bottle (${Math.round(left / 1000)} s left)`)
  const boosted = await rate(4), want = STARWELL_REGEN('B'), flow1 = await A('flow') as number
  // ★ the refill multiplier the page hands the cast hook (use-casts.ts manaTick(..., flow())), read from the page: x1 before,
  //   x1.65 (B) after. The wall-clock refill rate is printed only: headless swiftshader runs a few fps and use-casts clamps dt
  //   to 0.1 s a frame, so the measured rate is frame-bound (first run: 0.03/s both ways), not a reading of the multiplier.
  ok(flow0 === 1 && Math.abs(flow1 - want) < 1e-9, `C the mana refill multiplier: x${flow0} before, x${flow1} with the Starwell (want x${want})`)
  console.log(`info: measured refill ${base.toFixed(3)}/s -> ${boosted.toFixed(3)}/s (frame-bound under swiftshader)`)
  await shot('c-drunk')
  ok(errs.length === 0, `0 page errors ${errs.join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
