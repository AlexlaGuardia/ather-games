// M281 (RULED athernyx ab40dea): Pure Mana Core = rare, Ather Crystal = very rare drop from a LARGE mana seep; a small seep never.
// A fresh anonymous context (never Alex's save), phone 390. Forced rolls via window.__ather.seepRoll: a large seep + forced 0 pays an Ather
// Crystal, + forced 0.02 a Pure Mana Core, + forced 0.5 neither; a small seep with forced 0 pays neither. Recipes are unit-tested (m281-seep-drops.test.ts).
//   npx tsx scripts/m281-seep-drops-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
import { readFileSync, existsSync } from 'fs'
import { parseWilds, BIOME, type WildsMeta } from '../src/app/shimmer/open/ather/wilds'
import type { Zone } from '../src/app/shimmer/open/ather/forestry'
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
import { aimGameNode } from './lib/game-node.mts'   // M446 s9: aim at the seep the GAME holds (s6 lib)
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const origin = flag('--url', 'https://ather.games'), noWilds = process.argv.includes('--no-wilds'), phoneOnly = process.argv.includes('--phone-only'), deskOnly = process.argv.includes('--desk-only')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const TUT = { v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: [], gifts: ['pruner', 'spike'], b2: 'none', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const BAG = { v: 1, slots: Array(32).fill(null), gifts: ['bait1'] }
const TOOLS = { prospecting: { toolId: 'goldwood_spike', usesRemaining: 40, speedBonus: 0.9, xpBonus: 1.1 } }

// a seep of each size with clear ground 5 m off (the page's own parser + the zone layer, as prospect-check)
type Pick = { tile: string; tx: number; ty: number; cx: number; cz: number; cy: number; s: number; sx: number; sz: number; sy: number; id: string }
// outcrop nodes (':o') first: a grid node (':c') can sit in a cloud void the page drops (M41), which the bare parser here keeps
function pickNode(kind: string, skip = 0): Pick | null { return pickNodeOf(kind, true, skip) ?? pickNodeOf(kind, false, skip) }
function pickNodeOf(kind: string, outcrop: boolean, skip = 0): Pick | null {
  let seen = 0
  const D = WILDS_DIR
  const index = JSON.parse(readFileSync(D + 'tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number; nodes: { i: number; j: number; zone?: Zone }[] }[] }
  for (const t of index.tiles) {
    if (!existsSync(D + t.name + '.bin')) continue
    const meta = JSON.parse(readFileSync(D + t.name + '.json', 'utf8')) as WildsMeta
    const b = readFileSync(D + t.name + '.bin'), bio = readFileSync(D + t.name + '.biome')
    const zm = new Map(t.nodes.map(n => [`${n.i},${n.j}`, n.zone ?? 'meadows']))
    const W = parseWilds(meta, new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), new Uint8Array(bio), (i, j) => (zm.get(`${i},${j}`) ?? 'meadows') as Zone, undefined, false)   // M446 s9: v2 parses relief OFF (wildsRelief), as the game
    for (const c of W.crystals) {
      if (c.kind !== kind || c.id.includes(':o') !== outcrop) continue
      for (let a = 0; a < 8; a++) {
        const sx = c.x + Math.cos(a * Math.PI / 4) * 5, sz = c.z + Math.sin(a * Math.PI / 4) * 5, sy = W.heightAt(sx, sz)
        if (W.biomeAt(sx, sz) === BIOME.water || sy < meta.waterY + 0.6 || Math.abs(sy - c.y) > 1.2) continue
        if (W.trees.some(tr => Math.hypot(tr.x - sx, tr.z - sz) < 2.5) || W.crystals.some(o => o !== c && Math.hypot(o.x - sx, o.z - sz) < 2.5)) continue
        if (seen++ < skip) break
        return { tile: t.name, tx: t.tx, ty: t.ty, cx: c.x, cz: c.z, cy: c.y, s: c.s, sx, sz, sy, id: c.id }
      }
    }
  }
  return null
}

// M287 (11-29): a ground drop LIVES 90 s, so an earlier case's pile (left on another tile by the travel) runs out mid-case and read as a
// NEGATIVE delta (11-30: seep_s shards -3, crystal -1). Count only THIS seep's piles (drop id = <node>:<node id>:<cycle>:<k>, stacked ids kept).
const count = (p: Page, id: string, node: string) => p.evaluate((id, node) => { try {
  const bag = (JSON.parse(localStorage.getItem('open.inv.v1') ?? 'null')?.slots ?? []).filter((s: any) => s?.id === id).reduce((a: number, s: any) => a + s.n, 0)
  const ground = Object.keys(localStorage).filter(k => k.startsWith('open.loot.v1')).flatMap(k => { const v = JSON.parse(localStorage.getItem(k) ?? 'null'); return Array.isArray(v) ? v : v?.drops ?? [] }).filter((l: any) => l?.item === id && [l.id, ...(l.ids ?? [])].some((d: string) => typeof d === 'string' && d.includes(`:${node}:`))).reduce((a: number, l: any) => a + l.n, 0)
  return bag + ground } catch { return -1 } }, id, node)
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ARGS })
const p = await (await br.createBrowserContext()).newPage()
await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)))
await p.evaluateOnNewDocument((s: any) => {
  if (sessionStorage.getItem('m281-seeded')) return
  sessionStorage.setItem('m281-seeded', '1')
  localStorage.setItem('ather:shimmer:birthRune', 'star')
  localStorage.setItem('open.tutorial.v1', JSON.stringify(s.TUT))
  localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
  localStorage.setItem('open.tools.v1', JSON.stringify(s.TOOLS))
  localStorage.setItem('open.inv.v1', JSON.stringify(s.BAG))
  for (const k of ['open.mined.v1', 'open.gather.v1']) localStorage.removeItem(k)
}, { TUT, TOOLS, BAG } as any)
await p.goto(`${origin}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 240000 })
for (let i = 0; i < 40; i++) { await sleep(2000); if (await p.$('[data-dial-btn="prospecting"]')) { await sleep(3000); break } }
await dismissStartCard(p).catch(() => {})
await p.waitForFunction(() => !!(window as any).__ather?.mine && !!(window as any).__ather?.seepRoll, { timeout: 120000 })
const unveil = () => p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => d.textContent?.includes('Click to play')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' })
await unveil()
// M501 s4 (learn the trade): a large seep is learned at Prospecting 6, Pure Mana Core at 18, Ather Crystal at 30: this check's keeper knows them all
await p.evaluate(() => (window as any).__ather.skillTo?.('prospecting', 30))
const frame = async () => { try { await p.screenshot() } catch { /* slow */ } }
const goAim = async (P: Pick) => {
  for (let i = 0; i < 40 && ((await p.evaluate(() => (window as any).__ather.zone())) !== 'wilds' || i === 0); i++) {
    await p.evaluate((P) => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'check', tile: P.tile, x: P.sx, y: P.sy, z: P.sz, biome: 4, made: 0 } }), P)
    await sleep(4000); if ((await p.evaluate(() => (window as any).__ather.zone())) === 'wilds' && i > 0) break
  }
  await sleep(8000)
  const TM = 1000, wx = P.sx + P.tx * TM, wz = P.sz + P.ty * TM, dx = P.cx + P.tx * TM - wx, dz = P.cz + P.ty * TM - wz
  const yaw = Math.atan2(-dx, -dz), pitch = -Math.atan2(P.sy + 1.6 - (P.cy + 0.55 * P.s), Math.hypot(dx, dz))
  let aimed: { id: string; kind: string } | null = null
  for (let i = 0; i < 12 && aimed?.id !== P.id; i++) {
    await p.evaluate((a) => { const A = (window as any).__ather; A.tp(a.wx, a.wz, a.yaw); A.look(a.yaw, a.pitch) }, { wx, wz, yaw, pitch }); await sleep(2500)
    await p.evaluate((a) => (window as any).__ather.look(a.yaw, a.pitch), { yaw, pitch }); for (let j = 0; j < 3; j++) await frame()
    aimed = await p.evaluate(() => (window as any).__ather.crystal())
  }
  return aimed
}
// [kind, which seep of that kind, forced roll, want ather, want pure]
const CASES: [string, number, number, number, number][] = [['seep_l', 0, 0.001, 1, 0], ['seep_l', 1, 0.02, 0, 1], ['seep_l', 2, 0.5, 0, 0], ['seep_s', 0, 0.001, 0, 0]]
const used = new Set<string>()
for (const [kind, nth, roll, wantA, wantP] of CASES) {
  const P = pickNode(kind, nth); if (!P) { ok(false, `no ${kind} #${nth} in the tiles`); continue }
  let aimed = await goAim(P)
  // M446 s9: the offline id is often not one the game holds (s6 game-node.mts); aim at the game's nearest seep of this kind instead
  if (aimed?.id !== P.id) { const G = await aimGameNode(p, P.cx + P.tx * 1000, P.cz + P.ty * 1000, kind, { skip: used }); if (G) { aimed = await p.evaluate(() => (window as any).__ather.crystal()); P.id = G.id } }
  if (aimed) used.add(aimed.id)
  ok(aimed?.id === P.id && aimed.kind === kind, `aimed at ${kind} #${nth} (${JSON.stringify(aimed)})`)
  await p.evaluate((u) => (window as any).__ather.seepRoll(u), roll)
  const a0 = await count(p, 'ather_crystal', P.id), p0 = await count(p, 'pure_mana_core', P.id), s0 = await count(p, 'raw_mana_shard', P.id)
  await p.evaluate(() => (window as any).__ather.mine())
  for (let i = 0; i < 6; i++) await frame()
  for (let i = 0; i < 150 && await p.evaluate(() => !!(window as any).__ather.chan?.()); i++) await frame()
  await sleep(1500)
  const dA = (await count(p, 'ather_crystal', P.id)) - a0, dP = (await count(p, 'pure_mana_core', P.id)) - p0, dS = (await count(p, 'raw_mana_shard', P.id)) - s0
  ok(dS >= 1, `${kind} #${nth} roll ${roll}: shards +${dS}`)
  ok(dA === wantA && dP === wantP, `${kind} #${nth} roll ${roll}: Ather Crystal +${dA} (want ${wantA}), Pure Mana Core +${dP} (want ${wantP})`)
}
await p.evaluate(() => (window as any).__ather.seepRoll(null))
ok(errs.length === 0, `0 page errors ${errs.slice(0, 2).join(' | ')}`)
await br.close()
console.log(fails ? `FAIL ${fails}` : 'PASS'); process.exit(fails ? 1 : 0)
