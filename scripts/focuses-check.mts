// BETA M17: BLADES + SPIKES. On the live Ather page with real E: the Carpentry bench makes a Goldwood Blade, the Stonery's bench a
// Mana Spike (both equipped, open.tools.v1). In the Wilds, a Shimmeroak's prompt says its own mana with the Worn
// Pruner AND with the Goldwood Pruner (M136: both rung 1), less with a Shimmeroak Pruner (better than needed); pruning it pays the blade's xpBonus on top of the tree's XP and wears
// nothing (M133: tools are permanent): a save with the blade on its last use keeps it, whole; the bench refuses a second one and
// spends nothing; no panel or HUD line counts uses. SETUP (stated, not played): the two rooms stand raised, the
// bag holds the recipes, Forestry + Prospecting are level 5 (M354: 5 unlocks crafting Goldwood; no node gate since M136).
//   npx tsx scripts/focuses-check.mts [--url https://ather.games] [--out dir]
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'fs'
import { parseWilds, type WildsMeta } from '../src/app/shimmer/open/ather/wilds'
import { type Zone } from '../src/app/shimmer/open/ather/forestry'
import { benchOf, type Room } from '../src/app/shimmer/open/ather/rooms'
import { NODE_DEFS } from '../src/app/shimmer/world/resources'
import { TREE_DIAL, skillDial, manaNeed } from '../src/app/shimmer/open/ather/gather-dials'
import { rungOf } from '../src/app/shimmer/open/ather/focuses'
import { edgeDial } from '../src/app/shimmer/open/ather/edges'
import type { EquippedTool } from '../src/app/shimmer/engine/tools'
import { aimAt } from './lib/aim.mts'
import { loneTreeNear, solidEast } from './lib/lone-tree.mts'
import { heldPick } from './lib/game-node.mts'   // M446 s12
import { WK, presentMsg } from './lib/wilds-state.mts'   // M446 s11: v2 node-state keys (open.*.v1.ather2 / ather.nodes.v2.ather2)
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/focuses')
mkdirSync(out, { recursive: true })
const D = WILDS_DIR, idx = JSON.parse(readFileSync(D + 'tiles.json', 'utf8'))
const zm = new Map<string, Zone>(idx.tiles.find((t: { name: string }) => t.name === 'first-wilds').nodes.map((n: { i: number; j: number; zone: Zone }) => [`${n.i},${n.j}`, n.zone]))
const b = readFileSync(D + 'first-wilds.bin'), bio = readFileSync(D + 'first-wilds.biome')
const W = parseWilds(JSON.parse(readFileSync(D + 'first-wilds.json', 'utf8')) as WildsMeta, new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), new Uint8Array(bio), (i, j) => zm.get(`${i},${j}`) ?? 'meadows')
// a tree with a clear line on its east side (channel-check's rule), so standing 6 m east puts the crosshair on it
const lone = (k: string, skip: string[] = []) => W.trees.find(t => t.kind === k && !skip.includes(t.id) && !W.trees.some(o => o !== t && (Math.hypot(o.x - t.x, o.z - t.z) < 3 || (o.x > t.x && o.x < t.x + 15 && Math.abs(o.z - t.z) < 3))) && Math.abs(t.x) < 400 && Math.abs(t.z) < 400)!
// M446 s12: v2 first-wilds grows Goldwood only (lone() above finds no Shimmeroak): the two oaks are the nearest lone ones by the same
// rule in the nearest tile that grows them (lib/lone-tree.mts › loneTreeNear, 6 m of level ground east), and the run works the ones
// the GAME holds there (game-node.mts › heldPick: the same rule on the game's own lists)
const oakPick = loneTreeNear('shimmeroak', 6), oak2Pick = oakPick && loneTreeNear('shimmeroak', 6, [oakPick.id])
if (!oakPick || !oak2Pick) { console.log('FAIL (no two lone shimmeroaks in any near tile)'); process.exit(1) }
let oak: { id: string; x: number; z: number } = oakPick, oak2: { id: string; x: number; z: number } = oak2Pick
void lone
const carp: Room = { id: 'carpentry-fc', kind: 'carpentry', x: -100, z: 100, q: 0, placedAt: 0, doneAt: 0, store: [] }
const mason: Room = { id: 'stonemason-fc', kind: 'stonemason', x: -112, z: 100, q: 0, placedAt: 0, doneAt: 0, store: [] }
const res: Record<string, unknown> = { url, oak: oak?.id, oak2: oak2?.id }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
// M353: a level-LEVEL keeper pays skillManaCost on every node (0.15% a level), so the expected prompt mana is the game's own
// manaNeed(skillDial(edgeDial(dial, focus), LEVEL), rungOf(focus)), exact (same function, same float), never a hand-rounded number.
const LEVEL = 5
const oakMana = (t: EquippedTool | undefined) => manaNeed(skillDial(edgeDial(TREE_DIAL.shimmeroak, t), LEVEL), rungOf(t))
await p.evaluateOnNewDocument((rooms: Room[], LEVEL: number) => {
  if (sessionStorage.getItem('fc')) return; sessionStorage.setItem('fc', '1')
  localStorage.setItem('ather:shimmer:birthRune', 'star')
  const slots: unknown[] = Array(32).fill(null)
  slots[8] = { id: 'goldwood_plank', n: 10 }; slots[9] = { id: 'goldwood_bark', n: 6 }; slots[10] = { id: 'raw_mana_shard', n: 8 }
  localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
  localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms, chests: [], pieces: [] }))
  localStorage.setItem('open.skills.v1', JSON.stringify([{ id: 'forestry', level: LEVEL, xp: 0 }, { id: 'prospecting', level: LEVEL, xp: 0 }]))   // M354: level 5 unlocks the Goldwood tier (was 4)
  localStorage.removeItem('open.tools.v1'); localStorage.removeItem('open.pruned.v1'); localStorage.removeItem('open.pruned.v1.ather2')   // M446 s11: + the v2 copy
}, [carp, mason], LEVEL)
const read = (k: string) => p.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), k)
// Every HUD message line ([data-say]) / walkthrough card the page draws, with its page time (12-01): the XP line below is read
// from this record, so a toast that came and went between two slow frames still counts, and one never drawn still fails.
// (a string, not a function: tsx wraps named inner functions in __name, which does not exist in the page)
await p.evaluateOnNewDocument(`window.__seen = []; addEventListener('DOMContentLoaded', () => new MutationObserver(() => {
  const k = [...document.querySelectorAll('[data-say]')].map(e => e.textContent).join(' | ') + ([...document.querySelectorAll('[data-walk]')].map(e => ' walk=' + e.getAttribute('data-walk')).join(''))
  const l = window.__seen[window.__seen.length - 1]; if (k && (!l || l.k !== k)) window.__seen.push({ k: k.slice(0, 160), t: Math.round(performance.now()) })
}).observe(document.body, { subtree: true, childList: true, characterData: true }))`)
const tools = () => p.evaluate(() => (window as any).__ather.tools())
const frame = async () => { try { await p.screenshot({ path: `${out}/_f.png` }) } catch { /* slow frame */ } }
const tp = async (x: number, z: number, yaw: number) => { await p.evaluate((a, b2, c) => (window as any).__ather.tp(a, b2, c), x, z, yaw); await sleep(1500); await frame(); await frame() }
const click = (sel: string) => p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return false; e.click(); return true }, sel)
const bodyText = () => p.evaluate(() => document.body.innerText)
await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 })
await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2500)
// 1. the bench: Carpentry → Goldwood Blade, then Goldwood Spike (M185 s1: both at the carpenter; real E)
const bench = async (r: Room, focus: string) => {
  const at = benchOf(r); await tp(at.x, at.z - 1.2, 0)
  await aimAt(p, at.x, at.z, 0.6)
  await p.keyboard.press('e'); await sleep(1000)
  const panel = await p.evaluate(() => !!document.querySelector('[data-panel="bench"]'))
  await click(`[data-bench-tab="${focus.endsWith('_spike') ? 'spikes' : 'blades'}"]`); await sleep(300)   // M185 s1: the carpenter has BOTH tabs, so name the one   // bench tabs (11-20): tool focuses on their own tab
  const made = await click(`[data-focus="${focus}"] button`); await sleep(800)
  const txt = await bodyText(), usesText = /uses left|catches left|\d+ uses|never wears/.test(txt)
  if (focus === 'goldwood_blade') {   // M133: the same tier again is refused, nothing spent
    await click(`[data-focus="${focus}"] button`); await sleep(400)
    const left = (((await read('open.inv.v1'))?.slots ?? []) as ({ id: string; n: number } | null)[]).find(x => x?.id === 'goldwood_plank')?.n
    res.refusedLine = /You already have the Goldwood Pruner\./.test(await bodyText()); res.planksLeft = left; res.refused = res.refusedLine === true && left === 5
  }
  await p.keyboard.press('Escape'); await sleep(500)
  return { panel, made, usesText }
}
res.carpentry = await bench(carp, 'goldwood_blade')
res.stonery = await bench(carp, 'goldwood_spike')   // M185 s1 df664041: the spike's shaft is wood, made at the CARPENTRY bench (BENCH.prospecting), id goldwood_spike (mana_spike is the legacy alias)
const t1 = await tools(); res.toolsMade = { forestry: t1.forestry, prospecting: t1.prospecting }
res.bagAfter = (((await read('open.inv.v1'))?.slots ?? []) as ({ id: string; n: number } | null)[]).filter(Boolean).map(s => `${s!.id}x${s!.n}`)
// 2. the Wilds: the Shimmeroak's prompt with the blade, then with the Worn Blade (a re-load of the tools record)
// M446 s12: into the oaks' tile by a waymark in its own coords (re-sent till the keeper stands there), then the oaks the game holds
for (let i = 0; i < 8; i++) { await p.evaluate((t, x, z) => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'check', tile: t, x, y: 0, z, biome: 2, made: 0 } }), oakPick.tile, oakPick.lx + 6, oakPick.lz); await sleep(6000); const st = await p.evaluate(() => (window as any).__ather.zone() === 'wilds' && (window as any).__ather.state()); if (st && Math.hypot(st.px - oakPick.x - 6, st.pz - oakPick.z) < 30) break }
await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 120000 }); await sleep(6000)
{ const h1 = await heldPick(p, { ...oakPick, kind: 'shimmeroak' }, 'tree', solidEast(oakPick, 6)); if (h1) oak = h1
  const h2 = await heldPick(p, { ...oak2Pick, kind: 'shimmeroak' }, 'tree', n => n.id !== oak.id && solidEast(oak2Pick, 6)(n)); if (h2) oak2 = h2
  res.oak = oak.id; res.oak2 = oak2.id; res.oakTile = oakPick.tile; res.oakSwapped = [h1?.swapped ?? null, h2?.swapped ?? null] }
