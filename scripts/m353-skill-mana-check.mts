// ── M353: SKILLS PAY (Alex 12-01). A keeper's level in a node's own skill takes 0.15%/level off its mana, to 15% at 100.
//   The same anonymous keeper, worn tools, at Forestry + Prospecting level 1 (a fresh keeper) and then 100 (the save written
//   before the load, as a level-up would leave it):
//   · Starwillow (Forestry; the worn pruner is one rung low = 300 base): prompt 300 -> 255, the gather bar's need 299.55 -> 255,
//     and a 30-mana run puts ~17% more progress into the node at 100 (the mana actually charged by channel.ts › stepWork).
//   · Large Mana Seep (Prospecting; worn spike one rung low = 120 base): prompt 120 -> 102, the need 119.82 -> 102.
//   WILDS: EliteDesk only (tools/edesk-check.sh scripts/m353-skill-mana-check.mts). Non-owner.
//   npx tsx scripts/m353-skill-mana-check.mts [--url https://ather.games] [--out dir]
import puppeteer from 'puppeteer-core'
import { readFileSync, existsSync, mkdirSync } from 'fs'
import { parseWilds, BIOME, type WildsMeta } from '../src/app/shimmer/open/ather/wilds'
import type { Zone, TreeKind } from '../src/app/shimmer/open/ather/forestry'
import { skillManaCost } from '../src/app/shimmer/open/ather/gather-dials'
import { aimAt } from './lib/aim.mts'
import { PROSPECT_LEARN, UNKNOWN_DRAIN, nodeNameAt } from '../src/app/shimmer/open/ather/prospect-learn'   // M501 s4: learn the trade
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
import { installGameClock, waitGameSeconds } from './lib/game-time.mts'   // M446 s23: the stand check counts game time
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m353'); mkdirSync(out, { recursive: true })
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
const wills = trees('starwillow'), seeps = crystals('seep_l')
let fails = 0
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails++ }
if (!wills.length || !seeps.length) { console.log('no node', wills.length, seeps.length); console.log('FAIL'); process.exit(1) }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
const clk = await installGameClock(p)
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument(() => {
  if (!sessionStorage.getItem('m353')) {
    sessionStorage.setItem('m353', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }))
    for (const k of ['open.pruned.v1', 'open.mined.v1', 'open.gather.v1', 'open.loot.v1', 'open.skills.v1', 'open.inv.v1', 'open.tools.v1']) { localStorage.removeItem(k); localStorage.removeItem(k + '.ather2') }   /* M446 s11: + the v2 copies (wildsStateKey) */
  }
  const lv = Number(sessionStorage.getItem('m353lvl') ?? '1')   // the keeper's Forestry + Prospecting, as a save would hold them
  localStorage.setItem('open.skills.v1', JSON.stringify(['farming', 'forestry', 'prospecting', 'rinning', 'alchemy', 'mana'].map(id => ({ id, level: id === 'forestry' ? lv : id === 'prospecting' ? (sessionStorage.getItem('m353mut') === '1' ? 1 : lv) : 1, xp: 0 }))))   /* M446 s19: --mut-prospect pins Prospecting at 1 (mutation: the seep legs must go RED) */
})
const A = <T,>(fn: string) => p.evaluate(`window.__ather.${fn}`) as Promise<T>
const frame = async () => { try { await p.screenshot({ path: `${out}/_f.png`, clip: { x: 0, y: 0, width: 64, height: 64 } }) } catch { /* slow */ } }
const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow */ } }
const text = () => p.evaluate(() => document.body.innerText)
// M446 s23 --trace: each poll from the aim to the prompt read, log where the keeper stands vs the aimed tree (the m353 aim-drift probe)
const TRACE = process.argv.includes('--trace'), T0 = Date.now()
let traceTo: { id: string; x: number; z: number } | null = null
const trace = async (tag: string) => {
  if (!TRACE || !traceTo) return
  const r = await p.evaluate((tx: number, tz: number) => { const g = (window as any).__ather, s = g.state(), x = s.px ?? s.x, z = s.pz ?? s.z
    return { x, y: s.py ?? s.y, z, yaw: s.yaw, d: Math.hypot(tx - x, tz - z), aim: g.aim(), zone: g.zone?.(), ground: g.ground(x, z), hp: g.hp?.(), toast: [...document.querySelectorAll('[data-toast], [role=status]')].map(e => (e as HTMLElement).innerText.slice(0, 80)).filter(Boolean), tools: g.tools?.(), stance: g.stance?.()?.kind, crystal: g.crystal?.()?.id ?? null, tut: (() => { try { const t = JSON.parse(localStorage.getItem('open.tutorial.v1') ?? 'null'); return t && { live: t.live, gifts: t.gifts } } catch { return 'bad' } })(), url: location.search, prompt: [...document.querySelectorAll('[data-prompt-line]')].map(e => (e as HTMLElement).innerText.slice(0, 80)) } }, traceTo.x, traceTo.z).catch(e => ({ err: String(e).slice(0, 80) }))
  console.log(`   TRACE ${tag} t+${((Date.now() - T0) / 1000).toFixed(1)}s ${JSON.stringify(r)}`)
}
const saw = async (re: RegExp, n = 24) => { for (let i = 0; i < n; i++) { const m = (await text()).match(re); await trace(`saw${i}`); if (m) return m[0]; await frame(); await sleep(250) } return '' }
interface G { id: string; p: number; left: number; need: number; working: boolean }
const gather = () => A<G | null>('gather()'), chan = () => A<{ id: string } | null>('chan()')
const setMana = (n: number) => p.evaluate(v => (window as any).__ather.setMana(v), n)
const load = async (lv: number) => {
  await p.evaluate(v => sessionStorage.setItem('m353lvl', String(v)), lv).catch(() => {})
  if (process.argv.includes('--mut-prospect')) await p.evaluate(() => sessionStorage.setItem('m353mut', '1')).catch(() => {})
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
// M446 s20 (m352's f38c1bf0a): the offline v2 pick only names the TILE (entry); the Starwillow worked is one the GAME holds there
// (window.__wildsNodes, a lone tree, m417's rule): offline Starwillows "no aim" ~1.5 min each on the EliteDesk (s19 run 1208-113747).
// On success t carries the held tree's id + spot; the next level's reload goes back to that same held tree.
type GN = { id: string; x: number; z: number; kind: string }
const loneHeld = (all: GN[], kind: string) => all.filter(t => t.kind === kind && !all.some(o => o !== t && (Math.hypot(o.x - t.x, o.z - t.z) < 3 || (o.x > t.x && o.x < t.x + 15 && Math.abs(o.z - t.z) < 3))))
const OFFS = [[6, 0], [-6, 0], [0, 6], [0, -6]]
// M446 s23: a stand spot must HOLD the keeper. 6 m east of w-1_-3:28 is over a Wilds void lip (M41, page onTick: v.weight >= FALL_LIP):
// the fog fall starts on the first tick (y sinks, x/z fixed) and voidFall sends the keeper home, so aim() read null at the prompt
// (s22 RED x3; --trace edesk 1208-195457: y 3.758 -> 3.703 -> 1.457, then (-297.8, 18.5, 302.2), hp 100). Not M505: the trunk
// column (r 0.32 m) is 6 m off. So: after the tp, and again after the aim, the keeper must still stand there (on the ground, not
// airborne, within 0.5 m) a game second and a half later, or the next side is tried.
const stands = async (x: number, z: number) => {
  await waitGameSeconds(clk, 1.5)
  return p.evaluate((x: number, z: number) => { const g = (window as any).__ather, s = g.state(), px = s.px ?? s.x, pz = s.pz ?? s.z, py = s.py ?? s.y
    return Math.hypot(px - x, pz - z) < 0.5 && !s.airborne && Math.abs(py - g.ground(px, pz)) < 0.1 }, x, z).catch(() => false)
}
const aimHeld = async (o: { id: string; x: number; z: number }) => {
  for (const [dx, dz] of OFFS) {
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), o.x + dx, o.z + dz); await sleep(1500); await frame()
    traceTo = o; await trace(`tp ${dx},${dz}`)
    if (!await stands(o.x + dx, o.z + dz)) { await trace(`fell ${dx},${dz}`); console.log(`   ${o.id} ${dx},${dz}: the keeper does not stand there (void lip / fall), next side`); continue }
    for (let i = 0; i < 6; i++) {
      await aimAt(p, o.x, o.z, 1.0); await frame(); await trace(`aim${i}`)
      if (await A('aim()') === o.id) {
        if (await stands(o.x + dx, o.z + dz) && await A('aim()') === o.id) return true
        console.log(`   ${o.id} ${dx},${dz}: aimed, then the keeper or the aim moved, next side`); break
      }
      await sleep(500)
    }
  }
  return false
}
const triedTile = new Set<string>(), heldOk = new Set<Pick>()
const goTree = async (t: Pick) => {
  if (heldOk.has(t)) { for (let k = 0; k < 3; k++) { if (await travel(t) && await aimHeld({ id: t.id, x: t.wx, z: t.wz })) return true } return false }
  if (triedTile.has(t.tile)) return false; triedTile.add(t.tile)
  if (!await travel(t)) return false
  let all: GN[] = []
  for (let i = 0; i < 30; i++) { all = ((await p.evaluate((x, z) => (window as any).__wildsNodes?.(x, z, 400) ?? null, t.wx, t.wz)) as { trees: GN[] } | null)?.trees ?? []; if (all.some(o => o.kind === 'starwillow')) break; await frame(); await sleep(1000) }
  const d = (o: GN) => Math.hypot(o.x - t.wx, o.z - t.wz), cands = loneHeld(all, 'starwillow').sort((a, b) => d(a) - d(b)).slice(0, 4)
  console.log(`   ${t.tile}: the game holds ${all.filter(o => o.kind === 'starwillow').length} starwillow near the entry; lone: ${cands.map(o => o.id).join(', ') || 'none'}`)
  for (const o of cands) if (await aimHeld(o)) { t.id = o.id; t.wx = o.x; t.wz = o.z; heldOk.add(t); return true }
  return false
}
const goCrystal = async (P: Pick) => { for (let k = 0; k < 2; k++) if (await goCrystal1(P)) return true; return false }
// M446 s5c: the offline v2 parse only gets the keeper INTO a tile; the seep it aims at is one the GAME holds there (window.__wildsNodes),
// as m159 does since 2c26c8b0: the game's parse applies roads / keep-out / node zones the offline one does not, so on prod no offline
// seep_l stood under the crosshair (edesk m353-skill-mana-check-world-1207-020156: 4 offline picks, 0 aimed). The first seep found
// is pinned (P.id / P.wx / P.wz rewritten to the game's), so the level-100 pass works the same node.
const goCrystal1 = async (P: Pick) => {
  if (!await travel(P)) return false
  type Near = { crystals: { id: string; x: number; z: number; kind: string }[] } | null
  let near: Near = null
  for (let i = 0; i < 30; i++) { near = await p.evaluate((x, z) => (window as any).__wildsNodes?.(x, z, 400) ?? null, P.wx, P.wz) as Near; if (near?.crystals.length) break; await frame(); await sleep(1000) }
  const pinned = (near?.crystals ?? []).find(o => o.id === P.id)
  const got = pinned ? [pinned] : (near?.crystals ?? []).filter(o => o.kind === 'seep_l').sort((a, b) => Math.hypot(a.x - P.wx, a.z - P.wz) - Math.hypot(b.x - P.wx, b.z - P.wz)).slice(0, 4)
  console.log(`   ${P.tile}: the game holds ${got.length} Large Mana Seep(s) near ${P.id}${got.length ? ` (${got.map(o => o.id).join(', ')})` : ''}`)
  for (const o of got) for (const [dx, dz] of [[4, 0], [-4, 0], [0, 4], [0, -4], [5, 5], [-5, -5]]) {
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z), o.x + dx, o.z + dz); await sleep(1500); await frame()
    for (let i = 0; i < 4; i++) {
      await aimAt(p, o.x, o.z, 0.5); await frame()
      if ((await A<{ id: string } | null>('crystal()'))?.id === o.id) { P.id = o.id; P.wx = o.x; P.wz = o.z; return true }
      await sleep(500)
    }
  }
  return false
}
const firstOf = async (ps: Pick[], go: (t: Pick) => Promise<boolean>) => { for (const t of ps) { if (await go(t)) return t; console.log(`   ${t.id}: no aim, next`) } return null }
const workOut = async (max = 200) => { for (let i = 0; i < max && await chan(); i++) await frame() }
const near = (a: number | undefined, b: number, e: number) => a !== undefined && Math.abs(a - b) <= e
const R: Record<number, { tree?: G; dp?: number; seep?: G }> = {}
let will: Pick | null = null, seep: Pick | null = null
try {
  for (const lv of [1, 100]) {
    await load(lv); R[lv] = {}
    const lvl = await p.evaluate(() => JSON.parse(localStorage.getItem('open.skills.v1') ?? '[]').find((s: any) => s.id === 'forestry')?.level)
    ok(lvl === lv, `level ${lv}: the keeper's Forestry save reads ${lvl}`)
    if (process.argv.includes('--mut-prospect') && lv > 1) { const pl = await p.evaluate(() => JSON.parse(localStorage.getItem('open.skills.v1') ?? '[]').find((s: any) => s.id === 'prospecting')?.level); console.log(`   MUTATION --mut-prospect: Prospecting at level ${lv} = ${pl}`); if (pl !== 1) { console.log(`MUTATION NOT APPLIED: --mut-prospect wanted Prospecting 1, read ${pl}`); await br.close().catch(() => {}); process.exit(3) } }   // M446 s22: the mutator dies if its anchor misses
    // Starwillow (Forestry)
    will = will ? (await goTree(will) ? will : null) : await firstOf(wills, goTree)
    ok(!!will, `level ${lv}: a Starwillow under the crosshair (${will?.id})`); if (!will) throw new Error('no starwillow')
    const want = Math.round(skillManaCost(300, lv))
    const pr = await saw(/(prune|keep working) the Starwillow/)   // M352 (Alex 12-01): the node prompt no longer says its cost; the need below does
    if (!pr) console.log(`   (no prune line: HUD lines naming the Starwillow: ${JSON.stringify((await text()).split('\n').filter(l => /Starwillow|stow|prune|Forestry/i.test(l)).slice(0, 6))}; aim ${JSON.stringify(await A('aim()'))}; forestry tool ${JSON.stringify(await p.evaluate(() => JSON.parse(localStorage.getItem('open.tools.v1') ?? 'null')?.forestry ?? null))})`)   // M446 s22 probe
    ok(!!pr && !/\d+ mana/.test(pr), `level ${lv}: the prompt names the Starwillow, no cost (${pr}; the cost ${want} is read off the gather bar)`)
    await setMana(30); const g0 = (await gather())?.p ?? 0
    await A('prune()'); await frame()
    // M352 s1b: a red node (300 mana on a 30 bar) asks first; this check means to start it
    if (await p.evaluate(() => { const b = [...document.querySelectorAll('[data-panel="nodeask"] button')].find(x => (x as HTMLElement).innerText.trim() === 'Start anyway') as HTMLElement | undefined; b?.click(); return !!b })) await frame()
    await workOut(80)
    const g = await gather(); R[lv].tree = g ?? undefined; R[lv].dp = (g?.p ?? 0) - g0
    ok(near(g?.need, skillManaCost(300, lv), 0.01), `level ${lv}: the Starwillow's mana ${g?.need?.toFixed(2)} (want ${skillManaCost(300, lv).toFixed(2)})`)
    console.log(`   30 mana moved the Starwillow ${(R[lv].dp! * 100).toFixed(2)}% (${g0.toFixed(4)} -> ${g?.p.toFixed(4)})`)
    await shot(`tree-lv${lv}`)
    // Large Mana Seep (Prospecting)
    seep = seep ? (await goCrystal(seep) ? seep : null) : await firstOf(seeps, goCrystal)
    ok(!!seep, `level ${lv}: a Large Mana Seep under the crosshair (${seep?.id})`); if (!seep) throw new Error('no seep')
    // M501 s4 (Alex RULED 12-07, MEANING MOVED): below PROSPECT_LEARN.seep_l the keeper does not know a Large Mana Seep: it shows
    // as '???' and drains UNKNOWN_DRAIN x. The skill discount still applies on top, so the 100 vs 1 ratio carries the drain too.
    const drain = lv >= PROSPECT_LEARN.seep_l ? 1 : UNKNOWN_DRAIN, sName = nodeNameAt('seep_l', lv), needS = skillManaCost(120, lv) * drain
    const wantS = Math.round(needS)
    const ps = await saw(new RegExp(`(prospect|keep working) the ${sName.replace(/[?]/g, '\\?')}`))   // M352: no cost on the prompt
    ok(!!ps && !/\d+ mana/.test(ps), `level ${lv}: the seep prompt names it '${sName}', no cost (${ps}; ${wantS} off the bar)`)
    await setMana(10); await A('mine()'); await frame()
    if (await p.evaluate(() => { const b = [...document.querySelectorAll('[data-panel="nodeask"] button')].find(x => (x as HTMLElement).innerText.trim() === 'Start anyway') as HTMLElement | undefined; b?.click(); return !!b })) await frame()   // M352 s1b
    await workOut(40)
    const s = await gather(); R[lv].seep = s ?? undefined
    ok(near(s?.need, needS, 0.01), `level ${lv}: the Large Mana Seep's mana ${s?.need?.toFixed(2)} (want ${needS.toFixed(2)}${drain > 1 ? `, unknown x${drain}` : ''})`)
    await shot(`seep-lv${lv}`)
  }
  const tr = R[100].tree!.need / R[1].tree!.need, sr = R[100].seep!.need / R[1].seep!.need, want = 0.85 / 0.9985
  ok(Math.abs(tr - want) < 1e-4, `Forestry 100 vs 1: the Starwillow costs ${(100 * (1 - tr)).toFixed(3)}% less (want ${(100 * (1 - want)).toFixed(3)}%)`)
  const wantSr = want / (1 >= PROSPECT_LEARN.seep_l ? 1 : UNKNOWN_DRAIN)   // M501 s4: level 1 pays the unknown drain, level 100 knows it
  ok(Math.abs(sr - wantSr) < 1e-4, `Prospecting 100 vs 1: the seep costs ${(100 * (1 - sr)).toFixed(3)}% less (want ${(100 * (1 - wantSr)).toFixed(3)}%: skill + the learned drain)`)
  const spend = R[1].dp! / R[100].dp!   // same 30 mana in (+ the same regen): progress per mana is need's inverse
  ok(spend > want - 0.04 && spend < want + 0.04, `charged: 30 mana went ${(100 * (R[100].dp! / R[1].dp! - 1)).toFixed(1)}% further at 100 (mana per progress x${spend.toFixed(3)}, want x${want.toFixed(3)})`)
  ok(errs.length === 0, `0 page errors ${errs.join(' | ')}`)
} catch (e) { ok(false, 'threw: ' + String(e).slice(0, 300)) } finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
