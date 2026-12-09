// BETA M112 s1: the Burrfolk (trader Moglins) on prod at 1280x800 (desktop). npx tsx scripts/m112-burrfolk-check.mts [--url ...] [--out ...]
// Canon: CANON/game/shimmer-folds-settlements.md › THE BURRFOLK (RULED 11-23): a stall in every settlement, never follows,
// dewls only (M159; no Marks, no swaps), wares by the settlement's trade. Barks: batch 11-23b › D5 + 11-25b (SIGNED), pinned below AS TEXT.
//   S · a Burrfolk stall is drawn in 2+ settlements (window.__folk.stalls()), keeper = the generated name
//   G · E at the stall: the talk is on the Burrfolk (name), greet = signed bark 1; NO "keep a room" answer (never follows)
//   B · "Have a look": signed bark 2 + one ware per stock row; goods and too few dewls are REFUSED (bag byte-identical, the signed
//       short line); no room = refused; the exact balance buys one; Marks unchanged; the garden village unchanged
//   L · leaving: the signed leave bark on the HUD
// M446 s2: every page load passes ?spine=0 (M457 12-05: a keeper with no tutorial save is sent to the Station course on the spine)
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { folkOf } from '../src/app/shimmer/open/ather/settlement-folk'
import { burrfolkOf, stallSpot, WARES, BURR_LABEL } from '../src/app/shimmer/open/ather/burrfolk'
import { ASK } from '../src/app/shimmer/open/ather/folk-talk'
import type { Network, Settlement } from '../src/app/shimmer/open/ather/network'
import { INV_KEY, itemDef } from '../src/app/shimmer/open/shared/inventory'
import { NEW_LEDGER } from '../src/app/shimmer/open/trade'
import { cartBuy } from './lib/shop-cart.mts'
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
import { installGameClock, waitFor } from './lib/game-time.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m112')
mkdirSync(out, { recursive: true })
let KEY = process.env.OWNER_KEY
if (!KEY && existsSync('.env')) KEY = readFileSync('.env', 'utf8').match(/^OWNER_KEY=(.*)$/m)?.[1]?.trim().replace(/^['"]|['"]$/g, '')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
// ★ SIGNED (athernyx shimmer-lines-batch-2026-11-23b.md › D5, Alex 11-23), as text: prod is checked against the signing
const SIGNED = { greet: 'Wares from all over. Have a look.', stall: 'No coin, only dewls. Take your time.', leave: "Mind the road. I'll be here." }
const LEDGER_KEY = 'ather:trade:trial-ledger'
const net = JSON.parse(readFileSync(WILDS_DIR + 'network-s1.json', 'utf8')) as Network
const tiles = (JSON.parse(readFileSync(WILDS_DIR + 'tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number }[] }).tiles
// M446 s29: the bake names the two settlements; WHERE they stand and what they sell is re-read from the network the GAME loaded
// (window.__atherNet: bake + the live settlement-edit layer) once the page is up, so an owner's move/edit moves the check with it.
let A = net.settlements.find(x => x.id === 's1-10')!, B2 = net.settlements.find(x => x.id === 's1-9')!
let bA = burrfolkOf(A, net.season, folkOf(A, net.season))!, bB = burrfolkOf(B2, net.season, folkOf(B2, net.season))!
let key = bA.stock[0], row = WARES[key], NAME = itemDef(row.product.id).name

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  const clk = await installGameClock(p)   // M446 s29: the stall polls count GAME time (the EliteDesk runs 1-3 fps)
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => { try { if (!localStorage.getItem('ather:shimmer:birthRune')) localStorage.setItem('ather:shimmer:birthRune', 'star') } catch { /* */ } })
  if (KEY) await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'networkidle2', timeout: 60000 })
  await p.goto(`${url}/shimmer/open/ather?spine=0`, { waitUntil: 'load', timeout: 240000 })
  await p.evaluate((k, l) => localStorage.setItem(k, JSON.stringify(l)), LEDGER_KEY, { ...NEW_LEDGER, marks: 500 })
  {   // the game's own settlements (bake + live layer)
    await p.waitForFunction(() => typeof (window as any).__atherNet === 'function', { timeout: 180000 }).catch(() => {})
    const live = await p.evaluate(() => { const n = (window as any).__atherNet?.(); return n ? { season: n.season, settlements: n.settlements } : null }) as Network | null
    const lA = live?.settlements.find(x => x.id === A.id), lB = live?.settlements.find(x => x.id === B2.id)
    if (!live || !lA || !lB) throw new Error(`the game's network has no ${!live ? 'network' : !lA ? A.id : B2.id} (a live edit removed it? pick another pair)`)
    if (Math.hypot(lA.x - A.x, lA.z - A.z) > 0.5 || Math.hypot(lB.x - B2.x, lB.z - B2.z) > 0.5) console.log(`  live layer moved them: ${A.id} ${Math.round(A.x)},${Math.round(A.z)} -> ${Math.round(lA.x)},${Math.round(lA.z)} · ${B2.id} -> ${Math.round(lB.x)},${Math.round(lB.z)}`)
    A = lA; B2 = lB; bA = burrfolkOf(A, live.season, folkOf(A, live.season))!; bB = burrfolkOf(B2, live.season, folkOf(B2, live.season))!
    key = bA.stock[0]; row = WARES[key]; NAME = itemDef(row.product.id).name
  }
  // M446 s30 MUTATION --mut-swap: expect each settlement's keeper at the OTHER one (S1 + S2 must go red: the stall-name compare is
  // real); the run ends after S
  const MUT_SWAP = process.argv.includes('--mut-swap')
  if (MUT_SWAP) { if (bA.name === bB.name) throw new Error('--mut-swap cannot apply: both keepers share a name'); [bA, bB] = [bB, bA]; console.log(`  MUTATION --mut-swap applied: expecting ${bA.name} at ${A.id}, ${bB.name} at ${B2.id}`) }
  console.log(`  stalls: ${bA.name} at ${A.name} (${bA.stock.join('+')}), ${bB.name} at ${B2.name} (${bB.stock.join('+')}); buying ${key} at ${row.price}`)
  const marks = () => p.evaluate(k => JSON.parse(localStorage.getItem(k) ?? 'null')?.marks ?? null, LEDGER_KEY) as Promise<number | null>
  const bagRaw = () => p.evaluate(k => localStorage.getItem(k), INV_KEY) as Promise<string | null>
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
  /** M446 s29: what the folk probe reports, for a red S leg (drawn settlements + stall keys + where the keeper is) */
  const folkWhy = () => p.evaluate(() => { const f = (window as any).__folk, s = (window as any).__ather?.state?.(); return JSON.stringify({ folk: !!f, drawn: Object.keys(f?.drawn?.() ?? {}), stalls: Object.keys(f?.stalls?.() ?? {}), zone: (window as any).__ather?.zone?.(), at: s ? [Math.round(s.px), Math.round(s.pz)] : null }) })
  async function enterWilds(s: Settlement) {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 240000 }); await sleep(2000)
    const tx = Math.floor((s.x + 500) / 1000), tz = Math.floor((s.z + 500) / 1000), tile = tiles.find(t => t.tx === tx && t.ty === tz)!
    for (let i = 0; i < 40 && (await p.evaluate(() => (window as any).__ather.zone())) !== 'wilds'; i++) {
      await p.evaluate((T, x, z) => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'm112-check', tile: T, x, y: 0, z, biome: 2, made: 0 } }), tile.name, s.x - tx * 1000, s.z - tz * 1000)
      await sleep(4000)
    }
    await sleep(8000)
  }
  async function toStall(s: Settlement) {
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z), s.x, s.z); await sleep(4000)
    await waitFor(clk, async () => !!(await stalls())[s.id], { gameS: 30, minRealS: 30 })
    await p.mouse.click(200, 420); await sleep(800)
    const sp = stallSpot(s), fx = Math.sin(sp.yaw), fz = Math.cos(sp.yaw)   // stand 2.2 m in front of the plank, facing it
    await p.evaluate((x, z, y) => { const g = (window as any).__ather; g.tp(x, z, y); g.look(y, -Math.atan2(1.1, 2.2)) }, sp.x + fx * 2.2, sp.z + fz * 2.2, Math.atan2(fx, fz)); await sleep(1500)   // camera yaw looks along -(sin, cos): this faces the stall
    // M446 triage 12-06: what the keeper aims at the instant E goes down (v2 G1/B7 failed 2 of 4 presses with the stall spot = the game's own)
    const pre = await p.evaluate(() => { const a = (window as any).__ather, s = a?.state?.(), n = a?.near?.(); return JSON.stringify({ near: n ? { kind: n.kind, s: n.s?.id, id: n.id } : null, stance: a?.stance?.()?.kind, px: s && Math.round(s.px * 10) / 10, pz: s && Math.round(s.pz * 10) / 10, lock: !!document.pointerLockElement, panel: !!document.querySelector('[data-talk-choices]') }) })
    await p.keyboard.press('KeyE'); await p.mouse.move(5, 5)
    const ok2 = await poll(async () => !!(await p.$('[data-talk-choices]')), 15000)
    if (!ok2) console.log(`   toStall(${s.id}) no talk; before E: ${pre}`)
    return ok2
  }

  // ── S · stalls in 2+ settlements ──
  await enterWilds(A)
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z), A.x, A.z)
  const sA = (await waitFor(clk, async () => (await stalls())[A.id]?.name === bA.name, { gameS: 30, minRealS: 30 })).ok
  ok(sA, `S1. ${A.name}: a Burrfolk stall, kept by ${bA.name} (${JSON.stringify((await stalls())[A.id] ?? null)} ${await folkWhy()})`)
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z), B2.x, B2.z)
  const sB = (await waitFor(clk, async () => (await stalls())[B2.id]?.name === bB.name, { gameS: 30, minRealS: 30 })).ok
  ok(sB, `S2. ${B2.name}: a Burrfolk stall, kept by ${bB.name} (${JSON.stringify((await stalls())[B2.id] ?? null)} ${await folkWhy()})`)
  ok(bA.name !== bB.name, 'S3. two stalls, two names')
  if (MUT_SWAP) throw new Error('mutation run ends after S')

  // ── G · the greet; never a room ask (a fresh arrival at A: a 2 km tp back leaves A's ground + folk unstreamed) ──
  await enterWilds(A)
  ok(await toStall(A), `G1. E at ${A.name}'s stall opens a talk`)
  const g = await bubble()
  ok(g?.name === bA.name && g.line === SIGNED.greet, `G2. on ${bA.name}, greet = the signed bark (${JSON.stringify(g)})`)
  ok(await p.evaluate(() => (window as any).__folkTalk?.on) === bA.id, 'G3. the talk is on the Burrfolk (__folkTalk.on)')
  const o0 = await opts()
  ok(!o0.includes(ASK.room) && !o0.includes(ASK.needs) && o0.includes(BURR_LABEL.look), `G4. no "${ASK.room}" (never follows), "${BURR_LABEL.look}" offered (${JSON.stringify(o0)})`)
  await p.screenshot({ path: `${out}/stall-greet-1280.png` })

  // ── B · the barter ──
  ok(await pick(BURR_LABEL.look), 'B1. picked "Have a look"'); await sleep(900)
  const b1 = await bubble(), o1 = await opts(), wt1 = await wareTiles()
  ok(b1?.line === SIGNED.stall, `B2. stall = the signed bark (${b1?.line})`)
  ok(bA.stock.every(k => wt1.includes(k)) && !o1.includes(ASK.room), `B3. one grid tile per stock row, no room ask (${JSON.stringify(wt1)})`)
  const setBag = (slots: { id: string; n: number }[], fill: boolean) => p.evaluate((k, sl, fl) => { const inv = JSON.parse(localStorage.getItem(k) ?? 'null') ?? { v: 1 }; inv.slots = Array.from({ length: 32 }, (_, i) => sl[i] ?? (fl ? { id: 'junk' + i, n: 1 } : null)); localStorage.setItem(k, JSON.stringify(inv)) }, INV_KEY, slots, fill)
  // M316: the ware is a grid tile (name + price under it); the signed "<ware> · N dewls" answer row is gone, and so is the toast: a short purse greys Buy
  const dw = (n: number) => `${n} ${n === 1 ? 'dewl' : 'dewls'}`
  const tileInfo = () => p.evaluate(id => { const e = document.querySelector<HTMLElement>(`[data-camp-stall-grid] [data-shop-tile="${id}"]`); return e ? { short: Number(e.dataset.short), price: Number(e.querySelector('[data-tile-price]')?.getAttribute('data-tile-price')), text: e.querySelector('[data-tile-price]')?.textContent ?? '' } : null }, key)
  ok((await tileInfo())?.price === row.price, `B3b. the tile carries the ware's price, ${dw(row.price)} (${JSON.stringify(await tileInfo())})`)
  const again = async (slots: { id: string; n: number }[], fill: boolean) => { await p.keyboard.press('Escape'); await sleep(600); await setBag(slots, fill); await enterWilds(A); const t = await toStall(A); await pick(BURR_LABEL.look); await sleep(900); return t }
  // goods and one dewl too few: refused
  ok(await again([{ id: 'dewl', n: row.price - 1 }, { id: 'goldwood_log', n: 20 }, { id: 'raw_mana_shard', n: 20 }, { id: 'starwillow_branch', n: 20 }, { id: 'goldwood_plank', n: 20 }], false), 'B4. back with goods and one dewl too few')
  const m0 = await marks(), v0 = await village(), raw0 = await bagRaw()
  { const bought = await buyTile(key); await sleep(1200); const t = await tileInfo()
    ok(!bought && t?.short === 1 && t.text === '1 dewl short' && (await bagRaw()) === raw0, `B5/B6. REFUSED: Buy x1 is off, the tile reads "1 dewl short", the bag byte-identical (${JSON.stringify(t)})`) }
  await p.screenshot({ path: `${out}/stall-refused-1280.png` })
  // no room: refused
  ok(await again([{ id: 'dewl', n: row.price + 1 }], true), 'B7. back with a full bag')
  const rawF = await bagRaw(); const boughtF = await buyTile(key); await sleep(1200)
  // M381: the basket refuses BEFORE adding (MAX = room in the bag = 0, so Add to basket is off); the old HUD "bag is full" line is not reachable through the cart
  ok(!boughtF && (await p.evaluate(() => !!document.querySelector('[data-camp-stall-grid] [data-shop-card] [data-cart-add] button:disabled'))) && (await bagRaw()) === rawF, 'B8. REFUSED: full bag -> Add to basket is off, nothing in the basket, the bag byte-identical')
  // the exact balance
  ok(await again([{ id: 'dewl', n: row.price }], false), 'B9. back with the exact balance')
  const p1 = await countIn(row.product.id); await buyTile(key); await sleep(1200)
  ok(await poll(async () => (await countIn('dewl')) === 0 && (await countIn(row.product.id)) === p1 + row.product.n, 8000), `B10. exactly ${row.price} dewls -> ${row.product.n} ${row.product.id} (${await countIn('dewl')}, ${await countIn(row.product.id)})`)
  ok(await hudHas(BURR_LABEL.done(key)), `B11. HUD "${BURR_LABEL.done(key)}"`)
  ok((await marks()) === m0 && m0 === 500, `B12. no Marks change (${m0} -> ${await marks()})`)
  ok((await village()) === v0, 'B13. no Moglin moved (the garden village unchanged)')
  await p.screenshot({ path: `${out}/stall-bought-1280.png` })

  // ── L · leaving ──
  ok(await pick(ASK.bye), 'L1. picked goodbye')
  ok(await hudHas(SIGNED.leave), `L2. the signed leave bark: "${SIGNED.leave}"`)
  ok(errs.length === 0, `Z. page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
} catch (e) { if (!String(e).includes('mutation run ends after S')) throw e; console.log(String(e)) } finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