// M352 (12-01) took the "(N mana)" cost off the node prompt, so the cost is read where the game keeps it: __ather.gather().need =
// manaNeed(the node's skill-cut dial, the focus rung), live once the oak has a work record. One touch makes it (prune, then dry).
const need = async () => { for (let i = 0; i < 10; i++) { const g = await p.evaluate(() => (window as any).__ather.gather()); if (g && g.need != null) return g.need as number; await frame(); await sleep(300) } return -1 }
await tp(oak.x + 6, oak.z, Math.PI / 2); await p.evaluate(() => (window as any).__ather.setMana(100))
await p.evaluate(() => (window as any).__ather.prune()); await sleep(300); await p.evaluate(() => (window as any).__ather.setMana(0))
for (let i = 0; i < 20 && await p.evaluate(() => !!(window as any).__ather.chan?.()); i++) await frame()
const blade = t1.forestry
res.manaBlade = await need()
await p.evaluate(() => { localStorage.removeItem('open.tools.v1'); window.dispatchEvent(new Event('open:tools')) }); await sleep(800)
res.manaWorn = await need()
const hand = async (bl: unknown) => { await p.evaluate((x: unknown) => { const t = JSON.parse(localStorage.getItem('open.tools.v1') ?? '{}'); localStorage.setItem('open.tools.v1', JSON.stringify({ ...t, forestry: x })); window.dispatchEvent(new Event('open:tools')) }, bl); await sleep(800) }
await hand({ ...blade, toolId: 'shimmeroak_blade' }); res.manaBetter = await need()
res.want = { worn: oakMana(undefined), blade: oakMana(blade), better: oakMana({ ...blade, toolId: 'shimmeroak_blade' }) }
await hand(blade)
// 3. prune it with the blade: XP = the tree's + the blade's bonus, and NOTHING worn (M133)
const chan = () => p.evaluate(() => (window as any).__ather.chan?.() ?? null)
const pruneOut = async (t: { x: number; z: number }) => {
  await tp(t.x + 6, t.z, Math.PI / 2); await p.evaluate(() => (window as any).__ather.setMana(100))
  await p.evaluate(() => (window as any).__ather.prune()); await sleep(500)
  for (let i = 0; i < 160 && await chan(); i++) { await p.evaluate(() => (window as any).__ather.setMana(100)); await frame() }
  await sleep(800)
}
const seen0 = await p.evaluate(() => ((window as any).__seen ?? []).length) as number
await pruneOut(oak)
const base = NODE_DEFS.shimmeroak.xp, want = Math.round(base * 1.1)
// the line as the page DREW it (the observer above), not as the body reads seconds later: a 4 s toast is gone by the read when
// each frame takes ~5 s on a loaded EliteDesk (12-01: '+55 Forestry' drawn at t=220 s, read at t=231 s, three FAILs in a row)
res.xpLine = await p.evaluate((n: number) => ((window as any).__seen ?? []).slice(n).map((e: { k: string }) => (e.k.match(/\+(\d+) Forestry/) ?? [])[0]).find(Boolean) ?? '', seen0)
res.diag = await p.evaluate(() => ({ seen: (window as any).__seen?.slice(-10), now: Math.round(performance.now()), skills: localStorage.getItem('open.skills.v1'), tut: Object.keys(localStorage).filter(k => k.includes('tutorial')).map(k => `${k}=${(localStorage.getItem(k) ?? '').slice(0, 300)}`) }))
res.usesAfter = (await tools()).forestry
// 4. M133: a save whose blade stood on its last use: prune another Shimmeroak, the blade is still in hand, whole, nothing said
await p.evaluate((bl: { toolId: string }) => { const t = JSON.parse(localStorage.getItem('open.tools.v1') ?? '{}'); localStorage.setItem('open.tools.v1', JSON.stringify({ ...t, forestry: { ...bl, usesRemaining: 1 } })); window.dispatchEvent(new Event('open:tools')) }, blade); await sleep(800)
await pruneOut(oak2)
res.afterBreak = (await tools()).forestry
res.woreLine = /wore out|uses left/.test(await bodyText())
{ const rec = await p.evaluate((k: string) => JSON.parse(localStorage.getItem(k) ?? 'null'), WK('open.pruned.v1')); console.log(presentMsg('open.pruned.v1', rec)); res.oak2Pruned = rec !== null && Object.keys(rec).includes(oak2.id) }
await p.screenshot({ path: `${out}/focuses-end.png` }).catch(() => {})
// (a leveled keeper's hydration mismatch, React #418, counted apart here at first, is FIXED: GameHud mounted-guard 11-18, hydration-check)
const other = errs
res.errs = other
console.log(JSON.stringify(res, null, 1))
const c = res.carpentry as { panel: boolean; made: boolean }, s = res.stonery as typeof c, u = res.usesAfter as { toolId: string; usesRemaining: number }
const pass = c.panel && c.made && s.panel && s.made && t1.forestry?.toolId === 'goldwood_blade' && t1.prospecting?.toolId === 'goldwood_spike'
  && res.manaWorn === oakMana(undefined) && res.manaBlade === oakMana(blade) && res.manaBetter === oakMana({ ...blade, toolId: 'shimmeroak_blade' })
  && res.xpLine === `+${want} Forestry` && u?.toolId === 'goldwood_blade' && u.usesRemaining === t1.forestry.usesRemaining
  && res.oak2Pruned === true && (res.afterBreak as typeof u)?.toolId === 'goldwood_blade' && (res.afterBreak as typeof u).usesRemaining === t1.forestry.usesRemaining && res.woreLine === false
  && res.refused === true && c.usesText === false && s.usesText === false && other.length === 0
console.log(pass ? `PASS: pruner + spike made at their benches → Shimmeroak ${res.manaWorn} mana worn, ${res.manaBlade} Goldwood, ${res.manaBetter} Shimmeroak pruner → +${want} XP (×1.1) → nothing worn → a last-use save keeps it whole; the bench refuses a second` : 'FAIL')
await br.close(); process.exit(pass ? 0 : 1)
