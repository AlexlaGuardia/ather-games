// ── Prod check for Wilds forestry (2026-11-15, world): zones grow the Ather's four trees and E prunes one ───────────
// Picks a real goldwood + shimmeroak off the start tile (the same parser the page runs). From 6 m it aims at the goldwood
// and prunes through the click's own path (__ather.prune): logs land in the bag, a timer in open.pruned.v1, mana is spent.
// From 14 m nothing is aimed. A shimmeroak takes a Forestry 1 keeper (M136: no level gate). Screenshots to --out.   npx tsx scripts/forestry-check.mts [--out dir]
import { collect } from './lib/loot.mts'
import puppeteer from 'puppeteer-core'
import { aimAt } from './lib/aim.mts'
import { WK, presentMsg } from './lib/wilds-state.mts'   // M446 s11: v2 node-state keys (open.*.v1.ather2)
import { loneTree, loneTreeNear, solidEast } from './lib/lone-tree.mts'
import { heldPick } from './lib/game-node.mts'   // M446 s12: aim at the Shimmeroak the GAME holds
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const out = flag('--out', '/tmp'), url = flag('--url', 'https://ather.games')
// M133: the pick reads the GAME'S ground (lib/lone-tree.mts): the old one stood the keeper in a cloud void pit
// M446 s12: v2 first-wilds grows Goldwood only: the Shimmeroak is the nearest lone one by the same rule (w1_0 on 12-07), and the run
// works the one the GAME holds there (heldPick: same rule on the game's lists)
const gold = loneTree('goldwood'), oakPick = loneTreeNear('shimmeroak')
if (!oakPick) { console.log('FAIL (no lone shimmeroak in any near tile)'); process.exit(1) }
let oak: { id: string; x: number; z: number } = oakPick
const res: Record<string, unknown> = { gold: gold?.id, oakPick: `${oakPick.id} (${oakPick.tile})` }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const p = await br.newPage(); await p.setViewport({ width: 1100, height: 680 })
await p.evaluateOnNewDocument(() => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }));   /* M68 s3a: past the tutorial, so the worn pruner + spike are lit */  localStorage.removeItem('open.pruned.v1'); localStorage.removeItem('open.skills.v1'); localStorage.removeItem('open.inv.v1') })
await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 120000 })
await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 120000 }); await sleep(2000)
for (let i = 0; i < 20 && (await p.evaluate(() => (window as any).__ather.zone())) !== 'wilds'; i++) { await p.evaluate(() => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 2, made: 0 } })); await sleep(4000) }   // the index can still be loading: re-send
await sleep(9000)
// stand `d` metres east of a tree, facing it (yaw π/2 looks west), so the crosshair sits on the trunk
// ⚠ headless renders a frame only when asked (a screenshot forces one): the aim is computed IN the frame loop, so read it
// after a forced frame or it is the PREVIOUS spot's answer (the first runs read every aim one view late, 11-15)
const frame = async () => { try { await p.screenshot({ path: `${out}/_frame.png` }) } catch { /* slow frame */ } }
const aimFrom = async (t: { x: number; z: number }, d: number) => { await p.evaluate((x, z) => (window as any).__ather.tp(x, z, Math.PI / 2), t.x + d, t.z); await sleep(3000); for (let i = 0; i < (d < 10 ? 25 : 2); i++) { await aimAt(p, t.x, t.z, 1.0); await frame(); if (await p.evaluate(() => (window as any).__ather.aim())) break; await sleep(500) } }
await p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => d.textContent?.includes('Click to play')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' })
// FROM A DISTANCE (Alex 11-15: "click a tree from about 10 blocks out"): 6 m off, aim, prune (the click's own path)
await aimFrom(gold, 6)
res.aimGold = await p.evaluate(() => (window as any).__ather.aim())
try { await p.screenshot({ path: `${out}/forestry-1-aim.png` }) } catch { /* slow frame */ }
const mana0 = await p.evaluate(() => (window as any).__ather.mana())
await p.evaluate(() => (window as any).__ather.prune()); await sleep(450)
try { await p.screenshot({ path: `${out}/forestry-2-channel.png` }) } catch { /* slow frame */ }
res.chanStarted = await p.evaluate(() => (window as any).__ather.chan?.())
for (let i = 0; i < 80 && await p.evaluate(() => !!(window as any).__ather.chan?.()); i++) { try { await p.screenshot({ path: `${out}/_frame.png` }) } catch { /* slow frame */ } }   // gathering is a CHANNEL now (channel.ts): wait for the last chip
try { await p.screenshot({ path: `${out}/forestry-3-drops.png` }) } catch { /* slow frame */ }
await sleep(1500); await collect(p, async () => { try { await p.screenshot({ path: `${out}/_frame.png` }) } catch { /* slow */ } })   // M141: the yield lies on the ground
res.manaSpent = +(mana0 - (await p.evaluate(() => (window as any).__ather.mana()))).toFixed(1)
res.afterGold = await p.evaluate((PK: string) => ({ prunedRec: localStorage.getItem(PK) !== null, pruned: Object.keys(JSON.parse(localStorage.getItem(PK) ?? '{}')), inv: (JSON.parse(localStorage.getItem('open.inv.v1') ?? '{"slots":[]}').slots as ({ id: string; n: number } | null)[]).filter(Boolean).map(s => `${s!.id}x${s!.n}`) }), WK('open.pruned.v1'))
// out of reach: 14 m off, nothing is aimed
await aimFrom(gold, 14)
res.aimFar = await p.evaluate(() => (window as any).__ather.aim())
// M136: no level gate, a shimmeroak at Forestry 1 is worked (it leaves a record: its reset timer runs)
// M446 s12: into the oak's tile by a waymark in its own coords, then the oak the game holds
for (let i = 0; i < 8; i++) { await p.evaluate((t, x, z) => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'check', tile: t, x, y: 0, z, biome: 2, made: 0 } }), oakPick.tile, oakPick.lx + 5, oakPick.lz); await sleep(6000); const s = await p.evaluate(() => (window as any).__ather.state()); if (Math.hypot(s.px - oakPick.x - 5, s.pz - oakPick.z) < 30) break }
const held = await heldPick(p, { ...oakPick, kind: 'shimmeroak' }, 'tree', solidEast(oakPick, 5)); res.oakHeld = held && `${held.id}${held.swapped ? ' (swapped)' : ''}`
if (held) oak = held
await aimFrom(oak, 5)
res.aimOak = await p.evaluate(() => (window as any).__ather.aim())
await p.evaluate(() => (window as any).__ather.prune())
res.oakRec = await p.evaluate((k: string) => localStorage.getItem(k) !== null, WK('open.gather.v1')); console.log(presentMsg('open.gather.v1', res.oakRec ? {} : null))
res.afterOak = await p.evaluate((k: string) => Object.keys(JSON.parse(localStorage.getItem(k) ?? '{}')), WK('open.gather.v1'))
console.log(JSON.stringify(res))
const a = res.afterGold as { prunedRec: boolean; pruned: string[]; inv: string[] }
console.log(presentMsg('open.pruned.v1', a.prunedRec ? {} : null))
// the mana check allows for the refill over the ~4 s between the two readings
const pass = a.prunedRec && res.oakRec === true && res.aimGold === gold.id && a.pruned.includes(gold.id) && a.inv.some(x => x.startsWith('goldwood_log')) && !a.inv.some(x => x.startsWith('worn_blade'))   /* tools live in the sockets now (stance, 11-15), never the bag */
  && (res.manaSpent as number) > -2 && res.aimFar === null && res.aimOak === oak.id && (res.afterOak as string[]).includes(`tree:${oak.id}`)
console.log(pass ? 'PASS' : 'FAIL'); await br.close(); process.exit(pass ? 0 : 1)
