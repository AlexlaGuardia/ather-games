// BETA M382 THE REST STOP on prod at 1280x800 (desktop). EliteDesk: tools/edesk-check.sh scripts/m382-rest-stop-check.mts [--url ...] [--out ...]
// Ruled athernyx ca55677: every Burrfolk stall = a STANDING potion shelf (same everywhere) + a few BONUS wares by the settlement's
// trade; dewls only; never buys back. A FRESH keeper (no owner key), dewls seeded, at two settlements of DIFFERENT trades:
//   T  the stall grid's tiles = exactly the stall's stock (bonus table of its trade + the shelf [+ one folk row])
//   H  the whole shelf is there · B  its trade's bonus wares are there
//   $  buying one bonus ware moves exactly its price in dewls and the ware into the bag; a shelf potion too (at the 2nd)
//   N  no Sell control anywhere at the stall · Z  0 page errors
// RED before M382: settlement stalls sold 1-2 trade rows, no shelf (H/B/T fail).
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
import { folkOf } from '../src/app/shimmer/open/ather/settlement-folk'
import { burrfolkOf, stallSpot, WARES, BURR_LABEL, SHELF, TRADE_BONUS, settlementTrade } from '../src/app/shimmer/open/ather/burrfolk'
import type { Network, Settlement } from '../src/app/shimmer/open/ather/network'
import { INV_KEY } from '../src/app/shimmer/open/shared/inventory'
import { cartBuy } from './lib/shop-cart.mts'
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m382')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const net = JSON.parse(readFileSync(WILDS_DIR + 'network-s1.json', 'utf8')) as Network
const tiles = (JSON.parse(readFileSync(WILDS_DIR + 'tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number }[] }).tiles
const PICKS = ['s1-10', 's1-0'].map(id => net.settlements.find(x => x.id === id)!)
const DEWLS = 400
for (const s of PICKS) console.log(`  ${s.id} ${s.name} (${s.biome}): trade ${settlementTrade(s)} · stock ${burrfolkOf(s, net.season, folkOf(s, net.season))!.stock.join('+')}`)
if (settlementTrade(PICKS[0]) === settlementTrade(PICKS[1])) { console.log('FAIL: the two picks share a trade'); process.exit(1) }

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
  await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 240000 }); await sleep(5000)
  await p.evaluate((k, n) => { const inv = JSON.parse(localStorage.getItem(k) ?? 'null') ?? { v: 1, slots: Array(32).fill(null) }; const i = inv.slots.findIndex((x: unknown) => !x); inv.slots[i] = { id: 'dewl', n }; localStorage.setItem(k, JSON.stringify(inv)) }, INV_KEY, DEWLS)
  const countIn = (id: string) => p.evaluate((k, i) => ((JSON.parse(localStorage.getItem(k) ?? 'null')?.slots ?? []) as ({ id: string; n: number } | null)[]).reduce((a, x) => a + (x?.id === i ? x.n : 0), 0), INV_KEY, id) as Promise<number>
  const village = () => p.evaluate(() => { const k = Object.keys(localStorage).find(x => x.endsWith('open.village.v1')); return JSON.stringify((JSON.parse(k ? localStorage.getItem(k) ?? 'null' : 'null')?.moglins ?? []).map((m: { id: string }) => m.id)) })
  const hudHas = (t: string, ms = 5000) => poll(async () => (await p.evaluate(() => document.body.innerText)).includes(t), ms)
  const bubble = () => p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]'); if (!b) return null; const sc = b.querySelector('[data-talk-scene]')?.textContent ?? ''; return { line: (b.firstElementChild?.textContent ?? '').slice(sc.length), name: b.querySelector('[data-talk-name]')?.textContent ?? '' } }) as Promise<{ line: string; name: string } | null>
  const opts = () => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-talk-option]')].map(e => (e.textContent ?? '').replace(/^›/, '').replace(/short$/i, '').trim())) as Promise<string[]>
  const pick = (label: string) => p.evaluate(l => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => (e.textContent ?? '').replace(/^›/, '').replace(/short$/i, '').trim() === l); b?.click(); return !!b }, label)
  const wareTiles = () => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-camp-stall-grid] [data-shop-tile]')].map(e => e.dataset.shopTile ?? '')) as Promise<string[]>
  const buyTile = async (k: string) => { if (!(await p.evaluate(id => { const t = document.querySelector<HTMLElement>(`[data-camp-stall-grid] [data-shop-tile="${id}"]`); t?.click(); return !!t }, k))) return false
    await sleep(400); return cartBuy(p, '[data-camp-stall-grid]') }   // M316: tile -> card -> Buy x1
  const stalls = () => p.evaluate(() => (window as any).__folk?.stalls?.() ?? {}) as Promise<Record<string, { id: string; name: string; x: number; z: number }>>
  async function enterWilds(s: Settlement) {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 240000 }); await sleep(2000)
    const tx = Math.floor((s.x + 500) / 1000), tz = Math.floor((s.z + 500) / 1000), tile = tiles.find(t => t.tx === tx && t.ty === tz)!
    for (let i = 0; i < 40 && (await p.evaluate(() => (window as any).__ather.zone())) !== 'wilds'; i++) {
      await p.evaluate((T, x, z) => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'm382-check', tile: T, x, y: 0, z, biome: 2, made: 0 } }), tile.name, s.x - tx * 1000, s.z - tz * 1000)
      await sleep(4000)
    }
    await sleep(8000)
  }
  async function toStall(s: Settlement) {
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z), s.x, s.z); await sleep(4000)
    await poll(async () => !!(await stalls())[s.id], 30000)
    await p.mouse.click(200, 420); await sleep(800)
    const sp = stallSpot(s), fx = Math.sin(sp.yaw), fz = Math.cos(sp.yaw)   // stand 2.2 m in front of the plank, facing it
    await p.evaluate((x, z, y) => { const g = (window as any).__ather; g.tp(x, z, y); g.look(y, -Math.atan2(1.1, 2.2)) }, sp.x + fx * 2.2, sp.z + fz * 2.2, Math.atan2(fx, fz)); await sleep(1500)   // camera yaw looks along -(sin, cos): this faces the stall
    await p.keyboard.press('KeyE'); await p.mouse.move(5, 5)
    return poll(async () => !!(await p.$('[data-talk-choices]')), 15000)
  }

  await enterWilds(PICKS[0])
  for (const [i, s] of PICKS.entries()) {
    const b = burrfolkOf(s, net.season, folkOf(s, net.season))!, t = settlementTrade(s), bonus = TRADE_BONUS[t]
    if (i > 0) { await pick('See you soon.'); await sleep(800); await enterWilds(s) }   // a fresh arrival (a long tp leaves the far ground + folk unstreamed: m112 check)
    ok(await toStall(s), `${s.name}: E at the stall opens the talk`)
    ok(await pick(BURR_LABEL.look), `${s.name}: Have a look`); await sleep(1000)
    const shown = await wareTiles()
    ok(shown.length === b.stock.length && b.stock.every(k => shown.includes(k)), `T ${s.name} (${t}): the grid = the stall's stock (${shown.join(',')})`)
    ok(SHELF.every(k => shown.includes(k)), `H ${s.name}: the whole shelf (${SHELF.join(',')})`)
    ok(bonus.every(k => shown.includes(k)), `B ${s.name}: the ${t} bonus wares (${bonus.join(',')})`)
    ok(!(await p.evaluate(() => [...document.querySelectorAll('[data-camp-stall-grid] button, [data-talk-option]')].some(e => /sell/i.test(e.textContent ?? '')))), `N ${s.name}: no Sell control at the stall`)
    await p.screenshot({ path: `${out}/${s.id}-stall-1280.jpg`, type: 'jpeg', quality: 72 })
    for (const k of i === 0 ? [bonus[0]] : [bonus[1], SHELF[1]]) {
      const w = WARES[k], d0 = await countIn('dewl'), n0 = await countIn(w.product.id)
      ok(await buyTile(k), `${s.name}: bought ${k}`)
      ok(await poll(async () => (await countIn('dewl')) === d0 - w.price && (await countIn(w.product.id)) === n0 + w.product.n, 8000),
        `$ ${s.name}: ${k} moved exactly ${w.price} dewls (${d0} -> ${await countIn('dewl')}) and ${w.product.id} ${n0} -> ${await countIn(w.product.id)}`)
      await sleep(600)
    }
  }
  ok(errs.length === 0, `Z. page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
