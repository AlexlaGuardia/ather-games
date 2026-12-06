// M152 LIVE (Alex 11-29: "Turn them on" + "City shops, above Lance"): a NON-OWNER test keeper (fresh context, never Alex's save; POSTs
// stubbed so nothing reaches the server) with 6000 Marks walks to the CITADEL gun shop door, E opens the panel, the Twins are on the rack
// at 5500 (the dearest), bought (Marks 6000 -> 500, owned). Then the Wilds: the Character tab equips them in the SECONDARY slot, R draws
// (R again swaps to the secondary), the trigger is held: the two-gun first-person rig is drawn (__fpGun.twins), rounds ALTERNATE guns
// (__fpGun.hands: l r l r, never two of one hand), the clip of 4 empties into the 2.8 s reload and comes back full. 0 page errors.
// Desktop 1280x760 (mouse) and phone 390x844 (the fire button).
//   npx tsx scripts/m152-twins-live-check.mts [--url https://ather.games] [--out docs/looks/m152-live-2026-11-29] [--phone|--desk]
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { doorsCached } from '../src/app/shimmer/open/business/doors'
import { shopDoorPoint } from '../src/app/shimmer/open/towns/shop-door'
import { GUN_PRICES } from '../src/app/shimmer/open/business/gun-shop'
import { LEDGER_SCALE } from '../src/app/shimmer/open/economy/prices'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m152-live-2026-11-29')
const legs = false /* M305 desktop only: the --phone leg is retired */ ? [true] : true /* M305 desktop only (was process.argv.includes('--desk')) */ ? [false] : [false, true]
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(250) } return false }
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
const TOWN = 'citadel', door = doorsCached(R, TOWN).find(d => d.key === `front:gunshop:${TOWN}`)
if (!door) { console.log(`FAIL: no gun shop door in ${TOWN}`); process.exit(1) }
const PRICE = GUN_PRICES.twins, SEED = 6000
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }
const LO = { v: 1, guns: ['charred-rifle', 'repeater'], primary: 'charred-rifle', secondary: 'repeater', kael: true, vessels: [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: null }, { id: 'starter-glove', kind: 'glove', label: 'Glove', word: null }], tactical: 'starter-bracelet', signature: 'starter-glove' }
const LEDGER = { marks: SEED, scale: LEDGER_SCALE, deeds: 0, active: null, owned: { core: 0, trim: 0, rune: 0 } }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const errs: string[] = []
const loadout = (p: Page) => p.evaluate(() => JSON.parse(localStorage.getItem('open.loadout.v1') ?? '{}'))
async function leg(phone: boolean) {
  const L = phone ? 'phone' : 'desk'
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport(phone ? { width: 390, height: 844 } : { width: 1280, height: 760 })
  p.on('pageerror', e => errs.push(`${L}: ${String(e).slice(0, 200)}`)); await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: any) => {
    const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
    if (sessionStorage.getItem('m152')) return; sessionStorage.setItem('m152', '1'); localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify(s.tut)); localStorage.setItem('open.loadout.v1', JSON.stringify(s.lo)); localStorage.setItem('ather:trade:trial-ledger', JSON.stringify(s.ledger))
  }, { tut: TUT, lo: LO, ledger: LEDGER })
  // 1 · the citadel gun shop
  await p.goto(`${url}/shimmer/open/continent?hour=12`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__drive?.state && !!(window as any).__market, { timeout: 240000 }); await sleep(2000)
  if (phone) await dismissStartCard(p).catch(() => false)
  await p.keyboard.press('KeyW'); await sleep(500)
  const b = door!.b, at = shopDoorPoint(b), fx = Math.cos(b.yaw), fz = Math.sin(b.yaw), yaw = Math.atan2(fx, fz)
  await p.evaluate((x, z) => (window as any).__drive.tp(x + 30, z + 30, 0, 0), door!.at.x, door!.at.z); await sleep(6000)
  await p.evaluate((x, z, y) => (window as any).__drive.footTp(x, z, y, -0.08), at.x + fx * 0.8, at.z + fz * 0.8, yaw); await sleep(5000)
  ok(await poll(async () => await p.evaluate(() => (window as any).__market.reach()) === `front:gunshop:${TOWN}`), `${L}: the ${TOWN} gun shop door is in reach`)
  await p.keyboard.press('KeyE')
  ok(await poll(async () => !!(await p.$('[data-panel="gun-shop"]')), 15000), `${L}: E opens the gun shop`)
  const rows = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-panel="gun-shop"] [data-gun]')].map(e => e.dataset.gun))
  ok(rows.includes('twins') && rows.at(-1) === 'twins', `${L}: the Twins on the rack, the dearest (${rows.join(',')})`)
  const row = await p.evaluate(() => document.querySelector('[data-panel="gun-shop"] [data-gun="twins"]')?.textContent ?? '')
  ok(/DB2 Twins/.test(row) && /5,500 Marks/.test(row), `${L}: the tile reads "${row}"`)   // M316: the tile = name + price; Sidearm is read off the card below
  await p.evaluate(() => document.querySelector('[data-panel="gun-shop"] [data-gun="twins"]')?.scrollIntoView({ block: 'center' })); await sleep(300)
  await p.screenshot({ path: `${out}/${L}-1-shop.png` })
  await p.evaluate((s: string) => document.querySelector<HTMLElement>(`[data-shop-tile="${s}"]`)?.click(), 'twins'); await sleep(400)   // M316: a tile opens its card (the buy lives on the card)
  const card = await p.evaluate(() => document.querySelector('[data-shop-card]')?.textContent ?? '')
  ok(/Sidearm/.test(card), `${L}: the card says Sidearm ("${card.slice(0, 120)}")`)
  const bought = await p.evaluate(() => { const bt = document.querySelector<HTMLButtonElement>('[data-panel="gun-shop"] [data-buy="twins"] button'); if (!bt || bt.disabled) return false; bt.click(); return true })
  await sleep(1200)
  const led = await p.evaluate(() => JSON.parse(localStorage.getItem('ather:trade:trial-ledger') ?? '{}')), lo1 = await loadout(p)
  ok(bought && led.marks === SEED - PRICE && lo1.guns?.includes('twins'), `${L}: bought: Marks ${SEED} -> ${led.marks} (price ${PRICE}), owned ${lo1.guns}`)
  const again = await p.evaluate(() => document.querySelector('[data-panel="gun-shop"] [data-buy="twins"] button')?.textContent ?? null)
  ok(again === 'Yours', `${L}: the button now reads ${again}`)
  await p.screenshot({ path: `${out}/${L}-2-bought.png` })
  // 2 · the Wilds: the Character tab, the secondary slot
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__ather?.combat && !!(window as any).__fpGun, { timeout: 240000 }); await sleep(4000)
  if (phone) { await dismissStartCard(p).catch(() => false); await p.touchscreen.tap(195, 500).catch(() => {}) } else await dismissStartCard(p).catch(async () => { await p.mouse.click(640, 300) })
  await sleep(1200)
  await p.keyboard.press('KeyP'); await sleep(1200)
  ok(await poll(async () => !!(await p.$('[data-slot-id="secondary"]')), 15000), `${L}: the Character tab is open`)
  await p.click('[data-slot-id="secondary"] > button'); await sleep(600)
  const offered = await p.$$eval('[data-slot-id="secondary"] [data-option]', es => es.map(e => e.getAttribute('data-option')).join())
  ok(offered.split(',').includes('twins'), `${L}: the secondary offers the Twins (${offered})`)
  await p.click('[data-slot-id="secondary"] [data-option="twins"]'); await sleep(800)
  const lo2 = await loadout(p)
  ok(lo2.primary === 'charred-rifle' && lo2.secondary === 'twins', `${L}: equipped: ${lo2.primary}/${lo2.secondary}`)
  await p.screenshot({ path: `${out}/${L}-3-character.png` })
  await p.keyboard.press('Escape'); await sleep(900)
  // Escape let the pointer go (and the world pauses, the combat clock with it): a real player clicks back in (no gun drawn yet).
  // Chrome refuses a re-lock for ~1 s after an exit, so wait, then click until the lock holds.
  if (!phone) { await sleep(2000); for (let i = 0; i < 4 && !(await p.evaluate(() => !!document.pointerLockElement)); i++) { await p.mouse.click(640, 300); await sleep(1200) } }
  const clock0 = await p.evaluate(() => (window as any).__ather.combat().clock)
  ok(await poll(async () => await p.evaluate((c0) => (window as any).__ather.combat().clock > c0 + 0.2, clock0), 30000), `${L}: the world runs again (combat clock moving)`)
  // 3 · draw the secondary (R draws the primary, R again swaps)
  const gunId = () => p.evaluate(() => (window as any).__ather.combat()?.gun?.id ?? null)
  for (let i = 0; i < 3 && (await gunId()) !== 'twins'; i++) { await p.keyboard.down('KeyR'); await sleep(80); await p.keyboard.up('KeyR'); await sleep(1500) }
  ok(await poll(async () => (await gunId()) === 'twins', 10000), `${L}: the Twins in hand (${await gunId()})`)
  ok(await poll(async () => { const k = await p.evaluate(() => (window as any).__fpGun?.key?.() ?? ''); return k.startsWith('twins') }, 10000) && !!(await p.evaluate(() => (window as any).__fpGun?.twins?.())), `${L}: the two-gun rig is drawn (key ${await p.evaluate(() => (window as any).__fpGun?.key?.())})`)
  await p.screenshot({ path: `${out}/${L}-4-drawn.png` })
  // 4 · hold the trigger: alternate fire, the clip empties into the reload
  await p.evaluate(() => { const c = (window as any).__ather.combat(); c.keeper.hp = c.keeper.maxHp; c.keeper.ammo = c.gun.clip; c.keeper.reloading = 0 })
  const h0 = await p.evaluate(() => (window as any).__fpGun.hands())
  const fireAt = phone ? await p.evaluate(() => { const r = document.querySelector('[data-touch="fire"]')?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null }) : { x: 640, y: 380 }
  ok(!!fireAt, `${L}: a fire control (${phone ? 'the fire button' : 'the mouse'})`)
  const cdp = await p.createCDPSession()
  const press = () => phone ? cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [fireAt!] }) : p.mouse.down(), lift = () => phone ? cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : p.mouse.up()
  const tr = () => p.evaluate(() => { const c = (window as any).__ather.combat(); return { ammo: c.keeper.ammo, rel: Math.round(c.keeper.reloading * 100) / 100, clip: c.gun.clip, id: c.gun.id, since: Math.round(c.keeper.sinceShot * 100) / 100, down: c.keeper.wasDown, clock: Math.round(c.clock * 10) / 10, cd: c.gun.fireCd } })
  const trace: unknown[] = []
  await press()
  const emptied = await poll(async () => { const t = await tr(); if (trace.length < 12) trace.push(t); return t.ammo === 0 || t.rel > 0 }, 240000)   // combat time can run far behind wall time in a headless browser (dt clamped)
  if (!emptied) console.log('  trace', JSON.stringify(trace))
  await sleep(120); await p.screenshot({ path: `${out}/${L}-5-fire.png` })
  await lift()
  const tw = await p.evaluate(() => (window as any).__fpGun.twins())
  const hands = (await p.evaluate(() => (window as any).__fpGun.hands())).slice(h0.length)
  ok(emptied, `${L}: held, the clip of 4 empties into the reload`)
  ok(hands.length >= 4 && hands.startsWith('lrlr') && !/ll|rr|-/.test(hands), `${L}: rounds alternate guns, left first (${hands})`)
  ok(!!tw && tw.at.left > 0 && tw.at.right > 0, `${L}: each gun kicked on its own round (at L ${Math.round(tw?.at?.left ?? 0)}, R ${Math.round(tw?.at?.right ?? 0)})`)
  ok(await poll(async () => { const t = await tr(); return t.rel === 0 && t.ammo === t.clip }, 120000), `${L}: the reload brings both guns back full (${JSON.stringify(await tr())})`)
  await p.close()
}
try { for (const phone of legs) await leg(phone) } catch (e) { ok(false, String(e).slice(0, 300)) }
ok(errs.length === 0, `page errors: ${errs.slice(0, 4).join(' | ') || 0}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
