// BETA M417: EDGE DURABILITY MILESTONES + the centre wear toast, on the live Ather page (1280x800, a FRESH context, never a real save).
// SETUP (stated): a raised Smithy, a Starwillow Pruner (no edge), 9 Venium, Forestry 9. Then real E + real clicks:
//   1. Forestry 9: Fit Venium -> the Edges tab reads 'Venium edge 30 / 30' + the milestone line (next: 10% at 10)
//   2. Forestry 10 (stated, reload): the kept edge keeps 30 / 30; the edge taken off (stated) and a NEW Venium fitted -> 33 / 33
//   3. the Wilds: the 33-edge set to warnAt+1 left (stated), a Starwillow pruned -> the warning as a CENTRE toast (prompt stack,
//      data-edge-call=warn) AND in the log after '+N Forestry · '; set to 1, another pruned -> 'broke away' the same two ways; 0 errors
//   npx tsx scripts/m417-edge-durability-check.mts [--url https://ather.games] [--out dir]
// SETUP (stated, not played): a raised Smithy on the plot, a Starwillow Pruner in hand (no edge), 6 Venium + 6 Eurleen in the bag
// (no player source for metal yet: s2 buys it on the Nyx side). Then, real E + real clicks:
//   1. E at the Smithy's bench -> the panel -> Edges tab -> Fit Venium: 3 Venium spent, the pruner's dial gets a PURPLE ring (full)
//   2. the Wilds: the edge set to warnAt+1 uses left (stated), a Starwillow pruned -> the warning line; set to 1, another pruned ->
//      it BREAKS AWAY: no edge, the pruner + its tier still in hand, no ring
//   3. home, E at the Smithy -> Fit Eurleen -> a GOLD ring; reload -> the Eurleen edge is still on, the gold ring still drawn; 0 errors
//   npx tsx scripts/m134-smithy-check.mts [--url https://ather.games] [--out dir]
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'fs'
import { parseWilds, type WildsMeta } from '../src/app/shimmer/open/ather/wilds'
import { type Zone } from '../src/app/shimmer/open/ather/forestry'
import { benchOf, type Room } from '../src/app/shimmer/open/ather/rooms'
import { EDGE_TEXT, edgeMaxAt, warnAt } from '../src/app/shimmer/open/ather/edges'
import { aimAt } from './lib/aim.mts'
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m417')
mkdirSync(out, { recursive: true })
const D = WILDS_DIR, idx = JSON.parse(readFileSync(D + 'tiles.json', 'utf8'))
// M446 s5c: v2's first-wilds holds no Starwillow (1912 Goldwoods), so the check's v1 pick threw (edesk 1207-025936). The offline v2
// parse now only finds a TILE with Starwillows (an entry for the waymark); the two trees pruned are ones the GAME holds there
// (window.__wildsNodes, as m159 / m353 do: the game's parse applies roads / keep-out / node zones the offline one does not).
type T2 = { id: string; x: number; z: number; kind: string }
const entry = (() => { for (const t of idx.tiles as { name: string; tx: number; ty: number; nodes: { i: number; j: number; zone: Zone }[] }[]) {
  try { const zm = new Map<string, Zone>(t.nodes.map(n => [`${n.i},${n.j}`, n.zone])), b = readFileSync(D + t.name + '.bin'), bio = readFileSync(D + t.name + '.biome')
    const W = parseWilds(JSON.parse(readFileSync(D + t.name + '.json', 'utf8')) as WildsMeta, new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), new Uint8Array(bio), (i, j) => zm.get(`${i},${j}`) ?? 'meadows')
    const sw = W.trees.filter(x => x.kind === 'starwillow' && Math.abs(x.x) < 400 && Math.abs(x.z) < 400)
    if (sw.length >= 4) return { tile: t.name, lx: sw[0].x + 6, lz: sw[0].z, wx: sw[0].x + 6 + t.tx * 1000, wz: sw[0].z + t.ty * 1000 } } catch { /* no tile data */ } }
  return null })()
