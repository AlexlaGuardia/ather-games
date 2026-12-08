// BETA M381 (Alex 12-03): THE STORE COUNTER + CART, on prod at 1280x800 desktop. EliteDesk only (it renders the Wilds):
//   tools/edesk-check.sh scripts/m381-cart-check.mts [--url ...] [--out ...]
// A FRESH keeper (no owner key), dewls seeded, at the Burrfolk camp (-300,170), stall 0:
//   C1 the card has a counter (◀ n ▶, typed, Max) and Add to basket, and NO Buy 1 / Buy 5 / Sell all buttons anywhere in the grid
//   C2 a typed 9999 clamps to MAX, and MAX = what the dewls cover (the bag has room) · C3 Max sets the counter to MAX
//   K1 2 wares × qty in the cart: two lines, the total = Σ price × n · K2 a line pushed over budget: Pay refuses, NOTHING moves
//   K3 the line back: Pay moves exactly the dewls and both wares into the bag; the cart empties.
// Then the Nyx: Rune Hold's Smokehouse (a framed Marks shop, the same one grid): S1 no 1/5/All buttons, S2 an over-budget cart
//   refuses with the purse and bag untouched, S3 two bundles × qty check out exactly. Z 0 page errors.
// RED before M381: no [data-qty-counter] / [data-cart-add] (the card had Buy 1 / Buy 5), so C1 fails.
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { CAMP_POSTS, CAMP_STOCK, stallSpot, WARES, BURR_LABEL } from '../src/app/shimmer/open/ather/burrfolk'
import { BURR_CAMP } from '../src/app/shimmer/open/ather/gleaner'
import type { Settlement } from '../src/app/shimmer/open/ather/network'
import { INV_KEY } from '../src/app/shimmer/open/shared/inventory'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { doorsCached } from '../src/app/shimmer/open/business/doors'
import { SMOKEHOUSE_STOCK } from '../src/app/shimmer/open/ather/cooking'
import { WILDS_DIR } from './lib/wilds-data.mts'
import { dismissStartCard } from './lib/start-card.mts'
import { cleanEdits } from '../src/app/shimmer/open/ather/wilds-edits'
import { applyNyxLayer } from '../src/app/shimmer/world/nyx-builder'
import { fitBoreMouths } from '../src/app/shimmer/open/continent/passage-fit'
import { cutStationFor } from '../src/app/shimmer/open/continent/station-cut'
import { setNyxClear } from '../src/app/shimmer/world/nyx-clear'   // M446: the live (v2) Wilds data root

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m381')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
// W1 (signed lark 12-03b MAIN, read from the canon file): 'Not enough {coin} for the {name}.' after 'Nothing bought. '
const W1 = (() => { try { const t = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03b.md', 'utf8').split('\n').map(l => l.match(/^\| W1 \|[^|]*\| `([^`]+)` \|/)).find(Boolean)
  if (t) return t[1] } catch { /* the EliteDesk has no canon tree: shop-cart.test pins this same string to the file */ }
  return 'Not enough {coin} for the {name}.' })()
