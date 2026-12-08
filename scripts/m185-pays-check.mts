// M185 pays: does a FINISHED mine pay on prod? (the row's old '+0' worry: s1's Aqual + s2's seeps were seen to open the
// channel and pay nothing headless). One fresh anonymous keeper (never Alex's save) at 1280x800, the Goldwood spike, an
// empty bag; in the Wilds it works a Small Mana Seep and an Aqual node to the end and counts what landed (bag + the ground
// beside the node, M141 ground-loot.ts; a drop within 2 m comes into the bag):
//   seep_s  -> raw_mana_shard +1..2 (SEEP_SHARDS)          water (Aqual) -> water_crystal +1 and blankstone +1..2 (minePlan)
// and that the keeper's mana went DOWN by the work (the channel drained, it did not just open).
// Before each mine it reads document.visibilityState (a hidden tab throttles rAF to ~0: the channel could not run) and that
// Options is shut (Options FREEZES the game, page.tsx frozen.current: the channel opens and never drains = the old '+0').
//   --freeze   leave Options OPEN on purpose (the s1/s2 artefact): the check must FAIL with +0 (proves it can see a non-payout)
// Wilds = EliteDesk only:  tools/edesk-check.sh scripts/m185-pays-check.mts [--freeze]
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, existsSync } from 'fs'
import { parseWilds, BIOME, type WildsMeta } from '../src/app/shimmer/open/ather/wilds'
import type { Zone } from '../src/app/shimmer/open/ather/forestry'
import { SEEP_SHARDS } from '../src/app/shimmer/open/ather/prospecting'
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
import { wildsStateKey } from '../src/app/shimmer/open/ather/wilds-base'
import { aimGameNode } from './lib/game-node.mts'
// M446 s6: the v2 Wilds keep node state under ather2 keys (open.mined.v1.ather2, M396 s2), and the node aimed at is one the GAME holds
// (lib/game-node.mts), not the offline parse's: the v1 key read 'not finished' and the offline id never stood under the crosshair.
const MINED = wildsStateKey('open.mined.v1', ''), GATHER = wildsStateKey('open.gather.v1', '')
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const origin = flag('--url', 'https://ather.games'), freeze = process.argv.includes('--freeze')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const TUT = { v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: [], gifts: ['pruner', 'spike'], b2: 'none', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const BAG = { v: 1, slots: Array(32).fill(null), gifts: ['bait1'] }
const TOOLS = { prospecting: { toolId: 'goldwood_spike', usesRemaining: 40, speedBonus: 0.9, xpBonus: 1.1 } }

type Pick = { tile: string; tx: number; ty: number; cx: number; cz: number; cy: number; s: number; sx: number; sz: number; sy: number; id: string }
// outcrop nodes (':o') first: a grid node (':c') can sit in a cloud void the page drops (M41), which the bare parser here keeps
function pickNode(kind: string): Pick | null { return pickNodeOf(kind, true) ?? pickNodeOf(kind, false) }
function pickNodeOf(kind: string, outcrop: boolean): Pick | null {
  const D = WILDS_DIR
  const index = JSON.parse(readFileSync(D + 'tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number; nodes: { i: number; j: number; zone?: Zone }[] }[] }
  for (const t of index.tiles) {
    if (!existsSync(D + t.name + '.bin')) continue
    const meta = JSON.parse(readFileSync(D + t.name + '.json', 'utf8')) as WildsMeta
    const b = readFileSync(D + t.name + '.bin'), bio = readFileSync(D + t.name + '.biome')
    const zm = new Map(t.nodes.map(n => [`${n.i},${n.j}`, n.zone ?? 'meadows']))
    const W = parseWilds(meta, new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), new Uint8Array(bio), (i, j) => (zm.get(`${i},${j}`) ?? 'meadows') as Zone)
    for (const c of W.crystals) {
      if (c.kind !== kind || c.id.includes(':o') !== outcrop) continue
      for (let a = 0; a < 8; a++) {
        const sx = c.x + Math.cos(a * Math.PI / 4) * 5, sz = c.z + Math.sin(a * Math.PI / 4) * 5, sy = W.heightAt(sx, sz)
        if (W.biomeAt(sx, sz) === BIOME.water || sy < meta.waterY + 0.6 || Math.abs(sy - c.y) > 1.2) continue
        if (W.trees.some(tr => Math.hypot(tr.x - sx, tr.z - sz) < 2.5) || W.crystals.some(o => o !== c && Math.hypot(o.x - sx, o.z - sz) < 2.5)) continue
        return { tile: t.name, tx: t.tx, ty: t.ty, cx: c.x, cz: c.z, cy: c.y, s: c.s, sx, sz, sy, id: c.id }
      }
    }
  }
  return null
}

/** one item's count in the bag + on the ground (every loot shelf) */
const count = (p: Page, item: string) => p.evaluate((item) => { try {
  const bag = (JSON.parse(localStorage.getItem('open.inv.v1') ?? 'null')?.slots ?? []).filter((s: any) => s?.id === item).reduce((a: number, s: any) => a + s.n, 0)
  const ground = Object.keys(localStorage).filter(k => k.startsWith('open.loot.v1')).flatMap(k => { const v = JSON.parse(localStorage.getItem(k) ?? 'null'); return Array.isArray(v) ? v : v?.drops ?? [] }).filter((l: any) => l?.item === item).reduce((a: number, l: any) => a + l.n, 0)
  return bag + ground } catch { return -1 } }, item)
const optionsOpen = (p: Page) => p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText))

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ARGS })
const p = await (await br.createBrowserContext()).newPage()
await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)))
await p.evaluateOnNewDocument((s: any) => {
  if (sessionStorage.getItem('m185pays-seeded')) return
  sessionStorage.setItem('m185pays-seeded', '1')
  localStorage.setItem('ather:shimmer:birthRune', 'star')
  localStorage.setItem('open.tutorial.v1', JSON.stringify(s.TUT))
  localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
  localStorage.setItem('open.tools.v1', JSON.stringify(s.TOOLS))
  localStorage.setItem('open.inv.v1', JSON.stringify(s.BAG))
  for (const k of s.KEYS) localStorage.removeItem(k)
}, { TUT, TOOLS, BAG, KEYS: ['open.mined.v1', 'open.gather.v1', MINED, GATHER] } as any)
await p.goto(`${origin}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 240000 })
for (let i = 0; i < 40; i++) { await sleep(2000); if (await p.$('[data-dial-btn="prospecting"]')) { await sleep(3000); break } }
await p.waitForFunction(() => !!(window as any).__ather?.mine, { timeout: 120000 })
// M501 s4 (learn the trade): a fresh keeper knows only Prospecting-1 kinds; this check's keeper knows them all (M446 s20)
await p.evaluate(() => (window as any).__ather.skillTo?.('prospecting', 30))
await p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => d.textContent?.includes('Click to play')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' })
for (let i = 0; i < 4 && await optionsOpen(p); i++) { await p.keyboard.press('Escape'); await sleep(600) }
const frame = async () => { try { await p.screenshot() } catch { /* slow */ } }

const NODES = [
  { kind: 'seep_s', name: 'Small Mana Seep', pays: [['raw_mana_shard', SEEP_SHARDS.seep_s[0], SEEP_SHARDS.seep_s[1]]] },
  { kind: 'water', name: 'Aqual', pays: [['water_crystal', 1, 1], ['blankstone', 1, 2]] },
] as const
for (const N of NODES) {
  const P = pickNode(N.kind)
  ok(!!P, `a ${N.name} node with clear ground in the tiles (${P?.id})`)
  if (!P) continue
  for (let i = 0; i < 40 && ((await p.evaluate(() => (window as any).__ather.zone())) !== 'wilds' || i === 0); i++) {
    await p.evaluate((P) => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'check', tile: P.tile, x: P.sx, y: P.sy, z: P.sz, biome: 4, made: 0 } }), P)
    await sleep(4000); if ((await p.evaluate(() => (window as any).__ather.zone())) === 'wilds' && i > 0) break
  }
  await sleep(8000)
  const TM = 1000, G = await aimGameNode(p, P.cx + P.tx * TM, P.cz + P.ty * TM, N.kind)
  if (G) P.id = G.id   // the game's node, pinned for the finish + pay reads below
  for (let j = 0; j < 3; j++) await frame()
  const aimed = await p.evaluate(() => (window as any).__ather.crystal()) as { id: string; kind: string } | null
  ok(aimed?.id === P.id && aimed.kind === N.kind, `aimed at the ${N.name} ${P.id} (${JSON.stringify(aimed)})`)
  if (freeze && !(await optionsOpen(p))) { await p.keyboard.press('Escape'); await sleep(800) }   // the artefact, on purpose
  const vis = await p.evaluate(() => document.visibilityState), opts = await optionsOpen(p)
  console.log(`  (before the ${N.name}: visibilityState=${vis}, Options ${opts ? 'OPEN (game frozen)' : 'shut'}${freeze ? ', --freeze' : ''})`)
  ok(vis === 'visible', `the tab is visible before the ${N.name} (${vis}): rAF runs`)
  const before = Object.fromEntries(await Promise.all(N.pays.map(async ([it]) => [it, await count(p, it)] as const)))
  const mana0 = await p.evaluate(() => (window as any).__ather.mana()), t0 = Date.now()
  const opened = await p.evaluate(() => { const A = (window as any).__ather; A.mine(); return !!A.chan?.() })   // read in the same tick: a fast page finishes inside 6 frames
  for (let i = 0; i < 6; i++) await frame()
  for (let i = 0; i < 150 && await p.evaluate(() => !!(window as any).__ather.chan?.()); i++) await frame()
  await sleep(1500)
  const mana1 = await p.evaluate(() => (window as any).__ather.mana())
  const mined = await p.evaluate((id, k) => Object.keys(JSON.parse(localStorage.getItem(k) ?? '{}')).includes(id), P.id, MINED)
  const secs = ((Date.now() - t0) / 1000).toFixed(0)
  ok(opened, `the ${N.name}'s channel opened`)
  ok(mined, `the ${N.name} finished (in ${MINED}, ${secs} s)`)
  ok(typeof mana0 === 'number' && typeof mana1 === 'number' && mana1 < mana0, `keeper mana went down by the work (${mana0?.toFixed?.(1)} -> ${mana1?.toFixed?.(1)})`)
  for (const [it, lo, hi] of N.pays) {
    const d = (await count(p, it)) - before[it]
    ok(d >= lo && d <= hi, `the ${N.name} paid ${it} +${d} (bag + ground; expected ${lo === hi ? lo : `${lo}-${hi}`})`)
  }
  if (freeze) break
}
ok(errs.length === 0, `0 page errors ${errs.slice(0, 2).join(' | ')}`)
await br.close()
console.log(fails ? `FAIL ${fails}` : 'PASS'); process.exit(fails ? 1 : 0)
