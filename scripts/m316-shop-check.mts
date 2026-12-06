// BETA M316: THE ONE SHOP PANEL, on prod at 1280x800 (desktop only, M305). A keeper walks to Rune Hold's Smokehouse door, E opens
// it: the stock is an icon grid with the price under each tile; a tile -> the side card; Buy ×1 and Buy ×5 move exactly the shop's
// prices (5 ordinary buys); the dearest tile, once the purse is short, greys and reads "N Marks short". A reload keeps the bag and
// the purse. Then the Corkhouse (the one counter that buys back): its Sell tab shows the bottles in the same grid, Sell ×1 pays.
// SETUP (stated): ledger seeded with M = 6 × cheapest + floor(dearest / 2) Marks; bag seeded with 3 Health Salve (D).
//   npx tsx scripts/m316-shop-check.mts [--url https://ather.games] [--out dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { doorsCached } from '../src/app/shimmer/open/business/doors'
import { shopDoorPoint } from '../src/app/shimmer/open/towns/shop-door'
import { cartBuy } from './lib/shop-cart.mts'
import { corkPrice } from '../src/app/shimmer/open/business/corkhouse'
import { potionId } from '../src/app/shimmer/open/ather/alchemy-set'
import { SMOKEHOUSE_STOCK } from '../src/app/shimmer/open/ather/cooking'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m316-shop')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
const doors = doorsCached(R, 'rune-hold'), smoke = doors.find(d => d.key.startsWith('front:smokehouse')), cork = doors.find(d => d.key === 'front:corkhouse')
if (!smoke || !cork) { console.log('FAIL: no Smokehouse / Corkhouse door in Rune Hold'); process.exit(1) }
const byPrice = [...SMOKEHOUSE_STOCK].sort((a, b) => a.price - b.price), CHEAP = byPrice[0], DEAR = byPrice[byPrice.length - 1]
const M = 6 * CHEAP.price + Math.floor(DEAR.price / 2), HEALTH = potionId('health', 'D')
console.log(`cheap ${CHEAP.id} ${CHEAP.price} (×${CHEAP.n}), dear ${DEAR.id} ${DEAR.price}; seed ${M} Marks`)
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  const poll = async (fn: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(500) } return false }
  const bag = async () => { const r: Record<string, number> = {}; for (const s of ((await p.evaluate(() => JSON.parse(localStorage.getItem('open.inv.v1') ?? 'null')))?.slots ?? []) as ({ id: string; n: number } | null)[]) if (s) r[s.id] = (r[s.id] ?? 0) + s.n; return r }
  const marks = () => p.evaluate(() => JSON.parse(localStorage.getItem('ather:trade:trial-ledger') ?? 'null')?.marks ?? -1) as Promise<number>
  const purse = () => p.evaluate(() => Number(document.querySelector('[data-shop-grid] [data-purse]')?.getAttribute('data-purse') ?? NaN)) as Promise<number>
  const click = async (sel: string) => { const b = await p.evaluate((s: string) => { const e = document.querySelector<HTMLElement>(s); if (!e || (e as HTMLButtonElement).disabled) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (!b) return false; await p.mouse.click(b.x, b.y); return true }
  const toDoor = async (pg: Page, d: typeof smoke) => {
    const b = d!.b, at = shopDoorPoint(b), fx = Math.cos(b.yaw), fz = Math.sin(b.yaw), yaw = Math.atan2(fx, fz)
    await pg.evaluate((x, z) => (window as any).__drive.tp(x + 30, z + 30, 0, 0), d!.at.x, d!.at.z); await sleep(6000)
    await pg.evaluate((x, z, y) => (window as any).__drive.footTp(x, z, y, -0.08), at.x + fx * 0.8, at.z + fz * 0.8, yaw); await sleep(5000)
    return poll(async () => await pg.evaluate(() => (window as any).__market.reach()) === d!.key, 30000)
  }
  const continent = async () => {
    await p.goto(`${url}/shimmer/open/continent?hour=12`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__drive?.state && !!(window as any).__market, { timeout: 240000 }); await sleep(2000)
    await p.keyboard.press('KeyW'); await sleep(500)
  }
  // 0 · a keeper with Marks and bottles
  await p.goto(`${url}/shimmer/open/ather?spine=0`, { waitUntil: 'load', timeout: 240000 })
  await p.evaluate((h: string, m: number) => {
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('ather:trade:trial-ledger', JSON.stringify({ marks: m, scale: 2, deeds: 0, active: null, owned: { core: 0, trim: 0, rune: 0 } }))
    const slots: unknown[] = Array(32).fill(null); slots[8] = { id: h, n: 3 }
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
  }, HEALTH, M)
  await continent()
  // 1 · the Smokehouse: the grid
  ok(await toDoor(p, smoke), '1. the Smokehouse door is in reach')
  await p.keyboard.press('KeyE')
  await poll(async () => !!(await p.$('[data-panel="shop-panel"]')), 15000); await sleep(800); await p.screenshot({ path: `${out}/0-smokehouse-open-1280.png` })
  ok(await poll(async () => !!(await p.$('[data-shop-grid="smokehouse"]')), 15000), '1. E opens the Smokehouse as the one shop grid')
  const tiles = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-shop-grid] [data-shop-tile]')].map(e => ({ id: e.dataset.shopTile, price: e.querySelector<HTMLElement>('[data-tile-price]')?.textContent ?? '', img: !!e.querySelector('img, span span') })))
  ok(tiles.length === SMOKEHOUSE_STOCK.length && SMOKEHOUSE_STOCK.every(b => tiles.some(t => t.id === b.id && t.price === `${b.price.toLocaleString()} Marks` && t.img)), `1. one icon tile per bundle, its price under it (${JSON.stringify(tiles)})`)
  const w = await p.evaluate(() => Math.round(document.querySelector('[data-panel="shop-panel"]')?.getBoundingClientRect().width ?? 0))
  ok(w === 600, `1. the centred panel is 600 px wide (${w})`)
  ok(await purse() === M, `1. the purse in the header reads ${M} (${await purse()})`)
  await p.screenshot({ path: `${out}/1-smokehouse-1280.png` })
  // 2 · a tile -> the card; Buy ×1, Buy ×5
  ok(await click(`[data-shop-tile="${CHEAP.id}"]`), `2. clicked the ${CHEAP.id} tile`)
  ok(await poll(async () => (await p.evaluate(() => document.querySelector<HTMLElement>('[data-shop-card]')?.dataset.shopCard)) === CHEAP.id, 5000), '2. the side card shows it')
  const card = await p.evaluate(() => ({ name: document.querySelector('[data-card-name]')?.textContent ?? '', line: document.querySelector('[data-card-line]')?.textContent ?? '' }))
  ok(!!card.name && !!card.line, `2. card: name + its line (${JSON.stringify(card)})`)
  const b0 = (await bag())[CHEAP.id] ?? 0
  ok(await cartBuy(p), '2. Add to basket ×1 + Checkout')
  ok(await poll(async () => (await marks()) === M - CHEAP.price && ((await bag())[CHEAP.id] ?? 0) === b0 + CHEAP.n, 8000), `2. ×1: -${CHEAP.price} Marks, +${CHEAP.n} ${CHEAP.id} (marks ${await marks()}, bag ${(await bag())[CHEAP.id]})`)
  ok(await cartBuy(p, '', 5), '2. counter 5, Add to basket + Pay')
  ok(await poll(async () => (await marks()) === M - 6 * CHEAP.price && ((await bag())[CHEAP.id] ?? 0) === b0 + 6 * CHEAP.n, 8000), `2. ×5: -${5 * CHEAP.price} Marks, +${5 * CHEAP.n} (marks ${await marks()}, bag ${(await bag())[CHEAP.id]})`)
  // 3 · the dearest tile is out of reach now: grey, "need N Marks more", no buy
  const left = M - 6 * CHEAP.price, need = DEAR.price - left
  const dear = await p.evaluate((id: string) => { const e = document.querySelector<HTMLElement>(`[data-shop-tile="${id}"]`); return e ? { short: Number(e.dataset.short), text: e.querySelector('[data-tile-price]')?.textContent ?? '' } : null }, DEAR.id)
  ok(dear?.short === need && dear.text === `${need.toLocaleString()} Marks short`, `3. the ${DEAR.id} tile reads "${need} Marks short" (${JSON.stringify(dear)})`)
  await click(`[data-shop-tile="${DEAR.id}"]`); await sleep(500)
  ok(await p.evaluate(() => !!document.querySelector<HTMLButtonElement>('[data-shop-card] [data-cart-add] button')?.disabled), '3. its Add to basket is disabled')
  await p.screenshot({ path: `${out}/3-need-more-1280.png` })
  // 4 · a reload keeps the bag and the purse
  const want = { marks: await marks(), n: (await bag())[CHEAP.id] }
  await sleep(1500); await continent()
  const got = { marks: await marks(), n: (await bag())[CHEAP.id] }
  ok(got.marks === want.marks && got.n === want.n, `4. a reload keeps it (${JSON.stringify(want)} -> ${JSON.stringify(got)})`)
  // 5 · the Corkhouse buys back: Sell tab, same grid
  ok(await toDoor(p, cork), '5. the Corkhouse door is in reach')
  await p.keyboard.press('KeyE')
  ok(await poll(async () => !!(await p.$('[data-shop-grid="corkhouse"]')), 15000), '5. E opens the Corkhouse as the one shop grid')
  const sellTile = await p.evaluate((id: string) => { const e = document.querySelector<HTMLElement>(`[data-shop-grid="corkhouse"] [data-shop-tile="${id}"]`); return e ? { tab: document.querySelector<HTMLElement>('[data-shop-grid]')?.dataset.shopTabNow, badge: e.querySelector('.absolute')?.textContent ?? '' } : null }, HEALTH)
  ok(sellTile?.tab === 'sell' && sellTile.badge === '3', `5. the Sell tab shows the 3 Health Salves (${JSON.stringify(sellTile)})`)
  await click(`[data-shop-tile="${HEALTH}"]`); await sleep(400)
  const m5 = await marks()
  ok(await click('[data-shop-card] [data-shop-sell="1"] button'), '5. Sell ×1')
  ok(await poll(async () => (await marks()) === m5 + corkPrice(HEALTH)! && (await bag())[HEALTH] === 2, 8000), `5. +${corkPrice(HEALTH)} Marks, 2 salves left (marks ${await marks()}, bag ${(await bag())[HEALTH]})`)
  await p.screenshot({ path: `${out}/5-corkhouse-sell-1280.png` })
  ok(errs.length === 0, `6. page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