const w1ok = (m: string, coin: string) => { const [a, b] = W1.replace('{coin}', coin).split('{name}'), pre = `Nothing bought. ${a}`; return m.startsWith(pre) && m.endsWith(b) && m.length > pre.length + b.length && !m.slice(pre.length, m.length - b.length).includes(':') }
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const tiles = (JSON.parse(readFileSync(WILDS_DIR + 'tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number }[] }).tiles
const S0 = CAMP_POSTS[0], KA = CAMP_STOCK[0][0], KB = CAMP_STOCK[0][2]
const PA = WARES[KA], PB = WARES[KB], QA = 2, QB = 3
const DEWLS = PA.price * QA + PB.price * QB + 1   // the cart + 1 spare: one more B is over budget
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
// M446 s5c: the Smokehouse door as the LIVE page places it (m448s3's way): the owner's Nyx edits + bore mouths + the Station cut
// on the region, then M448's Nyx clear (a stand-in on Rune Hold's plain building nearest the heart). The raw full-plan door stood
// elsewhere, so S0 never came in reach (edesk m381-cart-check-world-1207-030507)
applyNyxLayer(R.meta as never, R.h, cleanEdits(await (await fetch(`${url}/shimmer/open/nyx-edits`, { cache: 'no-store' })).json()))
fitBoreMouths(R); cutStationFor(R)
setNyxClear(true)
const smoke = doorsCached(R, 'rune-hold').find(d => d.key.startsWith('front:smokehouse'))
setNyxClear(null)
if (!smoke) { console.log('FAIL: no Smokehouse door in Rune Hold'); process.exit(1) }
const byPrice = [...SMOKEHOUSE_STOCK].sort((a, b) => a.price - b.price), SA = byPrice[0], SB = byPrice[1]
const M = SA.price * 2 + SB.price * 1 + 1
console.log(`camp: ${KA} ${PA.price} ×${QA} + ${KB} ${PB.price} ×${QB}, seed ${DEWLS} dewls · smokehouse: ${SA.id} ${SA.price} ×2 + ${SB.id} ${SB.price} ×1, seed ${M} Marks`)

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => { try { if (!localStorage.getItem('ather:shimmer:birthRune')) localStorage.setItem('ather:shimmer:birthRune', 'star') } catch { /* */ } })
  await p.goto(`${url}/shimmer/open/ather?spine=0`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 240000 }); await sleep(6000)
  const countIn = (id: string) => p.evaluate((k, i) => ((JSON.parse(localStorage.getItem(k) ?? 'null')?.slots ?? []) as ({ id: string; n: number } | null)[]).reduce((a, x) => a + (x?.id === i ? x.n : 0), 0), INV_KEY, id) as Promise<number>
  await p.evaluate((k, n) => { const inv = JSON.parse(localStorage.getItem(k) ?? 'null') ?? { v: 1, slots: Array(32).fill(null) }; const i = inv.slots.findIndex((x: unknown) => !x); inv.slots[i] = { id: 'dewl', n }; localStorage.setItem(k, JSON.stringify(inv)) }, INV_KEY, process.argv.includes('--mut-purse') ? DEWLS * 3 : DEWLS)   // M446 s19 mutation: --mut-purse seeds 3x the purse, so the MAX clamp + over-budget legs must go RED
  if (process.argv.includes('--mut-purse')) { const n = await countIn('dewl'); console.log(`   MUTATION --mut-purse: dewl in bag = ${n} (want >= ${DEWLS * 3})`); if (n < DEWLS * 3) { console.log(`MUTATION NOT APPLIED: --mut-purse read ${n} dewl`); await br.close().catch(() => {}); process.exit(3) } }   // M446 s22: the mutator dies if its anchor misses
  const pick = (label: string) => p.evaluate(l => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => (e.textContent ?? '').replace(/^›/, '').replace(/short$/i, '').trim() === l); b?.click(); return !!b }, label)
  // ── the grid helpers (G = the grid root selector) ──
  const tile = (G: string, id: string) => p.evaluate((g, i) => { const t = document.querySelector<HTMLElement>(`${g} [data-shop-tile="${i}"]`); t?.click(); return !!t }, G, id)
  const counter = (G: string, sel = '[data-shop-card] [data-qty-counter="buy"]') => p.evaluate((g, s) => { const c = document.querySelector<HTMLElement>(`${g} ${s}`); return c ? { n: Number(c.dataset.qty), max: Number(c.dataset.qtyMax) } : null }, G, sel) as Promise<{ n: number; max: number } | null>
  const typeQty = (G: string, n: number, sel = '[data-shop-card] [data-qty-counter="buy"]') => p.evaluate((g, s, v) => {
    const i = document.querySelector<HTMLInputElement>(`${g} ${s} [data-qty-input]`); if (!i) return false
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, String(v)); i.dispatchEvent(new Event('input', { bubbles: true })); return true }, G, sel, n)
  const btn = (G: string, sel: string) => p.evaluate((g, s) => { const b = document.querySelector<HTMLButtonElement>(`${g} ${s}`); if (!b || b.disabled) return false; b.click(); return true }, G, sel)
  const arrow = (G: string, sel: string) => p.evaluate((g, s) => { const b = document.querySelector<HTMLButtonElement>(`${g} ${s}`); if (!b || b.disabled) return false
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); return true }, G, sel)
  const oldButtons = (G: string) => p.evaluate(g => { const root = document.querySelector(g); if (!root) return ['no grid']
    return [...root.querySelectorAll('[data-shop-buy], [data-shop-sell="all"], button')].map(b => (b.textContent ?? '').trim()).filter(t => /^(Buy|Sell) ?[×x]?\d+$|^Sell all|^All$|^×?5$|^×?10$/.test(t)) }, G) as Promise<string[]>
  const cartState = (G: string) => p.evaluate(g => { const c = document.querySelector<HTMLElement>(`${g} [data-cart]`); return c ? { lines: [...c.querySelectorAll<HTMLElement>('[data-cart-line]')].map(l => `${l.dataset.cartLine}:${l.dataset.cartN}`), total: Number(c.dataset.cartTotal ?? 0), n: Number(c.dataset.cart) } : null }, G) as Promise<{ lines: string[]; total: number; n: number } | null>
  const msg = (G: string) => p.evaluate(g => document.querySelector(`${g} [data-shop-msg]`)?.textContent ?? '', G) as Promise<string>

  // ── the Wilds: the camp ──
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 240000 }); await sleep(2000)
  { const s = BURR_CAMP, tx = Math.floor((s.x + 500) / 1000), tz = Math.floor((s.z + 500) / 1000), t = tiles.find(x => x.tx === tx && x.ty === tz)!
    for (let i = 0; i < 40 && (await p.evaluate(() => (window as any).__ather.zone())) !== 'wilds'; i++) {
      await p.evaluate((T, x, z) => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'm381-check', tile: T, x, y: 0, z, biome: 2, made: 0 } }), t.name, s.x - tx * 1000, s.z - tz * 1000)
      await sleep(4000)
    }
    await sleep(8000) }
  const standAt = async (s: Settlement) => {
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z), BURR_CAMP.x, BURR_CAMP.z); await sleep(2500)
    const sp = stallSpot(s), fx = Math.sin(sp.yaw), fz = Math.cos(sp.yaw)
    await p.evaluate((x, z, y) => { const g = (window as any).__ather; g.tp(x, z, y); g.look(y, -Math.atan2(1.1, 2.2)) }, sp.x + fx * 2.2, sp.z + fz * 2.2, Math.atan2(fx, fz)); await sleep(1500)
  }
  await standAt(S0)
  if (!(await p.evaluate(() => !!document.pointerLockElement))) { await p.mouse.click(200, 420); await sleep(600) }
  ok(await poll(async () => (await p.evaluate(() => (window as any).__ather?.near?.()?.s?.id ?? null)) === S0.id, 15000), 'T0. E aims at stall 0')
  await p.keyboard.press('KeyE')
  ok(await poll(async () => !!(await p.$('[data-talk-choices]')), 15000), 'T1. E opens the stall talk')
  ok(await pick(BURR_LABEL.look), 'T2. Have a look'); await sleep(900)
  const G = '[data-camp-stall-grid]'
  ok(await tile(G, KA), `C0. picked ${KA}`); await sleep(400)
  const c0 = await counter(G)
  ok(!!c0 && !!(await p.$(`${G} [data-cart-add]`)) && !!(await p.$(`${G} [data-qty-max-btn]`)) && !!(await p.$(`${G} [data-qty-dec]`)) && !!(await p.$(`${G} [data-qty-inc]`)), `C1. the card has ◀ n ▶, Max and Add to basket (${JSON.stringify(c0)})`)
  { const old = await oldButtons(G); ok(old.length === 0, `C1b. no Buy 1 / Buy 5 / Sell all at the stall (${JSON.stringify(old)})`) }
  const affordA = Math.floor(DEWLS / PA.price)
  await typeQty(G, 9999); await sleep(300)
  { const c = await counter(G); ok(c?.max === affordA && c.n === affordA, `C2. typed 9999 clamps to MAX = ${affordA} dewls' worth (${JSON.stringify(c)})`) }
  await typeQty(G, 1); await sleep(200); await btn(G, '[data-qty-max-btn]'); await sleep(300)
  { const c = await counter(G); ok(c?.n === affordA, `C3. Max sets the counter to MAX (${JSON.stringify(c)})`) }
  await typeQty(G, 1); await sleep(200); ok(await arrow(G, '[data-shop-card] [data-qty-inc]'), 'C4a. ▶'); await sleep(300)
  { const c = await counter(G); ok(c?.n === QA, `C4. ▶ steps 1 -> ${QA} (${JSON.stringify(c)})`) }
  ok(await btn(G, '[data-cart-add] button'), `K0a. ${KA} ×${QA} added`); await sleep(400)
  ok(await tile(G, KB), `K0b. picked ${KB}`); await sleep(400)
  { const c = await counter(G); ok(c?.max === Math.floor((DEWLS - PA.price * QA) / PB.price), `K0c. MAX for ${KB} counts the cart already held (${JSON.stringify(c)})`) }
  await typeQty(G, QB); await sleep(300)
  ok(await btn(G, '[data-cart-add] button'), `K0d. ${KB} ×${QB} added`); await sleep(400)
  const total = PA.price * QA + PB.price * QB
  { const c = await cartState(G); ok(c?.n === 2 && c.lines.join() === `${KA}:${QA},${KB}:${QB}` && c.total === total, `K1. the cart: 2 lines, total ${total} (${JSON.stringify(c)})`) }
  await p.screenshot({ path: `${out}/camp-cart-1280.jpg`, type: 'jpeg', quality: 70 })
  // over budget: push B's line one up, check out: nothing moves
  const d0 = await countIn('dewl'), a0 = await countIn(PA.product.id), b0 = await countIn(PB.product.id)
  ok(await arrow(G, `[data-cart-line="${KB}"] [data-qty-inc]`), 'K2a. the cart line ▶ (over budget)'); await sleep(300)
  { const c = await cartState(G); ok(c?.total === total + PB.price && c.total > DEWLS, `K2b. the cart is over the purse (${JSON.stringify(c)}, purse ${DEWLS})`) }
  ok(await btn(G, '[data-checkout] button'), 'K2c. Pay pressed'); await sleep(800)
  { const m = await msg(G), d = await countIn('dewl'), a = await countIn(PA.product.id), b = await countIn(PB.product.id)
    ok(w1ok(m, 'dewls') && d === d0 && a === a0 && b === b0 && (await cartState(G))?.n === 2, `K2. over budget refused, NOTHING moved (msg "${m}", dewls ${d0}->${d}, ${a0}->${a}, ${b0}->${b})`) }
  await arrow(G, `[data-cart-line="${KB}"] [data-qty-dec]`); await sleep(300)
  ok(await btn(G, '[data-checkout] button'), 'K3a. Pay pressed'); await sleep(300)
  ok(await poll(async () => (await countIn('dewl')) === d0 - total && (await countIn(PA.product.id)) === a0 + QA * PA.product.n && (await countIn(PB.product.id)) === b0 + QB * PB.product.n, 8000),
    `K3. checkout moved exactly ${total} dewls -> ${QA * PA.product.n} ${PA.product.id} + ${QB * PB.product.n} ${PB.product.id} (dewls ${await countIn('dewl')})`)
  ok((await cartState(G))?.n === 0, 'K4. the cart is empty after checkout')

  // ── the Nyx: Rune Hold's Smokehouse (a framed Marks shop) ──
  await p.evaluate((m: number) => localStorage.setItem('ather:trade:trial-ledger', JSON.stringify({ ...(JSON.parse(localStorage.getItem('ather:trade:trial-ledger') ?? 'null') ?? { scale: 2, deeds: 0, active: null, owned: { core: 0, trim: 0, rune: 0 } }), marks: m })), M)
  await p.goto(`${url}/shimmer/open/continent?hour=12`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__drive?.state && !!(window as any).__market, { timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  await sleep(3000); await p.mouse.click(640, 380).catch(() => {}); await sleep(500)
  for (let k = 0; k < 5 && /Press any key to drive/.test(await p.evaluate(() => document.body.innerText)); k++) { await p.keyboard.press('ShiftLeft'); await sleep(1200) }
  // M446 s5c: m448s3's stand: 12 m out to load, then 1.2 m out from the door along building -> door, looking AT the door's middle
  { const d = smoke, ox = d.at.x - d.b.x, oz = d.at.z - d.b.z, ol = Math.hypot(ox, oz) || 1, yaw = Math.atan2(ox, oz)   // m448s3's yawTo(-ox, -oz): face the building
    await p.evaluate((x, z, y) => (window as any).__drive.footTp(x, z, y, -0.06), d.at.x + (ox / ol) * 12, d.at.z + (oz / ol) * 12, yaw); await sleep(3500)
    const sx = d.at.x + (ox / ol) * 1.2, sz = d.at.z + (oz / ol) * 1.2, eye = R.heightAt(sx, sz) + 1.6
    await p.evaluate((x, z, y, pt) => (window as any).__drive.footTp(x, z, y, pt), sx, sz, yaw, Math.max(-0.6, Math.min(0.3, Math.atan2(d.at.y + 1.1 - eye, 1.8))))
    ok(await poll(async () => await p.evaluate(() => (window as any).__market.reach()) === smoke.key, 30000), `S0. the Smokehouse door is in reach (${await p.evaluate(() => (window as any).__market.reach())})`) }
  await p.keyboard.press('KeyE')
  const H = '[data-shop-grid="smokehouse"]'
  ok(await poll(async () => !!(await p.$(H)), 15000), 'S0b. E opens the Smokehouse grid')
  const marks = () => p.evaluate(() => JSON.parse(localStorage.getItem('ather:trade:trial-ledger') ?? 'null')?.marks ?? -1) as Promise<number>
  await tile(H, SA.id); await sleep(400)
  { const old = await oldButtons(H); ok(old.length === 0 && !!(await p.$(`${H} [data-qty-counter="buy"]`)), `S1. no Buy 1 / Buy 5 / All at the Smokehouse; the counter is there (${JSON.stringify(old)})`) }
  await typeQty(H, 2); await sleep(300); await btn(H, '[data-cart-add] button'); await sleep(400)
  await tile(H, SB.id); await sleep(400); await typeQty(H, 1); await sleep(300); await btn(H, '[data-cart-add] button'); await sleep(400)
  const m0 = await marks(), sa0 = await countIn(SA.id), sb0 = await countIn(SB.id)
  await arrow(H, `[data-cart-line="${SA.id}"] [data-qty-inc]`); await sleep(300)
  await btn(H, '[data-checkout] button'); await sleep(800)
  { const m = await msg(H); ok(w1ok(m, 'Marks') && (await marks()) === m0 && (await countIn(SA.id)) === sa0 && (await countIn(SB.id)) === sb0, `S2. over-budget cart refused, purse + bag untouched ("${m}", marks ${m0}->${await marks()})`) }
  await arrow(H, `[data-cart-line="${SA.id}"] [data-qty-dec]`); await sleep(300)
  await btn(H, '[data-checkout] button')
  ok(await poll(async () => (await marks()) === m0 - SA.price * 2 - SB.price && (await countIn(SA.id)) === sa0 + 2 * SA.n && (await countIn(SB.id)) === sb0 + SB.n, 8000),
    `S3. checkout: −${SA.price * 2 + SB.price} Marks, +${2 * SA.n} ${SA.id}, +${SB.n} ${SB.id} (marks ${await marks()})`)
  ok(errs.length === 0, `Z. page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
