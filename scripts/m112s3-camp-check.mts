// BETA M112 s3: the Burrfolk CAMP sells real stock, for every keeper, at 1280x800 desktop. EliteDesk only (it renders the Wilds):
//   tools/edesk-check.sh scripts/m112s3-camp-check.mts [--url ...] [--out ...]
// A FRESH player keeper (no owner key) with dewls in the bag walks into the camp (-300,170):
//   I1 the idle bark (signed, D5) as they walk into earshot of a stall · T1-T3 E opens stall 0: the Burrfolk, signed greet, the
//   stall shows two wares · B1 buys the Health Salve (graded D) for its dewls · B2 short of dewls = refused, nothing changes
//   N1 stall 1, whose stock this keeper last saw different: the signed newstock bark · B3 a second sale there (Glowfin)
//   R1 a reload keeps the bag (every ware + the dewls left). Canon: dewls only, no item swaps (shimmer-folds-settlements.md).
// ★ M112 s4 (Magii #20482): each stall has a third row. B1b the Brewer's Mana Elixir (D) at stall 0 · B5 the Well-minder's Nightbead
//   at stall 1 · stall 2: B6 the Cook's Simple Spirit Meal, then B2 (moved here: the bag is short only once everything is bought)
//   a second Spirit Meal with too few dewls = refused, nothing changes. Feeding the meal to a spirit = m112s4-feed-check (owner).
// RED before s3: the camp's stalls had nobody to talk to (no E target), so T1 fails.
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
import { CAMP_POSTS, CAMP_STOCK, stallSpot, WARES, BURR_LABEL, BURR_SEEN_KEY } from '../src/app/shimmer/open/ather/burrfolk'
import { BURR_CAMP } from '../src/app/shimmer/open/ather/gleaner'
import { ASK } from '../src/app/shimmer/open/ather/folk-talk'
import type { Settlement } from '../src/app/shimmer/open/ather/network'
import { INV_KEY } from '../src/app/shimmer/open/shared/inventory'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m112s3')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const SIGNED = {   // ★ batch 11-23b › D5 + 11-25b › B (SIGNED, Alex), as text: prod is checked against the signing
  greet: 'Wares from all over. Have a look.', stall: 'No coin, only dewls. Take your time.',
  idle: "Pack's heavy and the day is young.", newstock: 'Something new in the pack. It followed me here.',
}
const tiles = (JSON.parse(readFileSync('public/open/wilds/tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number }[] }).tiles
const S0 = CAMP_POSTS[0], S1 = CAMP_POSTS[1], K0 = CAMP_STOCK[0][0], K1 = CAMP_STOCK[1][0]   // apothecary (salve), rinner (glowfin)
const S2 = CAMP_POSTS[2], K0b = CAMP_STOCK[0][2], K1b = CAMP_STOCK[1][2], K2 = CAMP_STOCK[2][2]   // s4: brewer (Mana Elixir), wellminder (Nightbead), cook (Spirit Meal)
const P0 = WARES[K0], P1 = WARES[K1], P0b = WARES[K0b], P1b = WARES[K1b], P2 = WARES[K2]
const DEWLS = P0.price + P0b.price + P1.price + P1b.price + P2.price + 5
if (K0b !== 'brewer' || K1b !== 'wellminder' || K2 !== 'cook') throw new Error(`camp stock moved: ${JSON.stringify(CAMP_STOCK)}`)
const SEEN_KEY = `${BURR_SEEN_KEY}`

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => { try { if (!localStorage.getItem('ather:shimmer:birthRune')) localStorage.setItem('ather:shimmer:birthRune', 'star') } catch { /* */ } })
  await p.goto(`${url}/shimmer/open/ather`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 240000 }); await sleep(6000)   // the game has written its own starter bag: seed after it
  const countIn = (id: string) => p.evaluate((k, i) => ((JSON.parse(localStorage.getItem(k) ?? 'null')?.slots ?? []) as ({ id: string; n: number } | null)[]).reduce((a, x) => a + (x?.id === i ? x.n : 0), 0), INV_KEY, id) as Promise<number>
  // seed: dewls in the bag; stall 1's stock last seen as something else (the keeper-scoped key ends with the base)
  await p.evaluate((k, n) => { const inv = JSON.parse(localStorage.getItem(k) ?? 'null') ?? { v: 1, slots: Array(32).fill(null) }; const i = inv.slots.findIndex((x: unknown) => !x); inv.slots[i] = { id: 'dewl', n }; localStorage.setItem(k, JSON.stringify(inv)) }, INV_KEY, DEWLS)
  await p.evaluate((base, home) => { const k = Object.keys(localStorage).find(x => x.endsWith(base)) ?? base; localStorage.setItem(k, JSON.stringify({ [home]: 'digger' })) }, SEEN_KEY, S1.id)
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
  const g = await bubble()
  ok(g?.name === 'Burrfolk' && g.line === SIGNED.greet, `T2. a Burrfolk, signed greet (${JSON.stringify(g)})`)
  ok(await pick(BURR_LABEL.look), 'T3a. "Have a look"'); await sleep(900)
  const s0 = await bubble(), o0 = await wareTiles()
  ok(s0?.line === SIGNED.stall && CAMP_STOCK[0].every(k => o0.includes(k)), `T3. signed stall bark + a grid tile per ware (${JSON.stringify(o0)})`)
  await p.screenshot({ path: `${out}/camp-stall-1280.png` })
  const d0 = await countIn('dewl'), q0 = await countIn(P0.product.id)
  ok(d0 === DEWLS, `B0. bag holds ${DEWLS} dewls (${d0})`)
  ok(await buyTile(K0), `B1a. picked "${BURR_LABEL.swap(K0)}"`)
  ok(await poll(async () => (await countIn('dewl')) === d0 - P0.price && (await countIn(P0.product.id)) === q0 + 1, 8000), `B1. ${P0.price} dewls -> 1 ${P0.product.id}`)
  const e0 = await countIn(P0b.product.id)
  ok(await buyTile(K0b), `B1c. picked "${BURR_LABEL.swap(K0b)}"`)
  ok(await poll(async () => (await countIn('dewl')) === d0 - P0.price - P0b.price && (await countIn(P0b.product.id)) === e0 + 1, 8000), `B1b. ${P0b.price} dewls -> 1 ${P0b.product.id} (the Mana Elixir)`)
  await pick(ASK.bye); await sleep(1000)
  // ── stall 1: the newstock bark (its stock is not what this keeper saw there last) + a second sale ──
  await standAt(S1)
  ok(await talk(S1), 'T4. E at the second stall')
  const n1 = await bubble()
  ok(n1?.line === SIGNED.newstock, `N1. stock changed since the last look: signed newstock bark (${JSON.stringify(n1)})`)
  await pick(BURR_LABEL.look); await sleep(900)
  const d1 = await countIn('dewl'), g1 = await countIn(P1.product.id)
  ok(await buyTile(K1), `B3a. picked "${BURR_LABEL.swap(K1)}"`)
  ok(await poll(async () => (await countIn('dewl')) === d1 - P1.price && (await countIn(P1.product.id)) === g1 + 1, 8000), `B3. ${P1.price} dewls -> 1 ${P1.product.id}`)
  const w1 = await countIn(P1b.product.id)
  ok(await buyTile(K1b), `B5a. picked "${BURR_LABEL.swap(K1b)}"`)
  ok(await poll(async () => (await countIn('dewl')) === d1 - P1.price - P1b.price && (await countIn(P1b.product.id)) === w1 + 1, 8000), `B5. ${P1b.price} dewls -> 1 ${P1b.product.id} (the Nightbead)`)
  await p.screenshot({ path: `${out}/camp-stall2-1280.png` })
  await pick(ASK.bye); await sleep(1000)
  // ── stall 2 (s4): the Cook's Simple Spirit Meal, then the refusal once the bag is short ──
  await standAt(S2)
  ok(await talk(S2), 'T5. E at the third stall')
  await pick(BURR_LABEL.look); await sleep(900)
  const o2 = await wareTiles()
  ok(CAMP_STOCK[2].every(k => o2.includes(k)), `T6. stall 2 lists every ware (${JSON.stringify(o2)})`)
  const d2 = await countIn('dewl'), m2 = await countIn(P2.product.id)
  ok(await buyTile(K2), `B6a. picked "${BURR_LABEL.swap(K2)}"`)
  ok(await poll(async () => (await countIn('dewl')) === d2 - P2.price && (await countIn(P2.product.id)) === m2 + 1, 8000), `B6. ${P2.price} dewls -> 1 ${P2.product.id} (the Simple Spirit Meal)`)
  await p.screenshot({ path: `${out}/camp-stall3-1280.png` })
  { const t = await p.evaluate(id => { const e = document.querySelector<HTMLElement>(`[data-camp-stall-grid] [data-shop-tile="${id}"]`); return e ? { short: Number(e.dataset.short), text: e.querySelector('[data-tile-price]')?.textContent ?? '' } : null }, K2)   // M316: no toast; the tile greys and says what it lacks
    const need = P2.price - (d2 - P2.price)
    ok(!(await buyTile(K2)) && t?.short === need && t.text === `${need === 1 ? '1 dewl' : `${need} dewls`} short`, `B2a. too few dewls: Buy 1 is off, the tile reads "${need} short" (${JSON.stringify(t)})`) }
  ok((await countIn('dewl')) === d2 - P2.price && (await countIn(P2.product.id)) === m2 + 1, `B2. refused, nothing changes`)
  await pick(ASK.bye); await sleep(2500)   // the bag saves on change; give it a moment
  // ── R · a reload keeps it ──
  const bagNow = async () => ({ dewl: await countIn('dewl'), a: await countIn(P0.product.id), b: await countIn(P1.product.id), elixir: await countIn(P0b.product.id), dewdrop: await countIn(P1b.product.id), meal: await countIn(P2.product.id) })
  const want = await bagNow()
  await p.reload({ waitUntil: 'load', timeout: 240000 }); await sleep(6000)
  const got = await bagNow()
  ok(want.dewl === 5 && want.a === 1 && want.b === 1 && want.elixir === 1 && want.dewdrop === 1 && want.meal === 1 && JSON.stringify(got) === JSON.stringify(want), `R1. reload keeps the bag (${JSON.stringify(want)} -> ${JSON.stringify(got)})`)
  const seen = await p.evaluate(base => { const k = Object.keys(localStorage).find(x => x.endsWith(base)); return k ? localStorage.getItem(k) : null }, SEEN_KEY)
  ok(!!seen && String(JSON.parse(seen)[S1.id]).startsWith(CAMP_STOCK[1].join(',') + ','), `R2. stall 1's stock is now seen: its 3 standing rows + the tick's graded pick, M112 s3 grades (${seen})`)
  ok(errs.length === 0, `Z. page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