if (!entry) { console.log('FAIL: no v2 tile with Starwillows'); process.exit(1) }
const lone = (all: T2[], skip: string[] = []) => all.find(t => t.kind === 'starwillow' && !skip.includes(t.id) && !all.some(o => o !== t && (Math.hypot(o.x - t.x, o.z - t.z) < 3 || (o.x > t.x && o.x < t.x + 15 && Math.abs(o.z - t.z) < 3))))
let sw1: T2 | undefined, sw2: T2 | undefined
const smith: Room = { id: 'smith-m417', kind: 'smith', x: -100, z: 100, q: 0, placedAt: 0, doneAt: 0, store: [] }
const res: Record<string, unknown> = { url, entry: entry.tile }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const ctx = await br.createBrowserContext()   // a fresh context: no real keeper's save
const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument((rooms: Room[]) => {
  if (localStorage.getItem('m417-seeded')) return; localStorage.setItem('m417-seeded', '1')
  localStorage.setItem('ather:shimmer:birthRune', 'star')
  const slots: unknown[] = Array(32).fill(null)
  slots[8] = { id: 'venium', n: 9 }
  localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
  localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms, chests: [], pieces: [] }))
  localStorage.setItem('open.skills.v1', JSON.stringify([{ id: 'forestry', level: 9, xp: 0 }, { id: 'prospecting', level: 4, xp: 0 }]))
  localStorage.setItem('open.tools.v1', JSON.stringify({ forestry: { toolId: 'starwillow_blade', usesRemaining: 200, speedBonus: 0.8, xpBonus: 1.35 } }))
  localStorage.removeItem('open.pruned.v1'); localStorage.removeItem('open.pruned.v1.ather2')
}, [smith])
const tools = () => p.evaluate(() => JSON.parse(localStorage.getItem('open.tools.v1') ?? '{}'))
const bagN = (id: string) => p.evaluate((x: string) => ((JSON.parse(localStorage.getItem('open.inv.v1') ?? '{}').slots ?? []) as ({ id: string; n: number } | null)[]).reduce((a, s) => a + (s?.id === x ? s.n : 0), 0), id)
const frame = async () => { try { await p.screenshot({ path: `${out}/_f.png` }) } catch { /* slow frame */ } }
const tp = async (x: number, z: number, yaw: number) => { await p.evaluate((a, b2, c) => (window as any).__ather.tp(a, b2, c), x, z, yaw); await sleep(1500); await frame(); await frame() }
const click = (sel: string) => p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return false; e.click(); return true }, sel)
const bodyText = () => p.evaluate(() => document.body.innerText)
const load = async () => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2500)
}
const fitAt = async (metal: 'venium' | 'eurleen', shot: string, keepOpen = false) => {
  const at = benchOf(smith); await tp(at.x, at.z - 1.2, 0)
  await aimAt(p, at.x, at.z, 0.6)
  await p.keyboard.press('e'); await sleep(1000)
  const panel = await p.evaluate(() => !!document.querySelector('[data-panel="bench"]'))
  const tab = await click('[data-bench-tab="edges"]'); await sleep(400)
  const fit = await click(`[data-edge-family="forestry"] [data-edge-metal="${metal}"] button`); await sleep(800)
  await p.screenshot({ path: `${out}/${shot}` }).catch(() => {})
  const on = await p.evaluate(() => document.querySelector('[data-edge-family="forestry"]')?.getAttribute('data-edge-on') ?? null)
  const row = await p.evaluate(() => (document.querySelector('[data-edge-family="forestry"]') as HTMLElement | null)?.innerText ?? '')
  if (!keepOpen) { await p.keyboard.press('Escape'); await sleep(600) }
  return { panel, tab, fit, on, row }
}
const setSkill = (lv: number) => p.evaluate((l: number) => localStorage.setItem('open.skills.v1', JSON.stringify([{ id: 'forestry', level: l, xp: 0 }, { id: 'prospecting', level: 4, xp: 0 }])), lv)
await load()
// 1. Forestry 9: a new Venium edge = 30
res.fit9 = await fitAt('venium', 'a-forestry9-venium30.png')
res.edge9 = (await tools()).forestry?.edge
// 2. Forestry 10 (stated), reload: the kept edge keeps 30; take it off (stated) and fit a NEW one -> 33
await setSkill(10); await load()
await click('[data-bench-tab="edges"]')
const at = benchOf(smith); await tp(at.x, at.z - 1.2, 0); await aimAt(p, at.x, at.z, 0.6); await p.keyboard.press('e'); await sleep(1000); await click('[data-bench-tab="edges"]'); await sleep(400)
res.kept10 = await p.evaluate(() => ({ row: (document.querySelector('[data-edge-family="forestry"]') as HTMLElement | null)?.innerText ?? '', ms: (document.querySelector('[data-edge-milestone="forestry"]') as HTMLElement | null)?.innerText ?? '', fresh: document.querySelector('[data-edge-family="forestry"] [data-edge-metal="venium"]')?.getAttribute('data-edge-new-uses') }))
await p.keyboard.press('Escape'); await sleep(600)
await p.evaluate(() => { const t = JSON.parse(localStorage.getItem('open.tools.v1') ?? '{}'); delete t.forestry.edge; localStorage.setItem('open.tools.v1', JSON.stringify(t)); window.dispatchEvent(new Event('open:tools')) }); await sleep(800)
res.fit10 = await fitAt('venium', 'b-forestry10-venium33.png', true)
res.ms10 = await p.evaluate(() => (document.querySelector('[data-edge-milestone="forestry"]') as HTMLElement | null)?.innerText ?? '')
await p.keyboard.press('Escape'); await sleep(600)
res.edge10 = (await tools()).forestry?.edge
// 3. the Wilds: warn, then break, each a centre toast + a separated log clause
await p.evaluate(e => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'm417', tile: e.tile, x: e.lx, y: 0, z: e.lz, biome: 2, made: 0 } }), entry)
await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 120000 }); await sleep(6000)
{ let all: T2[] = []
  for (let i = 0; i < 60; i++) { all = ((await p.evaluate((x, z) => (window as any).__wildsNodes?.(x, z, 400) ?? null, entry.wx, entry.wz)) as { trees: T2[] } | null)?.trees ?? []; if (all.some(t => t.kind === 'starwillow')) break; await frame(); await sleep(1000) }
  const near = (t: T2) => Math.hypot(t.x - entry.wx, t.z - entry.wz); all.sort((a, b) => near(a) - near(b))
  sw1 = lone(all); sw2 = sw1 && lone(all, [sw1.id]); res.sw1 = sw1?.id; res.sw2 = sw2?.id
  console.log(`   ${entry.tile}: the game holds ${all.filter(t => t.kind === 'starwillow').length} Starwillows near the entry; lone: ${sw1?.id}, ${sw2?.id}`) }
