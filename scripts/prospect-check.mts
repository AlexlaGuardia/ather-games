// ── Check for Wilds PROSPECTING (2026-11-16, sprites; Alex: the crystal ladder by zone). Finds a low-gem node (earth/water; was raw mana)
// on a real tile with clear ground 5 m off it (the page's own parser + the zone layer), travels a fresh keeper there,
// stands and aims at it, prospects (stowed hands, the Worn Spike), then reads the bag (blankstone + raw shards) and that
// the node now reads as growing back. Also shoots the node close, before and after. ⚠ Headless draws a frame only when
// asked: the script forces frames with screenshots (the channel and the arrival ride frames).
//   npx tsx scripts/prospect-check.mts [--url http://localhost:3202] [--out dir]
import { collect } from './lib/loot.mts'
import { wildsAt } from './lib/wilds-tp.mts'
import puppeteer from 'puppeteer-core'
import { readFileSync, existsSync } from 'fs'
import { parseWilds, BIOME, type WildsMeta } from '../src/app/shimmer/open/ather/wilds'
import type { Zone } from '../src/app/shimmer/open/ather/forestry'
import { CRYSTAL_ITEM, type CrystalKind } from '../src/app/shimmer/open/ather/prospecting'
import { WK, presentMsg } from './lib/wilds-state.mts'   // M446 s11: v2 node-state keys (open.*.v1.ather2 / ather.nodes.v2.ather2)
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
// M305 leftovers 11-30: the Wilds hold NO raw-mana nodes any more (M185: the four gems are the mining nodes; M281 s2 retired
// pure/ather). The check now prospects the LOW gems the worn spike still works one rung low (gather-dials.ts: SLOW): Dinloid
// (earth) or Aqual (water). Pass = blankstone + that gem's crystal, the node reads mined. Asserts otherwise unchanged.
const KINDS: CrystalKind[] = ['earth', 'water']
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const out = flag('--out', '/tmp'), url = flag('--url', 'https://ather.games')
const D = WILDS_DIR
const index = JSON.parse(readFileSync(D + 'tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number; nodes: { i: number; j: number; zone?: Zone }[] }[] }
const picks: NonNullable<typeof pick>[] = []
let pick: { tile: string; tx: number; ty: number; cx: number; cz: number; cy: number; s: number; sx: number; sz: number; sy: number; id: string; kind: CrystalKind } | null = null
for (const t of index.tiles) {
  if (picks.length >= 6) break
  pick = null
  if (!existsSync(D + t.name + '.bin')) continue
  const meta = JSON.parse(readFileSync(D + t.name + '.json', 'utf8')) as WildsMeta
  const b = readFileSync(D + t.name + '.bin'), bio = readFileSync(D + t.name + '.biome')
  const zm = new Map(t.nodes.map(n => [`${n.i},${n.j}`, n.zone ?? 'meadows']))
  const W = parseWilds(meta, new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), new Uint8Array(bio), (i, j) => (zm.get(`${i},${j}`) ?? 'meadows') as Zone)
  for (const c of W.crystals) {
    if (pick || !KINDS.includes(c.kind)) continue
    for (let a = 0; a < 8 && !pick; a++) {
      const sx = c.x + Math.cos(a * Math.PI / 4) * 5, sz = c.z + Math.sin(a * Math.PI / 4) * 5, sy = W.heightAt(sx, sz)
      if (W.biomeAt(sx, sz) === BIOME.water || sy < meta.waterY + 0.6 || Math.abs(sy - c.y) > 1.2) continue
      if (W.trees.some(tr => Math.hypot(tr.x - sx, tr.z - sz) < 2.5) || W.crystals.some(o => o !== c && Math.hypot(o.x - sx, o.z - sz) < 2.5)) continue
      pick = { tile: t.name, tx: t.tx, ty: t.ty, cx: c.x, cz: c.z, cy: c.y, s: c.s, sx, sz, sy, id: c.id, kind: c.kind }
    }
  }
  if (pick) picks.push(pick)   // one candidate a tile: the check's parse lacks the page's clearings / edits / roads, so a node may not stand live
}
pick = picks[0] ?? null
if (!pick) { console.log('no low-gem (earth/water) node with clear ground found'); process.exit(1) }
const TM = 1000
const aimOf = (P: NonNullable<typeof pick>) => { const wx = P.sx + P.tx * TM, wz = P.sz + P.ty * TM, cwx = P.cx + P.tx * TM, cwz = P.cz + P.ty * TM
  const dx = cwx - wx, dz = cwz - wz; return { wx, wz, yaw: Math.atan2(-dx, -dz), pitch: -Math.atan2(P.sy + 1.6 - (P.cy + 0.55 * P.s), Math.hypot(dx, dz)) } }
let P = pick, ITEM = CRYSTAL_ITEM[P.kind], { wx, wz, yaw, pitch } = aimOf(P)
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e)))
await p.evaluateOnNewDocument(() => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }));   /* M68 s3a: past the tutorial, so the worn pruner + spike are lit */  for (const k of ['open.inv.v1', 'open.skills.v1', 'open.mined.v1']) localStorage.removeItem(k) })
await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 })
await p.waitForFunction(() => !!(window as any).__ather?.mine, { timeout: 180000 }); await sleep(2000)
// M501 s4 (learn the trade): a fresh keeper knows only Prospecting-1 kinds; this check's keeper knows them all (M446 s20)
await p.evaluate(() => (window as any).__ather.skillTo?.('prospecting', 30))
// __ather.mine exists at mount but the Wilds index/network/tiles load after it: a travel sent before they land only toasts
// "still loading". Re-send until the keeper is in the Wilds (never loosens an assert, just waits for the world).
// each candidate in turn until the page's own crosshair finds it (M305 leftovers 11-30: the first low-gem node the check's parse found
// did not stand live; the page parses with clearings / edits / roads the check does not have)
const frame = async (name = '_frame') => { try { await p.screenshot({ path: `${out}/${name}.png` }) } catch { /* slow */ } }
for (const cand of picks) {
  P = cand; ITEM = CRYSTAL_ITEM[P.kind]; ({ wx, wz, yaw, pitch } = aimOf(P))
  try { await wildsAt(p, wx, wz, { yaw, tol: 4, settle: 6000 }) } catch (e) { console.log(`candidate ${P.tile}: ${String(e).slice(0, 200)}`); continue }   // shared helper: the game's travel streams the tile
  await p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => d.textContent?.includes('Click to play')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' })
  await p.evaluate((a) => { const A = (window as any).__ather; A.tp(a.wx, a.wz, a.yaw); A.look(a.yaw, a.pitch) }, { wx, wz, yaw, pitch }); await sleep(3000)
  await p.evaluate((a) => (window as any).__ather.look(a.yaw, a.pitch), { yaw, pitch })
  const got = await p.evaluate(() => (window as any).__ather.crystal())
  console.log(`candidate ${P.tile} ${P.id} (${P.kind}): aimed ${got?.id ?? 'nothing'}`)
  if (got?.id === P.id) break
}
for (let i = 0; i < 3; i++) await frame()
await frame('prospect-1-aim')
const res: Record<string, unknown> = { pick: { tile: P.tile, id: P.id, kind: P.kind, item: ITEM }, stance: await p.evaluate(() => (window as any).__ather.stance()?.kind), aimed: await p.evaluate(() => (window as any).__ather.crystal()) }
await p.evaluate(() => (window as any).__ather.mine())
for (let i = 0; i < 6; i++) await frame(i === 2 ? 'prospect-2-burst' : '_frame')
for (let i = 0; i < 240 && await p.evaluate(() => !!(window as any).__ather.chan?.()); i++) { try { await p.screenshot({ path: `${out}/_frame.png` }) } catch { /* slow frame */ } }   // gathering is a CHANNEL now (channel.ts): wait for the last chip
await sleep(1500); for (let i = 0; i < 4; i++) await frame()
await frame('prospect-3-after'); await collect(p, () => frame())   // M141: the yield lies on the ground
res.bag = await p.evaluate(() => (JSON.parse(localStorage.getItem('open.inv.v1') ?? '{"slots":[]}').slots as ({ id: string; n: number } | null)[]).filter(Boolean).map(s => `${s!.id}x${s!.n}`))
res.mined = await p.evaluate((id: string, k: string) => { const s = localStorage.getItem(k); return s === null ? null : Object.keys(JSON.parse(s)).includes(id) }, P.id, WK('open.mined.v1'))   // M446 s11: v2 key; null = absent (fails ===true loud)
res.errors = errs.slice(0, 3)
console.log(JSON.stringify(res))
const bag = res.bag as string[], aimed = res.aimed as { id: string } | null
const pass = aimed?.id === P.id && res.stance === 'stowed' && bag.some(x => x.startsWith('blankstone')) && bag.some(x => x.startsWith(ITEM)) && res.mined === true && errs.length === 0
console.log(pass ? 'PASS' : 'FAIL'); await br.close(); process.exit(pass ? 0 : 1)
