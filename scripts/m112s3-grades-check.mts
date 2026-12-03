// BETA M112 s3 GRADED STOCK: each camp stall opens with a graded row that turns over on the stock tick (one game day), 1280x800.
// EliteDesk only (it renders the Wilds): tools/edesk-check.sh scripts/m112s3-grades-check.mts [--url ...] [--out ...]
// A FRESH player keeper with 400 dewls walks into the camp (-300,170):
//   G1 stall 0 shows its three standing rows + this tick's graded pick (campStock) · G2 the tile price = WARES' graded price
//   G3 buying it moves exactly the price in dewls and one graded item into the bag
//   K1 the page clock moves one tick on (Date.now shift, reload) · K2 the hello is the signed newstock bark · K3 the graded row is
//   the next tick's pick · K4 buying THAT moves dewls + bag too · Z 0 page errors. No sell leg: canon has no buy-back (dewls are mined).
// RED before: the stall has three tiles and no graded row (G1).
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
import { CAMP_POSTS, CAMP_STOCK, stallSpot, WARES, BURR_LABEL, BURR_SEEN_KEY, campStock, stockTick, STOCK_TICK_MS, type WareKey } from '../src/app/shimmer/open/ather/burrfolk'
import { itemDef } from '../src/app/shimmer/open/shared/inventory'
import { BURR_CAMP } from '../src/app/shimmer/open/ather/gleaner'
import { ASK } from '../src/app/shimmer/open/ather/folk-talk'
import type { Settlement } from '../src/app/shimmer/open/ather/network'
import { INV_KEY } from '../src/app/shimmer/open/shared/inventory'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m112s3g')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const SIGNED = {   // ★ batch 11-23b › D5 + 11-25b › B (SIGNED, Alex), as text: prod is checked against the signing
  greet: 'Wares from all over. Have a look.', stall: 'No coin, only dewls. Take your time.',
  idle: "Pack's heavy and the day is young.", newstock: 'Something new in the pack. It followed me here.',
}
const tiles = (JSON.parse(readFileSync('public/open/wilds/tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number }[] }).tiles
const S0 = CAMP_POSTS[0], DEWLS = 400
const SEEN_KEY = `${BURR_SEEN_KEY}`

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  // the stock tick: a shift in localStorage moves this page's wall clock (Date.now) forward, so a reload lands on the NEXT tick
  await p.evaluateOnNewDocument(() => { try { const s = Number(localStorage.getItem('m112s3g.shift')) || 0; if (s) { const n = Date.now.bind(Date); Date.now = () => n() + s } } catch { /* */ } })
  await p.evaluateOnNewDocument(() => { try { if (!localStorage.getItem('ather:shimmer:birthRune')) localStorage.setItem('ather:shimmer:birthRune', 'star') } catch { /* */ } })
  await p.goto(`${url}/shimmer/open/ather`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 240000 }); await sleep(6000)   // the game has written its own starter bag: seed after it
  const countIn = (id: string) => p.evaluate((k, i) => ((JSON.parse(localStorage.getItem(k) ?? 'null')?.slots ?? []) as ({ id: string; n: number } | null)[]).reduce((a, x) => a + (x?.id === i ? x.n : 0), 0), INV_KEY, id) as Promise<number>
  // seed: dewls in the bag; stall 1's stock last seen as something else (the keeper-scoped key ends with the base)
  await p.evaluate((k, n) => { const inv = JSON.parse(localStorage.getItem(k) ?? 'null') ?? { v: 1, slots: Array(32).fill(null) }; const i = inv.slots.findIndex((x: unknown) => !x); inv.slots[i] = { id: 'dewl', n }; localStorage.setItem(k, JSON.stringify(inv)) }, INV_KEY, DEWLS)
  const hudHas = (t: string, ms = 5000) => poll(async () => (await p.evaluate(() => document.body.innerText)).includes(t), ms)
  const bubble = () => p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]'); if (!b) return null; const sc = b.querySelector('[data-talk-scene]')?.textContent ?? ''; return { line: (b.firstElementChild?.textContent ?? '').slice(sc.length), name: b.querySelector('[data-talk-name]')?.textContent ?? '' } }) as Promise<{ line: string; name: string } | null>
  const opts = () => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-talk-option]')].map(e => (e.textContent ?? '').replace(/^›/, '').replace(/short$/i, '').trim())) as Promise<string[]>
  const pick = (label: string) => p.evaluate(l => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => (e.textContent ?? '').replace(/^›/, '').replace(/short$/i, '').trim() === l); b?.click(); return !!b }, label)
  // M316: the stall's wares are the one shop grid inside the talk: a tile opens its card, Buy ×1 is one buyWare
  const wareTiles = () => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-camp-stall-grid] [data-shop-tile]')].map(e => e.dataset.shopTile ?? '')) as Promise<string[]>
  const buyTile = async (k: string) => { if (!(await p.evaluate(id => { const t = document.querySelector<HTMLElement>(`[data-camp-stall-grid] [data-shop-tile="${id}"]`); t?.click(); return !!t }, k))) return false
    await sleep(400); return p.evaluate(() => { const b = document.querySelector<HTMLButtonElement>('[data-camp-stall-grid] [data-shop-card] [data-shop-buy="1"] button'); if (!b || b.disabled) return false; b.click(); return true }) }
  const camp = () => p.evaluate(() => (window as any).__folk?.camp?.() ?? null) as Promise<{ drawn: number | null } | null>
  async function enterWilds(s: { x: number; z: number }) {
    await p.goto(`${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 240000 }); await sleep(2000)
    const tx = Math.floor((s.x + 500) / 1000), tz = Math.floor((s.z + 500) / 1000), tile = tiles.find(t => t.tx === tx && t.ty === tz)!
    for (let i = 0; i < 40 && (await p.evaluate(() => (window as any).__ather.zone())) !== 'wilds'; i++) {
      await p.evaluate((T, x, z) => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'm112s3-check', tile: T, x, y: 0, z, biome: 2, made: 0 } }), tile.name, s.x - tx * 1000, s.z - tz * 1000)
      await sleep(4000)
    }
    await sleep(8000)
  }
  /** stand 2.2 m in front of the stall's plank facing it (the walk-in from the camp's middle is what calls the idle bark) */
  async function standAt(s: Settlement) {
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z), BURR_CAMP.x, BURR_CAMP.z + 30); await sleep(2500)   // well away: every stall re-arms
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z), BURR_CAMP.x, BURR_CAMP.z); await sleep(2500)
    const sp = stallSpot(s), fx = Math.sin(sp.yaw), fz = Math.cos(sp.yaw)
    await p.evaluate((x, z, y) => { const g = (window as any).__ather; g.tp(x, z, y); g.look(y, -Math.atan2(1.1, 2.2)) }, sp.x + fx * 2.2, sp.z + fz * 2.2, Math.atan2(fx, fz)); await sleep(1500)
  }
  async function talk(s: Settlement) {
    // the click only TAKES pointer lock. Once it is held (after T1), moving the mouse to a click point is a real mouse-look: 11-30
    // world-epress, (5,5) -> (200,420) turned the view 0.43 rad off the stall, so E found no aim, and the old workaround's
    // mouse.move(5,5) after E turned it back, which is why a SECOND E 'worked'. Not a game bug. Nothing moves a locked mouse now.
    if (!(await p.evaluate(() => !!document.pointerLockElement))) { await p.mouse.click(200, 420); await sleep(600) }
    const probe = () => p.evaluate(() => { const w = window as any, g = w.__ather; const n = g?.near?.(), st = g?.state?.(); return JSON.stringify({ near: n ? { kind: n.kind, s: n.s?.id } : null, panel: g?.panel?.() ?? null,
      aim: g?.aim?.() ?? null, at: st ? [+st.px.toFixed(2), +st.pz.toFixed(2), +st.yaw.toFixed(2)] : null, lock: !!document.pointerLockElement, look: w.__talkLook?.at ?? null, ft: w.__folkTalk ?? null, act: document.activeElement?.tagName }) })
    ok(await poll(async () => (await p.evaluate(() => (window as any).__ather?.near?.()?.s?.id ?? null)) === s.id, 15000), `E aims at ${s.id} (${await probe()})`)   // the aim settles (swiftshader frames are slow)
    await p.keyboard.press('KeyE')   // ONE press: a talk just closed must not cost the next E (T4 runs right after stall 0's talk)
    const open = await poll(async () => !!(await p.$('[data-talk-choices]')), 15000)
    if (!open) { console.log(`  no talk: ${await probe()}`); await p.screenshot({ path: `${out}/no-talk-1280.png` }) }
    return open
  }

  await enterWilds(BURR_CAMP)
  ok(await poll(async () => (await camp())?.drawn != null, 30000), `C1. the camp is drawn (${JSON.stringify(await camp())})`)
  // ── stall 0: idle bark, greet, the stall, a sale, a refusal ──
  await standAt(S0)
  { const heard = await hudHas(`Burrfolk: ${SIGNED.idle}`, 6000); ok(heard, 'I1. walking into earshot: the signed idle bark')
    if (!heard) console.log(`  hud now: ${JSON.stringify((await p.evaluate(() => document.body.innerText)).split('\n').filter(l => l.trim()).slice(0, 25))}`) }
  ok(await talk(S0), 'T1. E at a camp stall opens a talk')

  const tick0 = stockTick(await p.evaluate(() => Date.now()) as number)
  async function gradedLeg(tag: string, tick: number) {
    const want = campStock(0, tick), pickK = want[3] as WareKey, w = WARES[pickK]
    ok(await talk(S0), `${tag}0. E at stall 0 opens a talk`)
    const g = await bubble(); return { want, pickK, w, g }
  }
  await enterWilds(BURR_CAMP)
  ok(await poll(async () => (await camp())?.drawn != null, 30000), `C1. the camp is drawn (${JSON.stringify(await camp())})`)
  await standAt(S0)
  {
    const { want, pickK, w } = await gradedLeg('G', tick0)
    ok(await pick(BURR_LABEL.look), 'G0b. "Have a look"'); await sleep(900)
    const t = await wareTiles()
    ok(t.length === 4 && want.every(k => t.includes(k)), `G1. stall 0 = three standing rows + graded ${pickK} (${JSON.stringify(t)} vs ${JSON.stringify(want)})`)
    const price = await p.evaluate(id => document.querySelector(`[data-camp-stall-grid] [data-shop-tile="${id}"] [data-tile-price]`)?.textContent ?? '', pickK)
    ok(price.includes(String(w.price)), `G2. ${itemDef(w.product.id).name} priced ${w.price} dewls (tile: ${price})`)
    await p.screenshot({ path: `${out}/graded-stall-1280.png` })
    const d0 = await countIn('dewl'), i0 = await countIn(w.product.id)
    ok(await buyTile(pickK), `G3a. Buy ${pickK}`); await sleep(1200)
    const d1 = await countIn('dewl'), i1 = await countIn(w.product.id)
    ok(d0 - d1 === w.price && i1 - i0 === 1, `G3. dewls ${d0} -> ${d1} (-${w.price}), ${w.product.id} ${i0} -> ${i1}`)
  }
  // ── the tick: one game day on ──
  await p.evaluate(s => localStorage.setItem('m112s3g.shift', String(s)), STOCK_TICK_MS)
  await enterWilds(BURR_CAMP)
  const tick1 = stockTick(await p.evaluate(() => Date.now()) as number)
  ok(tick1 === tick0 + 1, `K1. the page clock is one tick on (${tick0} -> ${tick1})`)
  await standAt(S0)
  {
    const { want, pickK, w, g } = await gradedLeg('K', tick1)
    ok(g?.line === SIGNED.newstock, `K2. new stock: the signed newstock bark (${JSON.stringify(g)})`)
    ok(await pick(BURR_LABEL.look), 'K2b. "Have a look"'); await sleep(900)
    const t = await wareTiles()
    ok(t.length === 4 && t.includes(pickK) && pickK !== campStock(0, tick0)[3], `K3. the graded row turned over to ${pickK} (${JSON.stringify(t)})`)
    await p.screenshot({ path: `${out}/graded-stall-next-tick-1280.png` })
    const d0 = await countIn('dewl'), i0 = await countIn(w.product.id)
    ok(await buyTile(pickK), `K4a. Buy ${pickK}`); await sleep(1200)
    const d1 = await countIn('dewl'), i1 = await countIn(w.product.id)
    ok(d0 - d1 === w.price && i1 - i0 === 1, `K4. dewls ${d0} -> ${d1} (-${w.price}), ${w.product.id} ${i0} -> ${i1}`)
    void want
  }
  ok(errs.length === 0, `Z. page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