if (!sw1 || !sw2) { console.log('FAIL: the game holds no two lone Starwillows at the entry'); await br.close(); process.exit(1) }
const MAX = edgeMaxAt('venium', 10), WARN = warnAt('venium', MAX)
const setLeft = async (n: number) => { await p.evaluate((k: number, mx: number) => { const t = JSON.parse(localStorage.getItem('open.tools.v1') ?? '{}'); t.forestry.edge = { on: 'venium', left: { venium: k }, max: { venium: mx } }; localStorage.setItem('open.tools.v1', JSON.stringify(t)); window.dispatchEvent(new Event('open:tools')) }, n, MAX); await sleep(800) }
const chan = () => p.evaluate(() => (window as any).__ather.chan?.() ?? null)
const call = () => p.evaluate(() => { const e = document.querySelector('[data-edge-call]') as HTMLElement | null; return e ? { kind: e.getAttribute('data-edge-call'), text: e.innerText, inPrompt: !!e.closest('[data-hud="prompt"]') } : null })
const pruneOut = async (t: { id: string; x: number; z: number }) => {
  // M446 s5c: right after the travel the keeper can still be re-landed at the waymark (edesk 1207-030029: the first prune never
  // started), so stand + aim until the crosshair is really on this tree (m352's goTree), on up to four sides
  for (let k = 0; k < 12; k++) { const [dx, dz] = [[6, 0], [-6, 0], [0, 6], [0, -6]][k % 4]
    await tp(t.x + dx, t.z + dz, Math.PI / 2); await aimAt(p, t.x, t.z, 1.0)
    if (await p.evaluate(() => (window as any).__ather.aim?.() ?? null) === t.id) break; await sleep(1000) }
  res.aimed = [...((res.aimed as string[]) ?? []), String(await p.evaluate(() => (window as any).__ather.aim?.() ?? null))]
  await p.evaluate(() => (window as any).__ather.setMana(100))
  let started = false
  for (let i = 0; i < 6 && !started; i++) { await p.evaluate(() => (window as any).__ather.prune()); await sleep(500); started = !!(await chan()); if (!started) await frame() }
  for (let i = 0; i < 160 && await chan(); i++) { await p.evaluate(() => (window as any).__ather.setMana(100)); await frame() }
  await sleep(600)
  const c = await call()
  const log = await p.evaluate(() => [...document.querySelectorAll('[data-hud="messages"] *')].map(e => (e as HTMLElement).innerText).find(s => /\+\d+ Forestry/.test(s) && s.length < 300) ?? '')
  return { started, call: c, log }
}
await setLeft(WARN + 1)
res.prune1 = await pruneOut(sw1!)
await p.screenshot({ path: `${out}/c-warn-toast.png` }).catch(() => {})
res.left1 = (await tools()).forestry?.edge?.left?.venium
await sleep(5200); res.call1After = await call()   // the toast goes after EDGE_CALL_MS
await setLeft(process.argv.includes('--mut-left') ? MAX : 1)   // M446 s19 mutation: --mut-left leaves a full edge, so the broke legs must go RED
if (process.argv.includes('--mut-left')) { const l = (await tools()).forestry?.edge?.left?.venium; console.log(`   MUTATION --mut-left: edge left = ${l} (MAX ${MAX})`); if (l !== MAX) { console.log(`MUTATION NOT APPLIED: --mut-left wanted ${MAX}, read ${l}`); await br.close().catch(() => {}); process.exit(3) } }   // M446 s22: the mutator dies if its anchor misses
res.prune2 = await pruneOut(sw2!)
await p.screenshot({ path: `${out}/d-broke-toast.png` }).catch(() => {})
res.edge2 = (await tools()).forestry?.edge
res.errs = errs
console.log(JSON.stringify(res, null, 1))
type FitR = { panel: boolean; tab: boolean; fit: boolean; on: string; row: string }
type PR = { started: boolean; call: { kind: string; text: string; inPrompt: boolean } | null; log: string }
const f9 = res.fit9 as FitR, f10 = res.fit10 as FitR, k10 = res.kept10 as { row: string; ms: string; fresh: string }, p1 = res.prune1 as PR, p2 = res.prune2 as PR
const e9 = res.edge9 as { left: { venium: number } }, e10 = res.edge10 as { left: { venium: number }; max?: { venium: number } }
const warnLine = EDGE_TEXT.warn('venium', WARN), brokeLine = EDGE_TEXT.broke('venium')
const checks: [string, boolean][] = [
  ['Forestry 9: Fit Venium -> 30 / 30 (tab + save)', f9.fit && f9.on === 'venium' && f9.row.includes('Venium edge 30 / 30') && e9?.left?.venium === 30],
  ['Forestry 10: the kept edge keeps 30 / 30; a new one would be 33', k10.row.includes('Venium edge 30 / 30') && k10.fresh === '33'],
  ['Forestry 10: milestone line', k10.ms === EDGE_TEXT.milestone('Forestry', 10)],
  ['Forestry 10: a NEW Venium -> 33 / 33 (tab + save)', f10.fit && f10.on === 'venium' && f10.row.includes('Venium edge 33 / 33') && e10?.left?.venium === 33 && e10?.max?.venium === 33 && MAX === 33],
  ['warn: centre toast (prompt stack)', !!p1.call && p1.call.kind === 'warn' && p1.call.inPrompt && p1.call.text.includes(warnLine) && res.left1 === WARN],
  ['warn: in the log after a separator', /\+\d+ Forestry(\. Forestry \d+!)? · /.test(p1.log) && p1.log.includes(` · ${warnLine}`)],
  ['warn toast goes after a while', res.call1After === null],
  ['broke: centre toast (prompt stack)', !!p2.call && p2.call.kind === 'broke' && p2.call.inPrompt && p2.call.text.includes(brokeLine)],
  ['broke: in the log after a separator', p2.log.includes(` · ${brokeLine}`) && !(res.edge2 as { on?: string } | undefined)?.on],
  ['0 page errors', errs.length === 0],
]
for (const [n, c] of checks) console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`)
const pass = checks.every(c => c[1])
console.log(pass ? 'PASS: Forestry 9 Venium 30 -> Forestry 10 kept 30, new 33 -> warn + break as centre toasts and separated log lines, 0 errors' : `FAIL (${checks.filter(c => !c[1]).length})`)
await br.close(); process.exit(pass ? 0 : 1)
