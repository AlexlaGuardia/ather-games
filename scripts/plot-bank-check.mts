// ── THE GARDEN BANK, PLAYED (2026-11-17, play / Jin 2 95f19652) ─────────────────────────────────────────────────
// A keeper puts the bag away at the starter Keepstone, takes a stack back, sets a second Keepstone on the plot from the hand
// (the bank's cap grows by one), opens it, and picks it back up.
// 12-10 (world-plotbank): RE-AIMED. Since M210 s1 (279ccfdbc, 11-28) E at the planning table lifts straight into the overhead
// builder and NOTHING opens the table panel (workshop.tsx TablePanel: "kept for M210 s2's one-panel rework"), so the old step 1
// ('Make a Keepstone' at the table, made 1 = 3 blankstone + 1 shard) has no game path on prod: it went red 11-28, not with the
// M446 card sweep. The Keepstone now starts IN THE HOTBAR (slot 4, as a found one would land) and is set from the hand (M45),
// the way found-keepstone-check sets one. ★ M547 (Alex 12-11): a Keepstone is a TROPHY, never made: the recipe is retired
// (rooms.test.ts guards it stays gone); finds are m547-keepstone-trophy-check + prospecting.test.ts.
// Step 1 now asserts what E at the table does today (the builder, no table panel). Every bank assert is unchanged except the
// blankstone count (10 put away, none spent on a make).
// SETUP (stated): BAG slots (not the hotbar) hold 40 goldwood logs + 10 blankstone + 2 raw mana shards + 4 mast; hotbar slot 4
// holds 1 Keepstone; no works, no bank.
// Hooks used for MOVEMENT only (__ather.tp) and for READING (localStorage). Every E, click and the place are real inputs.
//   npx tsx scripts/plot-bank-check.mts [--url http://localhost:3203] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { STARTER_CHEST, TABLE } from '../src/app/shimmer/open/ather/rooms'
import { CHEST_SLOTS } from '../src/app/shimmer/open/ather/garden-bank'
import { aimAt } from './lib/aim.mts'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/bank')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1100, height: 680 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument(() => {
  if (sessionStorage.getItem('bank')) return; sessionStorage.setItem('bank', '1')
  localStorage.setItem('ather:shimmer:birthRune', 'star')
  const slots: unknown[] = Array(32).fill(null)
  slots[0] = { id: 'repeater', n: 1 }; slots[1] = { id: 'waymark', n: 12 }; slots[2] = { id: 'bait', n: 10 }; slots[3] = { id: 'keepstone', n: 1 }
  slots[8] = { id: 'goldwood_log', n: 40 }; slots[9] = { id: 'blankstone', n: 10 }; slots[10] = { id: 'mast', n: 4 }; slots[11] = { id: 'raw_mana_shard', n: 2 }
  localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] })); localStorage.removeItem('open.works.v1'); localStorage.removeItem('open.bank.v1')
})
const read = (k: string) => p.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), k)
const bag = async () => { const r: Record<string, number> = {}; for (const s of ((await read('open.inv.v1'))?.slots ?? []) as ({ id: string; n: number } | null)[]) if (s) r[s.id] = (r[s.id] ?? 0) + s.n; return r }
const bank = async () => { const r: Record<string, number> = {}; for (const s of ((await read('open.bank.v1'))?.stacks ?? []) as { id: string; n: number }[]) r[s.id] = (r[s.id] ?? 0) + s.n; return r }
const hideCard = () => dismissStartCard(p)
const shot = async (n: string) => { await hideCard(); try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
const tp = async (x: number, z: number, yaw: number) => { await p.evaluate((a, b, c) => (window as any).__ather.tp(a, b, c), x, z, yaw); await sleep(1500); await shot('_f'); await shot('_f') }
const panel = (name: string) => p.evaluate(n => !!document.querySelector(`[data-panel="${n}"]`), name)
const click = async (sel: string) => { const b = await p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (b) await p.mouse.click(b.x, b.y); return !!b }
const capShown = () => p.evaluate(() => Number(document.querySelector('[data-bank-cap]')?.getAttribute('data-bank-cap') ?? -1))
const res: Record<string, unknown> = { url }

await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 })
await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2500)
await hideCard()
// 1. the table (M210 s1, 11-28): E lifts straight into the overhead builder, no panel in between; Back to the garden lands,
// the hotbar Keepstone still in the bag
await tp(TABLE.x + 1.6, TABLE.z + 1.6, Math.PI / 4)
await p.keyboard.press('e'); await sleep(1500)
res.tablePanel = await panel('planning-table')
res.liftedAtTable = await p.evaluate(() => (window as any).__build?.on() === true)
await shot('bank-0-table')
await click('[data-act="land"]'); await sleep(1200)
if (await p.evaluate(() => (window as any).__build?.on() === true)) { await p.keyboard.press('Escape'); await sleep(1200) }
res.landed = await p.evaluate(() => (window as any).__build?.on() !== true)
res.afterTable = await bag()
// 2. the starter Keepstone: stand at its front (yaw 0 looks −z), E, put the bag away
await tp(STARTER_CHEST.x, STARTER_CHEST.z + 1.3, 0); await shot('bank-1-keepstone')
await aimAt(p, STARTER_CHEST.x, STARTER_CHEST.z, 0.5)
await p.keyboard.press('e'); await sleep(900)
res.bankPanel = await panel('bank'); res.capBefore = await capShown(); res.starterPickup = await p.evaluate(() => !!document.querySelector('[data-act="pickup-keepstone"]'))
res.putAway = await click('[data-act="deposit-bag"] button'); await sleep(700)
res.afterPut = { bag: await bag(), bank: await bank() }; await shot('bank-3-put-away')
// take the logs back: click the goldwood stack in the bank
const logSlot = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-bank-slot]')].find(e => e.title.startsWith('Goldwood Log'))?.getAttribute('data-bank-slot'))
res.withdrew = logSlot != null && await click(`[data-bank-slot="${logSlot}"]`); await sleep(700)
res.afterTake = { bag: await bag(), bank: await bank() }
await p.keyboard.press('Escape'); await sleep(500)
// 3. set the second one from the hand (M45): hold it from the hotbar on open ground (facing south, clear of the table), E sets it
await tp(-130, 102.5, Math.PI)
await p.keyboard.press('Digit4'); await sleep(900)
res.set = await p.evaluate(() => document.querySelector('[data-placing]')?.getAttribute('data-placing') === 'chest'); await shot('bank-4-ghost')
await p.keyboard.press('e'); await sleep(1500)
const placed = ((await read('open.works.v1'))?.chests ?? []) as { x: number; z: number }[]
res.chests = placed.length; res.keepstonesAfterSet = (await bag()).keepstone ?? 0
if (await p.evaluate(() => (window as any).__build?.on() === true)) { await click('[data-act="land"]'); await sleep(1200) }
// 4. open the NEW one where it was set: stand at its front (yaw 0 looks −z), E: the cap shows two Keepstones' worth
const k = placed[0] ?? { x: -100, z: 112 }
await tp(k.x, k.z + 1.3, 0); await sleep(1500); await shot('bank-5-placed')
await aimAt(p, k.x, k.z, 0.5)
await p.keyboard.press('e'); await sleep(900)
res.capAfter = await capShown(); await shot('bank-6-two')
// 5. pick it back up: it returns to the bag, the bank keeps everything
res.pickedUp = await click('[data-act="pickup-keepstone"] button'); await sleep(800)
res.chestsAfterPickup = (await read('open.works.v1'))?.chests?.length ?? -1; res.afterPickup = { bag: await bag(), bank: await bank() }
res.errs = errs
console.log(JSON.stringify(res))
const a = res.afterPut as { bag: Record<string, number>; bank: Record<string, number> }, t = res.afterTake as typeof a, u = res.afterPickup as typeof a
const pass = res.tablePanel === false && res.liftedAtTable === true && res.landed === true && (res.afterTable as Record<string, number>).keepstone === 1 && (res.afterTable as Record<string, number>).blankstone === 10
  && res.bankPanel === true && res.capBefore === CHEST_SLOTS && res.starterPickup === false
  && a.bank.goldwood_log === 40 && a.bank.blankstone === 10 && a.bank.mast === 4 && !a.bag.goldwood_log && a.bag.bait === 10 && a.bag.keepstone === 1   // bag away, hotbar kept
  && t.bag.goldwood_log === 40 && !t.bank.goldwood_log
  && res.chests === 1 && res.keepstonesAfterSet === 0 && res.capAfter === 2 * CHEST_SLOTS
  && res.chestsAfterPickup === 0 && u.bag.keepstone === 1 && u.bank.blankstone === 10 && errs.length === 0
console.log(pass ? 'PASS: table lifts to the builder (no panel) → bag put away at the starter (hotbar kept) → logs back → Keepstone set from the hand (cap 96) → picked back up, bank intact' : 'FAIL')
await br.close(); process.exit(pass ? 0 : 1)
