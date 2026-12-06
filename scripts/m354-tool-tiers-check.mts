// BETA M354 (Alex 12-01): the skill's LEVEL unlocks crafting each focus tier: 5 = Goldwood, 10 = Shimmeroak, 20 = Starwillow
// (focuses.ts TIER_LEVEL; a pruner reads Forestry, a spike Prospecting). On the live Ather page, real E at a raised Carpentry:
// per keeper level 4 / 5 / 10 / 20 (SETUP stated, not played: open.skills.v1, a bag holding every recipe) the bench's Pruners
// and Spikes tabs show exactly the tiers above the level as locked (data-locked, the lark 12-01c "Opens at Forestry N" line, Make disabled); the level-4
// keeper's Goldwood click makes nothing and spends nothing; the level-5 keeper makes the Goldwood Pruner, the level-20 keeper the
// Starwillow Pruner and Spike.
// M354 s2 (Alex 12-01: gate rinsticks by Rinning level; focuses.ts RIN_LEVEL): a raised Rinnshop, Rinning = the same level. The
// Rinsticks tab shows Basic open, Glowfin locked below 5 ("Opens at Rinning 5"), Moonkoi below 10; L4's Glowfin click spends nothing,
// L5 makes the Glowfin Rinstick, L10 the Moonkoi Rinstick.
//   npx tsx scripts/m354-tool-tiers-check.mts [--url https://ather.games] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { benchOf, type Room } from '../src/app/shimmer/open/ather/rooms'
import { aimAt } from './lib/aim.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m354')
mkdirSync(out, { recursive: true })
const carp: Room = { id: 'carpentry-m354', kind: 'carpentry', x: -100, z: 100, q: 0, placedAt: 0, doneAt: 0, store: [] }
const shop: Room = { id: 'rinnshop-m354', kind: 'rinnshop', x: -100, z: 130, q: 0, placedAt: 0, doneAt: 0, store: [] }
const BAG: [string, number][] = [['goldwood_plank', 20], ['goldwood_bark', 9], ['shimmeroak_plank', 20], ['amber_sap', 9], ['starwillow_branch', 30], ['starwillow_sap', 9], ['raw_mana_shard', 40],
  ['shimmerscale', 9], ['clickclaw', 9], ['glowfin', 9], ['ribboneel', 9], ['moonkoi', 9], ['pearlshell', 9], ['crystal_rinn', 9]]
