// BETA M404 s4 (world lane, 12-04): OTTO'S SMITH PAD BINDS METAL, behind ?spine=1, on prod at 1280x800.
// Ruled athernyx fc3d9c3: tools are Ather wood; the Smith Pad binds metal to them with an upkeep (edges.ts: the fitting wears,
// repair before it breaks away); the two edges = Venium (sharper: faster) or Eurleen (kinder on mana). Costs are Jin's.
// (A) ?spine=1, a sent keeper holding a Starwillow Pruner + 3 Venium: E at Otto's pad opens the REAL Smithy bench on the
//     VISITING station (data-station="smith", its Edges tab) with Otto's signed teach line; no done line on a bare open;
//     Fit Venium binds it ONCE (3 Venium leave the bag, the tool's save carries edge venium 30/30, Otto's signed done line,
//     the pad saved as used); the button then reads On and a second press changes nothing. The plot save (open.works) is
//     byte-identical. 0 page errors.
// (C) the same, a NEWCOMER (worn tools, no metal): the panel opens, no Fit (records the newcomer gap; asserts no crash only).
// (B) no flag: no pads.
//   npx tsx scripts/m404s4-smith-pad-check.mts [--url https://ather.games] [--shots docs/looks/m404-s4-2026-12-04]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { aimAt } from './lib/aim.mts'
import { PAD_LINES } from '../src/app/shimmer/open/ather/glade-teach-pads'
import { EDGE, FIT_METAL } from '../src/app/shimmer/open/ather/edges'
import { SLOTS } from '../src/app/shimmer/open/shared/inventory'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), shots = flag('--shots', '')
if (shots) mkdirSync(shots, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const A = (p: Page, fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
const T = (id: string) => PAD_LINES[id].text
const _tapText = async (p: Page, text: string) => {
  const box = await p.evaluate((t: string) => {
    for (const e of document.querySelectorAll<HTMLElement>('[data-talk-option]')) {
      if ((e.textContent ?? '').replace(/^\s*›\s*/, '').trim() !== t) continue
      const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    }
    return null
  }, text)
  if (!box) return false
  await p.mouse.click(box.x, box.y); return true
}
type Pl = { id: string; x: number; z: number; yaw: number }
type Pad = { pad: string; x: number; z: number; yaw: number }
const SENT = { v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'bonn', 'tess'], gifts: ['grimoire', 'spike', 'pruner', 'seeds'], b2: 'none', baitDay: null }
const slots: unknown[] = Array(SLOTS).fill(null)
const INV = { v: 1, slots, gifts: ['bait1'] }
const shot = (p: Page, n: string) => shots ? p.screenshot({ path: `${shots}/${n}.jpg`, type: 'jpeg', quality: 85 }) : Promise.resolve()
const bagN = (p: Page, id: string) => p.evaluate((i: string) => (JSON.parse(localStorage.getItem('open.inv.v1') ?? '{"slots":[]}').slots as ({ id: string; n: number } | null)[]).reduce((a, s) => a + (s?.id === i ? s.n : 0), 0), id)
const works = (p: Page) => p.evaluate(() => Object.keys(localStorage).filter(k => /works/.test(k)).sort().map(k => `${k}=${localStorage.getItem(k)}`).join('\n'))
const clickSel = async (p: Page, sel: string) => { const h = await p.$(sel); if (!h) return false; await h.click(); return true }
// the first recipe per pad: what to stock (from the Pack), the job tile, and the product that must land in the bag
const PLAN: Record<string, { stock: string[]; job?: string; bait?: string; out: string; n: number }> = {
  woodwork: { stock: ['goldwood_log'], job: 'goldwood-plank', out: 'goldwood_plank', n: 2 },
  stone: { stock: ['blankstone'], job: 'stone-brick', out: 'stone_brick', n: 3 },
  rinn: { stock: [], bait: 'mast', out: 'bait', n: 2 },
  hearth: { stock: ['shimmerscale', 'shard_salt'], job: 'roast-roast_rinn', out: 'roast_rinn', n: 1 },
}
const KIND: Record<string, string> = { woodwork: 'carpentry', stone: 'stonemason', rinn: 'rinnshop', hearth: 'cooking', smith: 'smith' }
const said = (p: Page) => p.evaluate(() => document.querySelector('[data-gpad-line]')?.textContent ?? '')
async function smithLeg(label: string, tools: unknown | null, inv: unknown) {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((t: string, iv: string, tl: string) => {
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('open.tutorial.v1', t); localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'none', step: 0 })); localStorage.setItem('open.inv.v1', iv); if (tl !== 'null') localStorage.setItem('open.tools.v1', tl) }
  }, JSON.stringify(SENT), JSON.stringify(inv), JSON.stringify(tools))
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(2000)
  if ((await A(p, 'zone')) !== 'glade') await A(p, 'travel', { kind: 'glade' })
  ok(await poll(async () => (await A(p, 'zone')) === 'glade', 60000), `${label}0. in the Glade`)
  ok(await poll(() => p.evaluate(() => !!(window as any).__gladePads), 30000), `${label}0. __gladePads up`)
  await sleep(5000)
  const pads = await p.evaluate(() => (window as any).__gladePads.spots()) as Pad[]
  const s = pads.find(x => x.pad === 'smith'); if (!s) { ok(false, `${label}1. the smith pad stands`); return p }
  const plot0 = await works(p)
  const x = s.x + Math.sin(s.yaw) * 2.2, z = s.z + Math.cos(s.yaw) * 2.2
  await A(p, 'gladeAt', x, z, Math.atan2(-(s.x - x), -(s.z - z))); await sleep(2500); await aimAt(p, s.x, s.z, 0.5)
  ok(await poll(() => p.evaluate(() => document.body.textContent?.includes('Smith Pad') ?? false), 15000), `${label}1. the prompt names the Smith Pad`)
  await p.keyboard.press('KeyE')
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-gpad="smith"]')), 10000), `${label}1. E opens Otto's pad`)
  ok((await said(p)).includes(T('otto.b1.teach')), `${label}2. Otto's signed teach line "${T('otto.b1.teach')}"`)
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-station="smith"]') && !!document.querySelector('[data-edges]')), 8000), `${label}2. the REAL Smithy bench (visiting), its Edges tab`)
  ok(!(await said(p)).includes(T('otto.b1.done')), `${label}2. no done line on a bare open`)
  await shot(p, `smith-${label}-a-open`)
  return Object.assign(p, { plot0 })
}
const FIT = '[data-edge-family="forestry"] [data-edge-metal="venium"] button'
try {
  // ── (A) a keeper with a Starwillow Pruner + 3 Venium ──
  const slotsA: unknown[] = Array(SLOTS).fill(null); slotsA[0] = { id: 'venium', n: FIT_METAL }
  const toolsA = { forestry: { toolId: 'starwillow_blade', usesRemaining: 9999 } }
  const p = await smithLeg('A', toolsA, { v: 1, slots: slotsA, gifts: ['bait1'] }) as Page & { plot0: string }
  ok(await p.evaluate((sel: string) => { const b = document.querySelector<HTMLButtonElement>(sel); return !!b && !b.disabled && b.textContent?.trim() === 'Fit' }, FIT), 'A3. Fit Venium is offered (3 in the bag)')
  await p.click(FIT); await sleep(800)
  const tl = await p.evaluate(() => JSON.parse(localStorage.getItem('open.tools.v1') ?? '{}'))
  ok(tl?.forestry?.edge?.on === 'venium' && tl?.forestry?.edge?.left?.venium === EDGE.venium.uses, `A4. the pruner's save carries the bound Venium edge ${EDGE.venium.uses}/${EDGE.venium.uses} (${JSON.stringify(tl?.forestry?.edge)})`)
  ok((await bagN(p, 'venium')) === 0, `A4. ${FIT_METAL} Venium left the bag (${await bagN(p, 'venium')})`)
  ok(await poll(async () => (await said(p)).includes(T('otto.b1.done')), 8000), `A4. the bind -> Otto's signed done line "${T('otto.b1.done')}"`)
  ok(((await p.evaluate(() => (window as any).__gladePads.used())) as string[]).includes('smith'), 'A4. the Smith pad is saved as used')
  ok(await p.evaluate(() => document.querySelector('[data-edge-family="forestry"]')?.getAttribute('data-edge-on') === 'venium'), 'A4. the panel shows the Venium edge on')
  await shot(p, 'smith-A-b-bound')
  const again = await p.evaluate((sel: string) => { const b = document.querySelector<HTMLButtonElement>(sel); return { dis: !!b?.disabled, txt: b?.textContent?.trim() } }, FIT)
  ok(again.dis && again.txt === 'On', `A5. the button now reads On, disabled (${JSON.stringify(again)})`)
  await p.evaluate((sel: string) => document.querySelector<HTMLButtonElement>(sel)?.click(), FIT); await sleep(500)
  const tl2 = await p.evaluate(() => localStorage.getItem('open.tools.v1'))
  ok(tl2 === JSON.stringify(tl) || JSON.parse(tl2 ?? '{}')?.forestry?.edge?.left?.venium === EDGE.venium.uses, 'A5. a second press binds nothing more (edge unchanged)')
  ok((await works(p)) === p.plot0, 'A6. the plot save (open.works) is byte-identical: no plot write')
  // ── (C) a newcomer: worn tools, no metal ──
  const q = await smithLeg('C', null, { v: 1, slots: Array(SLOTS).fill(null), gifts: ['bait1'] }) as Page & { plot0: string }
  const fam = await q.evaluate(() => [...document.querySelectorAll('[data-edge-family]')].map(e => e.textContent?.slice(0, 60)))
  console.log(`INFO C. newcomer edges rows: ${JSON.stringify(fam)} (fit buttons ${await q.evaluate(() => document.querySelectorAll('[data-edge-metal] button').length)})`)
  ok(!(await said(q)).includes(T('otto.b1.done')), 'C3. newcomer: no done line (nothing bound)')
  ok((await works(q)) === q.plot0, 'C3. newcomer: plot save byte-identical')
  await shot(q, 'smith-C-newcomer')
  // ── (B) no flag ──
  const q2 = await (await br.createBrowserContext()).newPage()
  await q2.setViewport({ width: 1280, height: 800 })
  q2.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await q2.evaluateOnNewDocument('window.__name = (f) => f')
  await q2.evaluateOnNewDocument((t: string) => { localStorage.setItem('ather:shimmer:birthRune', 'star'); if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('open.tutorial.v1', t) } }, JSON.stringify(SENT))
  await q2.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await q2.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(2000)
  if ((await A(q2, 'zone')) !== 'glade') await A(q2, 'travel', { kind: 'glade' })
  ok(await poll(async () => (await A(q2, 'zone')) === 'glade', 60000), 'B0. no flag: in the Glade')
  await sleep(6000)
  ok(!(await q2.evaluate(() => !!(window as any).__gladePads)), 'B1. no flag: no pads')
  await shot(q2, 'no-flag-glade')
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'ALL PASS')
process.exit(fails ? 1 : 0)
