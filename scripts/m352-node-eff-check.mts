// ── M352: MANA NODES FOR NEWBORNS (Alex 12-01). A node does not say its cost; its nametag (the node's line in the E prompt) is
//   RED / YELLOW / WHITE by the keeper's mana against what the node still takes (node-eff.ts: red = over the bar, yellow = over
//   half of it, white = comfortable). A fresh keeper (worn tools, Forestry level 1) at 30 mana:
//   · Starwillow (worn pruner one rung low, ~300): the line is RED, data-node-eff="red", and carries no "N mana"
//   · Goldwood (5): the line is WHITE, no cost; at 1.5x its cost in the bar (between cost and 2x cost) it is YELLOW, and never asks
//   WILDS: EliteDesk only (tools/edesk-check.sh scripts/m352-node-eff-check.mts). Non-owner.
//   npx tsx scripts/m352-node-eff-check.mts [--url https://ather.games] [--out dir]
import puppeteer from 'puppeteer-core'
import { readFileSync, existsSync, mkdirSync } from 'fs'
import { parseWilds, BIOME, type WildsMeta } from '../src/app/shimmer/open/ather/wilds'
import type { Zone, TreeKind } from '../src/app/shimmer/open/ather/forestry'
import { NODE_EFF_COLOR, nodeEff } from '../src/app/shimmer/open/ather/node-eff'
import { TREE_DIAL, skillDial, manaNeed } from '../src/app/shimmer/open/ather/gather-dials'
import { edgeDial } from '../src/app/shimmer/open/ather/edges'
import { rungOf } from '../src/app/shimmer/open/ather/focuses'
import { aimAt } from './lib/aim.mts'
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m352'); mkdirSync(out, { recursive: true })
const willMana = Number(flag('--will-mana', '30'))   // M446 s19 mutation hook: --will-mana 9999 fills the bar at the Starwillow, so its red legs must go RED
const D = WILDS_DIR, index = JSON.parse(readFileSync(D + 'tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number; nodes: { i: number; j: number; zone?: Zone }[] }[] }
const tiles = index.tiles.filter(t => existsSync(D + t.name + '.bin')).map(t => {
  const meta = JSON.parse(readFileSync(D + t.name + '.json', 'utf8')) as WildsMeta, b = readFileSync(D + t.name + '.bin'), bio = readFileSync(D + t.name + '.biome')
  const zm = new Map(t.nodes.map(n => [`${n.i},${n.j}`, n.zone ?? 'meadows']))
  return { t, meta, W: parseWilds(meta, new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), new Uint8Array(bio), (i, j) => (zm.get(`${i},${j}`) ?? 'meadows') as Zone) }
})
interface Pick { tile: string; id: string; wx: number; wz: number; lx: number; lz: number; sx: number; sz: number; sy: number; cy: number; s: number; tx: number; ty: number }
// m136's tree pick: clear, dry, level ground 6 m off one side and nothing but air between
const trees = (kind: TreeKind): Pick[] => {
  const got: Pick[] = []
  for (const { t, meta, W } of tiles) for (const c of W.trees) {
    if (c.kind !== kind || Math.abs(c.x) > 400 || Math.abs(c.z) > 400) continue
    for (let a = 0; a < 8; a++) {
      const ux = Math.cos(a * Math.PI / 4), uz = Math.sin(a * Math.PI / 4), sx = c.x + ux * 6, sz = c.z + uz * 6, sy = W.heightAt(sx, sz)
      if (W.biomeAt(sx, sz) === BIOME.water || sy < meta.waterY + 0.6 || Math.abs(sy - c.y) > 1) continue
      if (W.trees.some(o => { if (o === c) return false; const rx = o.x - c.x, rz = o.z - c.z, al = rx * ux + rz * uz; return Math.hypot(rx, rz) < 4 || (al > 0 && al < 11 && Math.abs(rx * uz - rz * ux) < 4) })) continue
      if (W.crystals.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 11)) continue
      got.push({ tile: t.name, id: c.id, lx: c.x, lz: c.z, sx, sz, sy, cy: c.y, s: 1, tx: t.tx, ty: t.ty, wx: c.x + t.tx * 1000, wz: c.z + t.ty * 1000 }); break
    }
    if (got.length >= 6) return got
  }
  return got
}
// m185-seeps' crystal pick (outcrop nodes first: a grid node can sit in a cloud void the page drops)
const crystals = (kind: string): Pick[] => {
  const got: Pick[] = []
  for (const outcrop of [true, false]) for (const { t, meta, W } of tiles) for (const c of W.crystals) {
    if (c.kind !== kind || c.id.includes(':o') !== outcrop) continue
    for (let a = 0; a < 8; a++) {
      const sx = c.x + Math.cos(a * Math.PI / 4) * 5, sz = c.z + Math.sin(a * Math.PI / 4) * 5, sy = W.heightAt(sx, sz)
      if (W.biomeAt(sx, sz) === BIOME.water || sy < meta.waterY + 0.6 || Math.abs(sy - c.y) > 1.2) continue
      if (W.trees.some(tr => Math.hypot(tr.x - sx, tr.z - sz) < 2.5) || W.crystals.some(o => o !== c && Math.hypot(o.x - sx, o.z - sz) < 2.5)) continue
      got.push({ tile: t.name, id: c.id, lx: c.x, lz: c.z, sx, sz, sy, cy: c.y, s: c.s, tx: t.tx, ty: t.ty, wx: c.x + t.tx * 1000, wz: c.z + t.ty * 1000 }); break
    }
    if (got.length >= 4) return got
  }
  return got
}
const wills = trees('starwillow'), golds = trees('goldwood'), seeps: Pick[] = []
let fails = 0
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails++ }
if (!wills.length || !golds.length) { console.log('no node', wills.length, golds.length); console.log('FAIL'); process.exit(1) }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument(() => {
  if (!sessionStorage.getItem('m352')) {
    sessionStorage.setItem('m352', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }))
    for (const k of ['open.pruned.v1', 'open.mined.v1', 'open.gather.v1', 'open.loot.v1', 'open.skills.v1', 'open.inv.v1', 'open.tools.v1']) { localStorage.removeItem(k); localStorage.removeItem(k + '.ather2') }   /* M446 s11: + the v2 copies (wildsStateKey) */
  }
  const lv = Number(sessionStorage.getItem('m352lvl') ?? '1')   // the keeper's Forestry + Prospecting, as a save would hold them
  localStorage.setItem('open.skills.v1', JSON.stringify(['farming', 'forestry', 'prospecting', 'rinning', 'alchemy', 'mana'].map(id => ({ id, level: id === 'forestry' || id === 'prospecting' ? lv : 1, xp: 0 }))))
})
const A = <T,>(fn: string) => p.evaluate(`window.__ather.${fn}`) as Promise<T>
const frame = async () => { try { await p.screenshot({ path: `${out}/_f.png`, clip: { x: 0, y: 0, width: 64, height: 64 } }) } catch { /* slow */ } }
const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow */ } }
const text = () => p.evaluate(() => document.body.innerText)
const saw = async (re: RegExp, n = 24) => { for (let i = 0; i < n; i++) { const m = (await text()).match(re); if (m) return m[0]; await frame(); await sleep(250) } return '' }
interface G { id: string; p: number; left: number; need: number; working: boolean }
const gather = () => A<G | null>('gather()'), chan = () => A<{ id: string } | null>('chan()')
const setMana = (n: number) => p.evaluate(v => (window as any).__ather.setMana(v), n)
const load = async (lv: number) => {
  await p.evaluate(v => sessionStorage.setItem('m352lvl', String(v)), lv).catch(() => {})
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 })   // the init script reads the level (1 when unset: the first load)
  await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__ather?.gather, { timeout: 180000, polling: 1000 }); await sleep(2500)
}
const travel = async (t: Pick) => {
  for (let k = 0; k < 5; k++) {
    await p.evaluate(a => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'check', tile: a.tile, x: a.sx, y: 0, z: a.sz, biome: 2, made: 0 } }), t); await sleep(5000)
    if (await A('zone()') === 'wilds') { await sleep(4000); return true }
  }
  return false
}
// a reload lands the keeper back in the Wilds where it stood (another tile): travel, stand, and re-try until it is really there.
// M446 s19: the offline v2 pick only names the TILE (entry); the tree worked is one the GAME holds there (window.__wildsNodes, as
// m417 / m353 do: the game's parse applies roads / keep-out / node zones the offline one does not; edesk 1208-104812 aimed 0 of 6
// offline Starwillows at w-1_-3). On success t carries the held tree's id + spot, so the asserts read the node the game drew.
type GN = { id: string; x: number; z: number; kind: string }
const loneHeld = (all: GN[], kind: string, skip: Set<string>) => all.filter(t => t.kind === kind && !skip.has(t.id) && !all.some(o => o !== t && (Math.hypot(o.x - t.x, o.z - t.z) < 3 || (o.x > t.x && o.x < t.x + 15 && Math.abs(o.z - t.z) < 3))))
const triedTile = new Set<string>()
const goHeld = (kind: TreeKind) => async (t: Pick) => {
  if (triedTile.has(kind + t.tile)) return false; triedTile.add(kind + t.tile)
  if (!await travel(t)) return false
  let all: GN[] = []
  for (let i = 0; i < 30; i++) { all = ((await p.evaluate((x, z) => (window as any).__wildsNodes?.(x, z, 400) ?? null, t.wx, t.wz)) as { trees: GN[] } | null)?.trees ?? []; if (all.some(o => o.kind === kind)) break; await frame(); await sleep(1000) }
  const d = (o: GN) => Math.hypot(o.x - t.wx, o.z - t.wz), cands = loneHeld(all, kind, new Set()).sort((a, b) => d(a) - d(b)).slice(0, 4)
  console.log(`   ${t.tile}: the game holds ${all.filter(o => o.kind === kind).length} ${kind} near the entry; lone: ${cands.map(o => o.id).join(', ') || 'none'}`)
  for (const o of cands) for (const [dx, dz] of [[6, 0], [-6, 0], [0, 6], [0, -6]]) {
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), o.x + dx, o.z + dz); await sleep(1500); await frame()
    for (let i = 0; i < 6; i++) { await aimAt(p, o.x, o.z, 1.0); await frame(); if (await A('aim()') === o.id) { t.id = o.id; t.wx = o.x; t.wz = o.z; return true } await sleep(500) }
  }
  return false
}
const goTree = (t: Pick) => goHeld(wills.includes(t) ? 'starwillow' : 'goldwood')(t)
const goCrystal = async (P: Pick) => { for (let k = 0; k < 2; k++) if (await goCrystal1(P)) return true; return false }
const goCrystal1 = async (P: Pick) => {
  if (!await travel(P)) return false
  const wx = P.sx + P.tx * 1000, wz = P.sz + P.ty * 1000, dx = P.wx - wx, dz = P.wz - wz
  const yaw = Math.atan2(-dx, -dz), pitch = -Math.atan2(P.sy + 1.6 - (P.cy + 0.55 * P.s), Math.hypot(dx, dz))
  for (let i = 0; i < 12; i++) {
    await p.evaluate(a => { const X = (window as any).__ather; X.tp(a.wx, a.wz, a.yaw); X.look(a.yaw, a.pitch) }, { wx, wz, yaw, pitch }); await sleep(2500)
    await p.evaluate(a => (window as any).__ather.look(a.yaw, a.pitch), { yaw, pitch }); for (let j = 0; j < 3; j++) await frame()
    if ((await A<{ id: string } | null>('crystal()'))?.id === P.id) return true
  }
  return false
}
const firstOf = async (ps: Pick[], go: (t: Pick) => Promise<boolean>) => { for (const t of ps) { if (await go(t)) return t; console.log(`   ${t.id}: no aim, next`) } return null }
interface Line { text: string; eff: string | null; color: string }
const lineOf = async (name: string, n = 24): Promise<Line | null> => {
  for (let i = 0; i < n; i++) {
    const l = await p.evaluate((nm: string) => { const e = [...document.querySelectorAll('[data-prompt-line]')].find(x => (x as HTMLElement).innerText.includes(nm)) as HTMLElement | undefined
      return e ? { text: e.innerText, eff: e.getAttribute('data-node-eff'), color: getComputedStyle(e).color } : null }, name)
    if (l) return l; await frame(); await sleep(250)
  }
  return null
}
const rgb = (hex: string) => `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`
const OUT = 'docs/looks/m352-2026-12-01'; mkdirSync(OUT, { recursive: true })
try {
  await load(1)
  const will = await firstOf(wills, goTree); ok(!!will, `a Starwillow under the crosshair (${will?.id})`); if (!will) throw new Error('no starwillow')
  await setMana(willMana); for (let i = 0; i < 4; i++) await frame()
  const a = await lineOf('Starwillow')
  ok(a?.eff === 'red', `Starwillow at 30 mana: nametag ${a?.eff} (want red) · "${a?.text}"`)
  ok(a?.color === rgb(NODE_EFF_COLOR.red), `...drawn red (${a?.color})`)
  ok(!!a && !/\d+\s*mana/i.test(a.text), '...and no mana cost on the line')
  await p.screenshot({ path: `${OUT}/a-starwillow-red-1280.png` })
  // s1b: E at the red node asks first (lark 12-01b); 'Not yet' leaves it; 'Start anyway' starts the work
  const ask = () => p.evaluate(() => { const e = document.querySelector('[data-panel="nodeask"]') as HTMLElement | null; return e ? e.innerText : null })
  const press = (label: string) => p.evaluate((l: string) => { const b = [...document.querySelectorAll('[data-panel="nodeask"] button')].find(x => (x as HTMLElement).innerText.trim() === l) as HTMLElement | undefined; b?.click(); return !!b }, label)
  await A('prune()'); for (let i = 0; i < 3; i++) await frame()
  const q = await ask()
  ok(!!q && q.includes('You will run out of mana before the Starwillow is done. Your progress stays.'), `the red node asks first: "${q?.replace(/\n/g, ' / ')}"`)
  ok(await chan() === null, '...and nothing is spent while it asks')
  await p.screenshot({ path: `${OUT}/c-starwillow-ask-1280.png` })
  ok(await press('Not yet'), "'Not yet' is there"); for (let i = 0; i < 3; i++) await frame()
  ok(await ask() === null && await chan() === null, "'Not yet' closes it, no work started")
  await A('prune()'); for (let i = 0; i < 3; i++) await frame()
  ok(!!(await ask()) && await press('Start anyway'), "asks again, 'Start anyway' is there"); for (let i = 0; i < 3; i++) await frame()
  ok(await ask() === null && (await chan())?.id === will.id, "'Start anyway' starts the Starwillow")
  await A('prune()'); for (let i = 0; i < 3; i++) await frame()   // let go
  const gold = await firstOf(golds, goTree); ok(!!gold, `a Goldwood under the crosshair (${gold?.id})`); if (!gold) throw new Error('no goldwood')
  await setMana(30); for (let i = 0; i < 4; i++) await frame()
  const b = await lineOf('Goldwood')
  // YELLOW: the bar holds between the node's cost and twice it (cost > YELLOW_SHARE of the bar). The untouched Goldwood's cost is the
  // game's own number for a level-1 keeper with the worn pruner (no tools record): manaNeed(skillDial(edgeDial(dial, none), 1), rung)
  const gCost = manaNeed(skillDial(edgeDial(TREE_DIAL.goldwood, undefined), 1), rungOf(undefined)), yMana = gCost * 1.5
  ok(nodeEff(gCost, yMana) === 'yellow' && nodeEff(gCost, gCost * 2.2) === 'white' && nodeEff(gCost, gCost * 0.8) === 'red', `the bands at the Goldwood's ${gCost.toFixed(2)}: ${yMana.toFixed(2)} in the bar = yellow`)
  await setMana(yMana); for (let i = 0; i < 4; i++) await frame()
  const y = await lineOf('Goldwood'), yNow = await A<number>('mana()')
  ok(y?.eff === 'yellow' && yNow > gCost && yNow < gCost * 2, `Goldwood at ${yNow.toFixed(2)} mana (between ${gCost.toFixed(2)} and ${(gCost * 2).toFixed(2)}): nametag ${y?.eff} (want yellow) · "${y?.text}"`)
  ok(y?.color === rgb(NODE_EFF_COLOR.yellow), `...drawn yellow (${y?.color})`)
  ok(!!y && !/\d+\s*mana/i.test(y.text), '...and no mana cost on the line')
  await p.screenshot({ path: `${OUT}/d-goldwood-yellow-1280.png` })
  await A('prune()'); const yc = await chan(); for (let i = 0; i < 3; i++) await frame()   // read at once: a 5-mana node can finish in 3 slow frames
  ok(yc?.id === gold.id && await ask() === null, `a yellow node never asks: E starts it (${yc?.id})`); await A('prune()'); for (let i = 0; i < 3; i++) await frame()   // let go
  await setMana(30); for (let i = 0; i < 4; i++) await frame()
  await A('prune()'); for (let i = 0; i < 3; i++) await frame()
  ok(await ask() === null, 'a white node never asks'); await A('prune()')
  ok(b?.eff === 'white', `Goldwood at 30 mana: nametag ${b?.eff} (want white) · "${b?.text}"`)
  ok(b?.color === rgb(NODE_EFF_COLOR.white), `...drawn white (${b?.color})`)
  ok(!!b && !/\d+\s*mana/i.test(b.text), '...and no mana cost on the line')
  await p.screenshot({ path: `${OUT}/b-goldwood-white-1280.png` })
  ok(errs.length === 0, `0 page errors ${errs.join(' | ')}`)
} catch (e) { ok(false, 'threw: ' + String(e).slice(0, 300)) } finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