const RINS = ['basic_rinstick', 'glowfin_rinstick', 'moonkoi_rinstick'], RIN_NEED = [0, 5, 10]
const BLADES = ['goldwood_blade', 'shimmeroak_blade', 'starwillow_blade'], SPIKES = ['goldwood_spike', 'shimmeroak_spike', 'starwillow_spike']
const NEED = [5, 10, 20]
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = [], errs: string[] = []
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails.push(m) }
for (const level of [4, 5, 10, 20]) {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument((rooms: Room[], bag: [string, number][], lv: number) => {
    if (sessionStorage.getItem('m354')) return; sessionStorage.setItem('m354', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    const slots: unknown[] = Array(32).fill(null); bag.forEach(([id, n], i) => { slots[8 + i] = { id, n } })
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms, chests: [], pieces: [] }))
    localStorage.setItem('open.skills.v1', JSON.stringify([{ id: 'forestry', level: lv, xp: 0 }, { id: 'prospecting', level: lv, xp: 0 }, { id: 'rinning', level: lv, xp: 0 }]))
    localStorage.removeItem('open.tools.v1')
  }, [carp, shop], BAG, level)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2500)
  const at = benchOf(carp); await p.evaluate((a, b, c) => (window as any).__ather.tp(a, b, c), at.x, at.z - 1.2, 0); await sleep(1500)
  await aimAt(p, at.x, at.z, 0.6)
  await p.keyboard.press('e'); await sleep(1000)
  ok(await p.evaluate(() => !!document.querySelector('[data-panel="bench"]')), `L${level}: the bench panel opens`)
  const rows = async (tab: string, ids: string[]) => {
    await p.evaluate(t => document.querySelector<HTMLElement>(`[data-bench-tab="${t}"]`)?.click(), tab); await sleep(400)
    return p.evaluate((xs: string[]) => xs.map(id => { const e = document.querySelector(`[data-focus="${id}"]`); return { id, locked: e?.getAttribute('data-locked') ?? null, need: e?.querySelector('[data-focus-need]')?.textContent ?? null, disabled: !!e?.querySelector('button')?.disabled } }), ids)
  }
  for (const [tab, ids, skill] of [['blades', BLADES, 'Forestry'], ['spikes', SPIKES, 'Prospecting']] as const) {
    const rs = await rows(tab, [...ids])
    rs.forEach((r, i) => {
      const want = level < NEED[i]
      ok(want ? r.locked === 'level' && r.need === `Opens at ${skill} ${NEED[i]}` && r.disabled : r.locked === null && r.need === null && !r.disabled, `L${level}: ${r.id} ${want ? `locked ("Opens at ${skill} ${NEED[i]}", Make disabled)` : 'open'} [${JSON.stringify(r)}]`)
    })
    await p.screenshot({ path: `${out}/L${level}-${tab}.png` })
  }
  const tools = () => p.evaluate(() => (window as any).__ather.tools())
  const planks = () => p.evaluate(() => (JSON.parse(localStorage.getItem('open.inv.v1') ?? '{}').slots ?? []).find((x: any) => x?.id === 'goldwood_plank')?.n)
  const make = async (tab: string, id: string) => { await p.evaluate(t => document.querySelector<HTMLElement>(`[data-bench-tab="${t}"]`)?.click(), tab); await sleep(300); await p.evaluate(i => document.querySelector<HTMLElement>(`[data-focus="${i}"] button`)?.click(), id); await sleep(800) }
  if (level === 4) {
    await make('blades', 'goldwood_blade')
    const t = await tools()
    ok(t?.forestry?.toolId !== 'goldwood_blade' && await planks() === 20, `L4: clicking the locked Goldwood Pruner makes nothing, spends nothing [${t?.forestry?.toolId}]`)
  }
  if (level === 5) { await make('blades', 'goldwood_blade'); ok((await tools())?.forestry?.toolId === 'goldwood_blade', 'L5: makes the Goldwood Pruner') }
  if (level === 20) {
    await make('blades', 'starwillow_blade'); await make('spikes', 'starwillow_spike'); const t = await tools()
    ok(t?.forestry?.toolId === 'starwillow_blade' && t?.prospecting?.toolId === 'starwillow_spike', `L20: makes the Starwillow Pruner + Spike [${t?.forestry?.toolId} ${t?.prospecting?.toolId}]`)
    await p.screenshot({ path: `${out}/L20-made.png` })
  }
  // M354 s2: the Rinnshop's rinsticks by Rinning level
  await p.keyboard.press('Escape'); await sleep(600)
  const sb = benchOf(shop); await p.evaluate((a, b, c) => (window as any).__ather.tp(a, b, c), sb.x, sb.z - 1.2, 0); await sleep(1500)
  await aimAt(p, sb.x, sb.z, 0.6)
  await p.keyboard.press('e'); await sleep(1000)
  ok(await p.evaluate(() => !!document.querySelector('[data-panel="bench"]')), `L${level}: the Rinnshop bench opens`)
  await p.evaluate(() => document.querySelector<HTMLElement>('[data-bench-tab="rinsticks"]')?.click()); await sleep(400)
  const rr = await p.evaluate((xs: string[]) => xs.map(id => { const e = document.querySelector(`[data-rinstick="${id}"]`); return { id, row: !!e, locked: e?.getAttribute('data-locked') ?? null, need: e?.querySelector('[data-rinstick-need]')?.textContent ?? null, disabled: !!e?.querySelector('button')?.disabled } }), RINS)
  rr.forEach((r, i) => {
    const want = level < RIN_NEED[i]
    ok(r.row && (want ? r.locked === 'level' && r.need === `Opens at Rinning ${RIN_NEED[i]}` && r.disabled : r.locked === null && r.need === null && !r.disabled), `L${level}: ${r.id} ${want ? `locked ("Opens at Rinning ${RIN_NEED[i]}", Make disabled)` : 'open'} [${JSON.stringify(r)}]`)
  })
  await p.screenshot({ path: `${out}/L${level}-rinsticks.png` })
  const glowfins = () => p.evaluate(() => (JSON.parse(localStorage.getItem('open.inv.v1') ?? '{}').slots ?? []).find((x: any) => x?.id === 'glowfin')?.n)
  const makeRin = async (id: string) => { await p.evaluate(i => document.querySelector<HTMLElement>(`[data-rinstick="${i}"] button`)?.click(), id); await sleep(800) }
  if (level === 4) { await makeRin('glowfin_rinstick'); const t = await tools(); ok(t?.rinning?.toolId !== 'glowfin_rinstick' && await glowfins() === 9, `L4: clicking the locked Glowfin Rinstick makes nothing, spends nothing [${t?.rinning?.toolId}]`) }
  if (level === 5) { await makeRin('glowfin_rinstick'); ok((await tools())?.rinning?.toolId === 'glowfin_rinstick', 'L5: makes the Glowfin Rinstick') }
  if (level === 10) { await makeRin('moonkoi_rinstick'); ok((await tools())?.rinning?.toolId === 'moonkoi_rinstick', 'L10: makes the Moonkoi Rinstick'); await p.screenshot({ path: `${out}/L10-rin-made.png` }) }
  await ctx.close()
}
ok(errs.length === 0, `no page errors [${errs.join(' | ')}]`)
await br.close()
console.log(fails.length ? `M354: ${fails.length} FAIL` : 'M354: ALL PASS')
process.exit(fails.length ? 1 : 0)
