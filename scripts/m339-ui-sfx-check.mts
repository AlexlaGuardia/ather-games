// ── M339 ALEX'S YAY'D UI SOUNDS, PLAYED (11-30 night picks, 0f97e5ee) ─────────────────────────────────────────────────
// Drives each action with real input and counts window.__sfx.played() (shared/sfx.ts: a yay id that ran) per id.
// A. Continent (the Darter page): any key = start-card-tap; I = bag-open, a slot click = bag-item-pick, another = bag-item-drop,
//    J = journal-page, J again = bag-close; P + Change look: a chip = creator-pick, Looks good = creator-confirm; M = map-open,
//    the wheel = silent (map-zoom muted 12-01: asked, not played), M = map-close; a HUD info line = toast, 'Your bag is full.' = bag-full (not toast); the Rune Hold
//    smithy: E = shop-open, a buy = shop-buy, a buy with no room = shop-deny.
// B. The garden page (the Wilds via ?waymark=greg, as sfx-check): 2 = hotbar-select; I / I = bag-open / bag-close and the
//    generic ui-panel-open / -close did NOT also play; a bag slot click = bag-item-pick and NOT ui-tap; M = map-open with no
//    ui-panel-open, the wheel = silent (map-zoom muted), Escape = map-close with no ui-panel-close.
// SETUP (stated): a fresh guest; the trial purse 20,000 Marks; a bag of 30 one-bait stacks + 12 waymarks (one free slot).
// Hooks: __drive.tp / footTp (movement), __hudSay (the line is the input under test: the HUD's line -> sound), reads only.
// Not driven here (unit-tested in shared/ui-sounds.test.ts): shop-sell, bag-equip, chord-invite-in, quest-done, menu-move (pad).
// ★ RENDERS THE WILDS: run on the EliteDesk only (tools/edesk-check.sh scripts/m339-ui-sfx-check.mts).
//   npx tsx scripts/m339-ui-sfx-check.mts [--url https://ather.games] [--leg a|b|all]
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { cachedPlan } from '../src/app/shimmer/open/foot-solids'
import { shopDoorPoint } from '../src/app/shimmer/open/towns/shop-door'
import { cartBuy, cartAdd, cartCheckout } from './lib/shop-cart.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), leg = flag('--leg', 'all')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })

const kit = (p: Page) => {
  const P = () => p.evaluate(() => (window as any).__sfx?.played?.() ?? {}) as Promise<Record<string, number>>
  const n = async (id: string) => (await P())[id] ?? 0
  /** asked = the call reached sfx.play (any status); played = it sounded (yay only) */
  const asked = async (id: string) => (await p.evaluate(() => (window as any).__sfx?.asked?.() ?? {}) as Record<string, number>)[id] ?? 0
  /** Alex 12-01 muted map-zoom (sounds.json nay): the wheel still zooms + still asks for it, and nothing sounds */
  const mutedWheel = async (id: string, sel: string) => { const a = await asked(id), b = await n(id); await wheelOn(sel); const reached = await poll(async () => (await asked(id)) > a, 8000); await sleep(1500); return reached && (await n(id)) === b }
  const poll = async (fn: () => Promise<boolean>, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(150) } return false }
  /** run act, then wait for id to go up; returns whether it did */
  const heard = async (id: string, act: () => Promise<unknown>, ms = 8000) => { const b = await n(id); await act(); return poll(async () => (await n(id)) > b, ms) }
  const click = async (sel: string) => { const b = await p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (b) await p.mouse.click(b.x, b.y); return !!b }
  const wheelOn = async (sel: string) => { const b = await p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (!b) return false; await p.mouse.move(b.x, b.y); await p.mouse.wheel({ deltaY: -240 }); return true }
  return { P, n, poll, heard, click, wheelOn, mutedWheel }
}
const page = async (setup: () => void) => {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(setup)
  return { p, errs }
}
const seed = () => {
  if (sessionStorage.getItem('m339')) return; sessionStorage.setItem('m339', '1')
  localStorage.setItem('ather:shimmer:birthRune', 'star')
  localStorage.setItem('ather:trade:trial-ledger', JSON.stringify({ marks: 20_000, scale: 2, deeds: 0, active: null, owned: { core: 0, trim: 0, rune: 0 } }))
  const slots: unknown[] = Array(32).fill(null); slots[0] = { id: 'waymark', n: 12 }; for (let i = 1; i <= 30; i++) slots[i] = { id: 'bait', n: 1 }
  localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
}

