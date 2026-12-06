// BETA M134 s2: FIT -> SWAP + BACK (wear kept) -> REPAIR ALL (cost shown first) -> RELOAD, on prod at 390x844,
// ONE FRESH context (never a real save). Non-owner: no fixture publish.
// ★ Rewritten 11-29 (M223 s1 e8198ff0, RULED athernyx e3c310e): the Trading Co. supplier's Venium + Eurleen lots are GONE (the metals
// are found at seams now), so the old Nyx buy leg (owner-published supplier fixture + 5,000 Marks) is dropped and the metal is SEEDED.
// SETUP (stated, not played): 6 Venium + 6 Eurleen in the bag; a raised Smithy + a Starwillow Pruner (no edge) + Forestry 10 seeded
// before the Ather page; the edges' WEAR is set by hand (wearing itself = s1's proven path: m134-smithy-check prunes real trees).
// Real E + real clicks for everything else:
//   1. Ather: E at the Smithy -> Edges -> Fit Venium (3 spent) -> Venium worn to 10 -> Fit Eurleen (a new one, 3 spent; Venium kept
//      at 10) -> Eurleen worn to 20 -> Fit Venium again (free, back at 10; Eurleen kept at 20)
//   2. Repair all -> the total shows FIRST and nothing is charged -> Repair -> charged exactly that, both edges full
//   3. reload -> all kept; 0 page errors.
//   npx tsx scripts/m134-s2-check.mts [--url https://ather.games] [--out docs/looks/m134-s2-2026-11-27]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { benchOf, type Room } from '../src/app/shimmer/open/ather/rooms'
import { EDGE, FIT_METAL, repairCost } from '../src/app/shimmer/open/ather/edges'
import { aimAt } from './lib/aim.mts'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m134-s2-2026-11-27')
mkdirSync(out, { recursive: true })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
// the ONE fresh keeper context (no owner key), 390x844
const ctx = await br.createBrowserContext(), kp = await ctx.newPage()
await kp.setViewport({ width: 1280, height: 800 })
kp.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await kp.evaluateOnNewDocument('window.__name = (f) => f')
const smith: Room = { id: 'smith-m134s2', kind: 'smith', x: -100, z: 100, q: 0, placedAt: 0, doneAt: 0, store: [] }
// SETUP (stated): the metal is SEEDED into the bag, 6 Venium + 6 Eurleen. M223 s1 (e8198ff0, RULED athernyx e3c310e) took the Trading
// Co. lots out: Venium + Eurleen are FOUND at seams now (m223-seam-check proves that path), so this check no longer buys them on Nyx.
const METAL = 6
await kp.evaluateOnNewDocument((rooms: Room[], n: number) => {
  if (localStorage.getItem('m134s2-seeded')) return; localStorage.setItem('m134s2-seeded', '1')
  localStorage.setItem('ather:shimmer:birthRune', 'star')
  const slots: unknown[] = Array(32).fill(null); slots[8] = { id: 'venium', n }; slots[9] = { id: 'eurleen', n }
  localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
  localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms, chests: [], pieces: [] }))
  localStorage.setItem('open.skills.v1', JSON.stringify([{ id: 'forestry', level: 10, xp: 0 }, { id: 'prospecting', level: 4, xp: 0 }]))
  localStorage.setItem('open.tools.v1', JSON.stringify({ forestry: { toolId: 'starwillow_blade', usesRemaining: 200, speedBonus: 0.8, xpBonus: 1.35 } }))
}, [smith], METAL)
const bag = async () => { const inv = await kp.evaluate(() => JSON.parse(localStorage.getItem('open.inv.v1') ?? 'null')) as { slots: ({ id: string; n: number } | null)[] } | null; const r: Record<string, number> = {}; for (const s of inv?.slots ?? []) if (s) r[s.id] = (r[s.id] ?? 0) + s.n; return r }
const clickSel = async (sel: string) => { const b = await kp.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (!b) return false; await kp.mouse.click(b.x, b.y); return true }
const Dv = (fn: string, ...a: unknown[]) => kp.evaluate((f: string, x: unknown[]) => (window as any).__drive?.[f]?.(...x), fn, a)

// ── 2-4. Ather: the Smithy ──
try {
  const load = async () => {
    await kp.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 })
    await kp.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2500)
    await dismissStartCard(kp)
  }
  const tools = async () => (await kp.evaluate(() => JSON.parse(localStorage.getItem('open.tools.v1') ?? '{}'))).forestry as { edge?: { on: string | null; left: Record<string, number> } }
  const wearTo = async (m: string, n: number) => { await kp.evaluate((mm: string, k: number) => { const t = JSON.parse(localStorage.getItem('open.tools.v1') ?? '{}'); t.forestry.edge.left[mm] = k; localStorage.setItem('open.tools.v1', JSON.stringify(t)); window.dispatchEvent(new Event('open:tools')) }, m, n); await sleep(600) }
  const openEdges = async () => {
    const b = benchOf(smith); await kp.evaluate((x, z) => (window as any).__ather.tp(x, z - 1.2, 0), b.x, b.z); await sleep(1500)
    await aimAt(kp, b.x, b.z, 0.6); await kp.keyboard.press('e'); await sleep(1000)
    await clickSel('[data-bench-tab="edges"]'); await sleep(500)
    return kp.evaluate(() => !!document.querySelector('[data-panel="bench"] [data-edges]'))
  }
  const fit = async (m: string) => { await clickSel(`[data-edge-family="forestry"] [data-edge-metal="${m}"] button`); await sleep(800) }
  const onNow = () => kp.evaluate(() => document.querySelector('[data-edge-family="forestry"]')?.getAttribute('data-edge-on') ?? null)
  await load()
  ok(await openEdges(), 'smithy: E at the bench -> Edges tab open')
  const g0 = await bag()
  await fit('venium')
  let t = await tools(), g = await bag()
  ok(t?.edge?.on === 'venium' && t.edge.left.venium === EDGE.venium.uses && g0.venium - g.venium === FIT_METAL, `fit Venium: on, full, ${FIT_METAL} of the bought Venium spent (${g0.venium} -> ${g.venium})`)
  await wearTo('venium', 10)
  await fit('eurleen'); t = await tools(); const g2 = await bag()
  ok(t?.edge?.on === 'eurleen' && t.edge.left.eurleen === EDGE.eurleen.uses && t.edge.left.venium === 10 && g0.eurleen - g2.eurleen === FIT_METAL, `swap to Eurleen: a new edge (${FIT_METAL} spent), the Venium edge kept at 10 (${JSON.stringify(t?.edge)})`)
  await kp.screenshot({ path: `${out}/c-swapped-eurleen.png` })
  await wearTo('eurleen', 20)
  await fit('venium'); t = await tools(); const g3 = await bag()
  ok(t?.edge?.on === 'venium' && t.edge.left.venium === 10 && t.edge.left.eurleen === 20 && g3.venium === g2.venium && g3.eurleen === g2.eurleen, `swap back to Venium: free, both wears kept (${JSON.stringify(t?.edge)})`)
  ok(await onNow() === 'venium', 'panel: Venium shown on')
  // 3. Repair all: the total first
  const want = { venium: repairCost('venium', 10), eurleen: repairCost('eurleen', 20) }
  const costAttr = await kp.evaluate(() => document.querySelector('[data-repair-all]')?.getAttribute('data-repair-cost') ?? null)
  ok(costAttr === `${want.venium} Venium + ${want.eurleen} Eurleen`, `repair all offered for ${costAttr}`)
  await clickSel('[data-repair-ask] button'); await sleep(500)
  const ask = await kp.evaluate(() => document.querySelector('[data-repair-total]')?.textContent ?? '')
  const g4 = await bag(), t4 = await tools()
  ok(ask.includes(`${want.venium} Venium + ${want.eurleen} Eurleen`) && g4.venium === g3.venium && g4.eurleen === g3.eurleen && t4?.edge?.left.venium === 10, `repair all: the total shows FIRST ("${ask}"), nothing charged yet`)
  await kp.screenshot({ path: `${out}/d-repair-all-cost.png` })
  await clickSel('[data-repair-confirm] button'); await sleep(900)
  const g5 = await bag(), t5 = await tools()
  ok(g3.venium - g5.venium === want.venium && g3.eurleen - g5.eurleen === want.eurleen, `repair all: charged exactly the total (V ${g3.venium}->${g5.venium}, E ${g3.eurleen}->${g5.eurleen})`)
  ok(t5?.edge?.on === 'venium' && t5.edge.left.venium === EDGE.venium.uses && t5.edge.left.eurleen === EDGE.eurleen.uses, `repair all: both edges full (${JSON.stringify(t5?.edge)})`)
  ok(!(await kp.$('[data-repair-all]')), 'repair all: nothing left to repair, the row is gone')
  await kp.screenshot({ path: `${out}/e-repaired.png` })
  await kp.keyboard.press('Escape'); await sleep(500)
  // 4. reload keeps all
  await load()
  const t6 = await tools(), g6 = await bag()
  ok(t6?.edge?.on === 'venium' && t6.edge.left.venium === EDGE.venium.uses && t6.edge.left.eurleen === EDGE.eurleen.uses && g6.venium === g5.venium && g6.eurleen === g5.eurleen, `reload keeps the edges + the bag (${JSON.stringify(t6?.edge)}, V ${g6.venium} E ${g6.eurleen})`)
  await openEdges()
  await kp.screenshot({ path: `${out}/f-reload.png` })
} catch (e) { ok(false, `ather threw: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`)
await br.close()
console.log(`shots: ${out}`)
console.log(fails ? `\nM134 s2 FAIL (${fails})` : '\nM134 s2 ALL PASS')
process.exit(fails ? 1 : 0)