try {
  if (leg === 'a' || leg === 'all') {
    console.log('── A. continent')
    const { p, errs } = await page(seed), k = kit(p)
    await p.goto(`${url}/shimmer/open/continent?hour=14`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__drive?.state && !!(window as any).__market && !!(window as any).__sfx, { timeout: 240000 }); await sleep(2500)
    ok(await k.heard('start-card-tap', () => p.keyboard.press('KeyW')), 'any key on the start card: start-card-tap')
    await sleep(800)
    ok(await k.heard('toast', () => p.evaluate(() => (window as any).__hudSay('m339 toast line', 'info'))), 'a HUD info line: toast')
    const t0 = await k.n('toast')
    ok(await k.heard('bag-full', () => p.evaluate(() => (window as any).__hudSay('Your bag is full.', 'info'))), "'Your bag is full.': bag-full")
    ok((await k.n('toast')) === t0, "  ...and not the toast as well")
    ok(await k.heard('bag-open', () => p.keyboard.press('KeyI')), 'I: bag-open')
    await sleep(600)
    ok(await k.heard('bag-item-pick', () => k.click('[data-slot="1"]')), 'click a stack: bag-item-pick')
    ok(await k.heard('bag-item-drop', () => k.click('[data-slot="31"]')), 'click an empty slot: bag-item-drop')
    ok(await k.heard('journal-page', () => p.keyboard.press('KeyJ')), 'J (pack on the Journal): journal-page')
    ok(await k.heard('bag-close', () => p.keyboard.press('KeyJ')), 'J again closes the pack: bag-close')
    await sleep(500)
    await p.keyboard.press('KeyP'); await sleep(800)
    if (await k.click('[data-change-look]')) {
      await sleep(1200)
      ok(await k.heard('creator-pick', () => k.click('[data-panel="keeper-creator"] [data-opt="1"]')), 'creator: a colour: creator-pick')
      ok(await k.heard('creator-confirm', () => k.click('[data-creator-done]')), "creator: 'Looks good': creator-confirm")
    } else ok(false, 'Character tab: Change look button')
    await p.keyboard.press('KeyP'); await sleep(600)
    ok(await k.heard('map-open', () => p.keyboard.press('KeyM'), 15000), 'M: map-open')
    await sleep(1500)
    ok(await k.mutedWheel('map-zoom', '[data-panzoom]'), 'the wheel on the map zooms and plays NOTHING (map-zoom muted, Alex 12-01)')
    ok(await k.heard('map-close', () => p.keyboard.press('KeyM'), 10000), 'M again: map-close')
    await sleep(800)
    // the Rune Hold smithy (decor-shop-check's walk)
    const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
    const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
    const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
    const b = cachedPlan(R, meta.places.findIndex(q => q.id === 'rune-hold')).buildings.find(x => x.front === 'smithy')!
    const at = shopDoorPoint(b), fx = Math.cos(b.yaw), fz = Math.sin(b.yaw), yaw = Math.atan2(fx, fz)
    await p.evaluate((x, z) => (window as any).__drive.tp(x + 30, z + 30, 0, 0), at.x, at.z); await sleep(6000)
    await p.evaluate((x, z, y) => (window as any).__drive.footTp(x, z, y, -0.1), at.x + fx * 5, at.z + fz * 5, yaw); await sleep(5000)
    await p.evaluate((x, z, y) => (window as any).__drive.footTp(x, z, y, -0.08), at.x + fx * 1, at.z + fz * 1, yaw)
    ok(await k.poll(async () => await p.evaluate(() => (window as any).__market.reach()) === 'front:smithy', 60000), 'at the smithy door')
    ok(await k.heard('shop-open', () => p.keyboard.press('KeyE'), 15000), 'E: shop-open')
    await sleep(1000)
    const tiles = await p.evaluate(() => [...document.querySelectorAll('[data-shop-tile]')].map(e => e.getAttribute('data-shop-tile')!))
    const buyTile = async (id: string) => { await k.click(`[data-shop-tile="${id}"]`); await sleep(400); return cartBuy(p) }
    const first = tiles.includes('iron_lantern') ? 'iron_lantern' : tiles[0]
    // M381: the basket refuses a full bag in two places: Add to basket goes off at MAX 0 (silent), and a line pushed past the room is
    // refused at Pay (shop-deny, nothing moves). One free slot is left in this bag: put the dearest-room ware in, push its line up, Pay.
    const pushed = async (id: string) => { await k.click(`[data-shop-tile="${id}"]`); await sleep(400)
      if (!(await cartAdd(p))) return false
      for (let i = 0; i < 40; i++) { await p.evaluate(() => { const b = document.querySelector<HTMLButtonElement>('[data-cart-line] [data-qty-inc]'); if (b && !b.disabled) { b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })) } }); await sleep(60) }
      return cartCheckout(p) }
    const b0 = await k.n('shop-buy')
    let denied = false
    for (const id of tiles) { if (await k.heard('shop-deny', () => pushed(id), 9000)) { denied = (await k.n('shop-buy')) === b0; break }
      await p.evaluate(() => document.querySelector<HTMLButtonElement>('[data-cart-remove]')?.click()); await sleep(200) }
    ok(denied, 'a basket the bag cannot hold: shop-deny at Pay (and no shop-buy)')
    await p.evaluate(() => document.querySelector<HTMLButtonElement>('[data-cart-remove]')?.click()); await sleep(300)
    const d0 = await k.n('shop-deny')
    ok(await k.heard('shop-buy', () => buyTile(first)), `a buy (${first}) with room: shop-buy`)
    ok((await k.n('shop-deny')) === d0, '  ...and not shop-deny')
    console.log('A played:', JSON.stringify(await k.P()))
    ok(errs.length === 0, `A: 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
    await p.close()
  }
  if (leg === 'b' || leg === 'all') {
    console.log('── B. garden (Wilds)')
    const { p, errs } = await page(() => { localStorage.setItem('ather:shimmer:birthRune', 'star') }), k = kit(p)
    await p.goto(`${url}/shimmer/open/ather?hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
    ok(await k.poll(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__sfx), 240000), 'in the Wilds, __sfx up')
    await sleep(4000); await p.mouse.click(640, 400); await sleep(800)
    ok(await k.heard('hotbar-select', () => p.keyboard.press('Digit2')), '2: hotbar-select')
    await sleep(400)
    let o0 = await k.n('ui-panel-open'), c0 = await k.n('ui-panel-close')
    ok(await k.heard('bag-open', () => p.keyboard.press('KeyI')), 'I: bag-open')
    await sleep(800)
    ok((await k.n('ui-panel-open')) === o0, '  ...and NOT ui-panel-open too (no double)')
    const full = await p.evaluate(() => { const b = [...document.querySelectorAll('[data-slot]')].find(e => e.getAttribute('title') !== 'empty'); return b?.getAttribute('data-slot') ?? null })
    if (full !== null) {
      const tap0 = await k.n('ui-tap')
      ok(await k.heard('bag-item-pick', () => k.click(`[data-slot="${full}"]`)), `a bag slot click: bag-item-pick`)
      await sleep(400)
      ok((await k.n('ui-tap')) === tap0, '  ...and NOT ui-tap too')
      await k.click(`[data-slot="${full}"]`); await sleep(300)   // set it back down where it was
    } else console.log('· (no stack in the guest bag: slot leg skipped)')
    ok(await k.heard('bag-close', () => p.keyboard.press('KeyI')), 'I again: bag-close')
    await sleep(800)
    ok((await k.n('ui-panel-close')) === c0, '  ...and NOT ui-panel-close too')
    o0 = await k.n('ui-panel-open'); c0 = await k.n('ui-panel-close')
    ok(await k.heard('map-open', () => p.keyboard.press('KeyM'), 15000), 'M: map-open')
    await sleep(1500)
    ok((await k.n('ui-panel-open')) === o0, '  ...and NOT ui-panel-open too')
    ok(await k.mutedWheel('map-zoom', '[data-panzoom]'), 'the wheel on the fold map zooms and plays NOTHING (map-zoom muted, Alex 12-01)')
    ok(await k.heard('map-close', () => p.keyboard.press('Escape'), 10000), 'Escape: map-close')
    await sleep(800)
    ok((await k.n('ui-panel-close')) === c0, '  ...and NOT ui-panel-close too')
    console.log('B played:', JSON.stringify(await k.P()))
    ok(errs.length === 0, `B: 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
    await p.close()
  }
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
