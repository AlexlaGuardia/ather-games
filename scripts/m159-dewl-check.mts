// ── M159: DEWLS, PLAYED at 390x844. A fresh keeper mines one of every crystal kind in the Wilds: exactly Alex's dewls lie on the ground
// beside the usual drop (raw 1 · elements + hidden 2 · pure 3 · Ather 5); a node touched before dewls came still gives them; a full
// bag leaves them lying and says so; walked over, the bag holds them, the signed first line shows once ever; a fall drops them with
// the pack and walking back onto it returns them.   npx tsx scripts/m159-dewl-check.mts [--url ...] [--out dir] [--only raw,pure]
// M446 s2: every page load passes ?spine=0 (M457 12-05: a keeper with no tutorial save is sent to the Station course on the spine)
import puppeteer from 'puppeteer-core'
import { readFileSync, existsSync, mkdirSync } from 'fs'
import { parseWilds, walkableIn, BIOME, type WildsMeta } from '../src/app/shimmer/open/ather/wilds'
import type { Zone } from '../src/app/shimmer/open/ather/forestry'
import { withGlade, type Network } from '../src/app/shimmer/open/ather/network'
import { makeVoids } from '../src/app/shimmer/open/ather/wilds-voids'
import { aimAt } from './lib/aim.mts'
import { collect, lootOf } from './lib/loot.mts'
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
import { wildsStateKey } from '../src/app/shimmer/open/ather/wilds-base'
// M446 s17: a full dewl stack is the game's cap (M381 4f843eada, Alex 12-03: dewls stack to 999; the old 99 stack TOOK the pile)
import { DEWL_STACK } from '../src/app/shimmer/open/shared/inventory'
import { learnLevel, type LearnKind } from '../src/app/shimmer/open/ather/prospect-learn'
// M446 s2: on the v2 Wilds the node state is per map (M396 s2b): 'open.mined.v1' -> 'open.mined.v1.ather2'; the game's own rule
const MINED = wildsStateKey('open.mined.v1', ''), GATHER = wildsStateKey('open.gather.v1', '')
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m159'); mkdirSync(out, { recursive: true })
// M446 s2: the game moved on since 11-25. M185 s2 (RULED c73ab4e): a SMALL MANA SEEP took every Wilds raw node's slot (tier 1 = 1 dewl;
// a seep pays shards only, no blankstone); M281 (RULED ab40dea): pure + Ather have NO node (rare drops of a large seep), so there is
// nothing to mine for those two rows. The v2 Wilds hold 0 raw / pure / ather nodes, so those rows could never be found.
const WANT: Record<string, number> = { seep_s: 1, violet: 2, storm: 2, earth: 2, water: 2, egg: 2 }
const SEEP = (k: string) => k.startsWith('seep_')
const KINDS = flag('--only', Object.keys(WANT).join(',')).split(',')
// M446 s37: since M501 s4 (eeda08785, 12-08) a fresh keeper finds dewls only from Prospecting 3 and a node kind breaks for nothing below its
// ruled level (storm 15, egg 45): the keeper learns Prospecting to the highest level the run needs (the game's own PROSPECT_LEARN), read back.
// --know <n> overrides it (n < 3 = the mutation: no dewls are found, the dewl legs go RED).
const KNOW = Number(flag('--know', String(Math.max(learnLevel('dewl'), ...KINDS.map(k => learnLevel(k as LearnKind))))))
// M446 s18: --fill N = the dewl stack the full-bag leg fills to (default the game's DEWL_STACK). A MUTATION hook only: --fill 99 must turn that leg red
const FILL = Number(flag('--fill', '0')) || 0
const FIRST = 'A dewl. Burrfolk stalls take them.'   // SIGNED 11-25b D
const D = WILDS_DIR, idx = JSON.parse(readFileSync(D + 'tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number; nodes: { i: number; j: number; zone?: Zone }[] }[] }
const V = makeVoids(idx as never, withGlade(JSON.parse(readFileSync(D + 'network-s1.json', 'utf8')) as Network))
// M446 s3: the offline parse gives ENTRY POINTS only (a walkable stand in a tile: tile/lx/lz, world ex/ez); the crystals to mine are picked
// from what the GAME holds there (window.__wildsNodes, scout() below): on prod no crystal of the offline v2 parse stood within 120 m of the
// game's (edesk 1206-020344), the game's parse applies roads / keep-out / node zones the offline one does not.
interface Cand { kind: string; id: string; tile: string; x: number; z: number; lx: number; lz: number; sx: number; sz: number; ex?: number; ez?: number }
const entries: Cand[] = []
const cands: Record<string, Cand[]> = {}
for (const t of [...idx.tiles].sort((a, b) => Math.hypot(a.tx, a.ty) - Math.hypot(b.tx, b.ty))) {
  if (!existsSync(D + t.name + '.bin') || Object.keys(WANT).every(k => (cands[k]?.length ?? 0) >= 6)) continue   // M446 s18: ALL kinds, so --only scouts the same entry tiles as a full run (1207-214436 --only violet,storm stopped at 15 entries, before w2_-2: the one tile holding violet)
  const b = readFileSync(D + t.name + '.bin'), bio = readFileSync(D + t.name + '.biome'), zm = new Map(t.nodes.map(n => [`${n.i},${n.j}`, n.zone ?? 'meadows'])), meta = JSON.parse(readFileSync(D + t.name + '.json', 'utf8')) as WildsMeta
  const W = parseWilds(meta, new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), new Uint8Array(bio), (i, j) => (zm.get(`${i},${j}`) ?? 'meadows') as Zone)
  for (const c of W.crystals) {
    const list = (cands[c.kind] ??= []); if (list.length >= 6 || list.filter(o => o.tile === t.name).length >= 2 || Math.abs(c.x) > 470 || Math.abs(c.z) > 470) continue
    for (let a = 0; a < 8; a++) {
      const sx = c.x + Math.cos(a * Math.PI / 4) * 5, sz = c.z + Math.sin(a * Math.PI / 4) * 5, wx = sx + t.tx * 1000, wz = sz + t.ty * 1000
      if (W.biomeAt(sx, sz) === BIOME.water || W.heightAt(sx, sz) < meta.waterY + 0.6 || !walkableIn(W, sx, sz, 0.6) || Math.abs(W.heightAt(sx, sz) - c.y) > 1.2 || V.weight(wx, wz) > 0 || V.weight(c.x + t.tx * 1000, c.z + t.ty * 1000) > 0) continue
      if (W.trees.some(tr => Math.hypot(tr.x - sx, tr.z - sz) < 2 || Math.hypot(tr.x - c.x, tr.z - c.z) < 3) || W.crystals.some(o => o !== c && Math.hypot(o.x - sx, o.z - sz) < 3)) continue
      if (!list.length || entries.every(e => e.tile !== t.name)) entries.push({ kind: c.kind, id: c.id, tile: t.name, x: c.x + t.tx * 1000, z: c.z + t.ty * 1000, lx: sx, lz: sz, sx: wx, sz: wz })
      list.push({ kind: c.kind, id: c.id, tile: t.name, x: c.x + t.tx * 1000, z: c.z + t.ty * 1000, lx: sx, lz: sz, sx: wx, sz: wz }); break
    }
  }
}
let fails = 0
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
// M446 s18: a drop lies LOOT_LIFE_MS (90 s, wall clock); the full-bag leg's two reloads + travels outlast that on the EliteDesk (~3 fps), so
// the pile it proved stays on the ground was gone when the keeper came back (1207-220209: violet picked up, 1 in the bag). The check's own
// reload time is not the player's: after that leg the next document re-stamps the stored drops as fresh (sessionStorage 'm159.fresh').
await p.evaluateOnNewDocument(() => {
  if (!sessionStorage.getItem('m159.fresh')) return
  sessionStorage.removeItem('m159.fresh'); const t = Date.now()
  for (const k of Object.keys(localStorage)) if (k.includes('open.loot.v1')) { try { const v = JSON.parse(localStorage.getItem(k)!); v.drops = (v.drops ?? []).map((d: { at: number }) => ({ ...d, at: t })); localStorage.setItem(k, JSON.stringify(v)) } catch { /* not a loot shelf */ } }
})
await p.evaluateOnNewDocument(() => {
  if (sessionStorage.getItem('m159')) return
  sessionStorage.setItem('m159', '1'); localStorage.setItem('ather:shimmer:birthRune', 'star')
  localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }))
  localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots: Array(32).fill(null), gifts: ['bait1'] }))
  // M446 s17: Fuli / Rhyloid / the hidden one are HIGH gems (prospecting.ts HIGH_GEMS, dial need 3); the gift (worn) spike is rung 1, so
  // they cost 900 mana against a 100 bar: RED, and since M352 s1b (12-01) a red node asks 'Start anyway' and mine() never began
  // (s16 edesk 1207-204029: violet never finished). The keeper holds the spike M185 s1 rules for them (Shimmeroak, rung 3, own mana);
  // the dewls this check counts do not depend on the spike (minePlan rolls by the node's TIER)
  localStorage.setItem('open.tools.v1', JSON.stringify({ prospecting: { toolId: 'shimmeroak_spike', usesRemaining: 1 } }))
})
const A = <T,>(fn: string) => p.evaluate(`window.__ather.${fn}`) as Promise<T>
const frame = async () => { try { await p.screenshot({ path: `${out}/_f.png`, clip: { x: 0, y: 0, width: 64, height: 64 } }) } catch { /* slow */ } }
const ls = (k: string) => p.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), k)
const text = () => p.evaluate(() => document.body.innerText)
/** mine() at the aimed node; a node still RED (M352 s1b) answers the game's own ask with its own button */
const mineGo = async () => { await A('mine()'); await sleep(200)
  const asked = await p.evaluate(() => { const f = document.querySelector('[data-panel="nodeask"]'); if (!f) return false; const b = [...f.querySelectorAll('button')].find(x => x.textContent?.trim() === 'Start anyway') as HTMLButtonElement | undefined; b?.click(); return true })
  if (asked) console.log('     (a red node asked first: Start anyway)') }
// M446 s18: what of an item the bag holds (a fetching spirit can toss a drop into the bag before the check reads the ground: 1207-220209 egg read 1 dewl on the ground, the other already bagged)
const held = async (item: string) => (((await ls('open.inv.v1'))?.slots ?? []) as ({ id: string; n: number } | null)[]).reduce((a, s) => a + (s?.id === item ? s.n : 0), 0)
const bag = async () => (((await ls('open.inv.v1'))?.slots ?? []) as ({ id: string; n: number } | null)[]).reduce((a, s) => a + (s?.id === 'dewl' ? s.n : 0), 0)
const load = async () => { await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 240000 }); await p.waitForFunction(() => !!(window as any).__ather?.travel && !!(window as any).__ather?.mine, { timeout: 240000, polling: 1000 }); await sleep(3000) }
const travel = async (c: { tile: string; lx: number; lz: number; sx: number; sz: number; ex?: number; ez?: number }) => {
  for (let k = 0; k < 14; k++) {
    await p.evaluate((c) => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'm159', tile: c.tile, x: c.lx, y: 0, z: c.lz, biome: 4, made: 0 } }), c); await sleep(4000); await frame()
    const s = await A<{ px: number; pz: number }>('state()'); if (await A('zone()') === 'wilds' && Math.hypot(s.px - (c.ex ?? c.sx), s.pz - (c.ez ?? c.sz)) < 12) break
  }
  await sleep(3000); await p.evaluate(c => (window as any).__ather.tp(c.sx, c.sz), c); await sleep(1500); await frame()
}
const bagFill = async (full: boolean) => { await p.evaluate(f => { const i = JSON.parse(localStorage.getItem('open.inv.v1')!); i.slots = i.slots.map((s: { id: string } | null, k: number) => f ? s ?? { id: 'junk' + k, n: 1 } : s?.id.startsWith('junk') ? null : s); localStorage.setItem('open.inv.v1', JSON.stringify(i)) }, full); await load() }
/** aim at a candidate of the kind, work it to the end; the ids of what it dropped */
const mineOne = async (kind: string, strip = false): Promise<{ c: Cand; drops: { item: string; n: number }[] } | null> => {
  for (let c of cands[kind] ?? []) {
    await travel(c); let on = false
    // M446 s2: the offline parse (relief, no roads / keep-out / node zones) is not the game's v2 parse: aim at the node the GAME stands
    // there (window.__wildsNodes), same id, else the nearest node of the same kind within 120 m (its id then rides the rest of the run: on prod the offline
    // parse's v2 nodes do not stand where the game's do, 12-05 edesk run: trees there, no node of the kind within 30 m)
    // the tile streams in after the travel (a slow parse on the EliteDesk): wait for the game to hold nodes here before reading them
    type Near = { trees: unknown[]; crystals: { id: string; x: number; z: number; kind: string }[] } | null
    let near: Near = null
    for (let i = 0; i < 60; i++) { near = await p.evaluate((x, z) => (window as any).__wildsNodes?.(x, z, 120) ?? null, c.x, c.z) as Near; if (near && (near.crystals.length || near.trees.length)) break; await frame(); await sleep(1000) }
    const live = near?.crystals ?? []
    if (!near || !(near.crystals.length || near.trees.length)) { const s = await A<{ px: number; pz: number }>('state()'); console.log(`     (${kind} ${c.id}: the game holds no nodes near (${c.x.toFixed(0)}, ${c.z.toFixed(0)}) after 60 s; hook ${near ? 'set' : 'missing'}, keeper at (${s.px.toFixed(0)}, ${s.pz.toFixed(0)}) in ${await A('zone()')})`) }
    const g = live.find(o => o.id === c.id) ?? live.filter(o => o.kind === kind).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0]
    if (!g) { console.log(`     (${kind} ${c.id}: the game stands no ${kind} node here (${live.length} nodes near), next)`); continue }
    if (g.id !== c.id || Math.hypot(g.x - c.x, g.z - c.z) > 0.5) { console.log(`     (${kind}: offline ${c.id} -> game ${g.id}, ${Math.hypot(g.x - c.x, g.z - c.z).toFixed(1)} m)`); c = { ...c, id: g.id, x: g.x, z: g.z }; await p.evaluate((x, z) => (window as any).__ather.tp(x + 4, z), g.x, g.z); await sleep(1500); await frame() }
    // M446 s3: a stand 4 m off the node on one of four sides (a tree or a slope can block one side)
    for (const [dx, dz] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) { if (on) break
      await p.evaluate((x, z) => (window as any).__ather.tp(x, z), c.x + dx, c.z + dz); await sleep(1500); await frame()
      for (let i = 0; i < 4 && !on; i++) { await aimAt(p, c.x, c.z, 0.5); await frame(); on = (await A<{ id: string } | null>('crystal()'))?.id === c.id; if (!on) await sleep(500) } }
    if (!on) { console.log(`     (${kind} ${c.id}: not in the crosshair, next)`); continue }
    await A('setMana(100)'); await mineGo(); await frame()
    if (strip) {   // what a save from before dewls looks like: the roll without them
      // M446 sweep2: the record is written as the work begins, a frame or more after mine() (EliteDesk 1206-040709 read it at once: threw)
      for (let i = 0; i < 40 && !(await ls(GATHER))?.[`crystal:${c.id}`]; i++) { await frame(); await sleep(250); if (i % 8 === 7) await mineGo() }
      if (!(await ls(GATHER))?.[`crystal:${c.id}`]) { ok(false, `${kind}: a half-worked record to strip (none under ${GATHER} crystal:${c.id})`); continue }
      await p.evaluate((k, GK) => { (window as any).__strip = 1; const g = JSON.parse(localStorage.getItem(GK)!); g[k].drops = g[k].drops.filter((d: { id: string }) => d.id !== 'dewl'); localStorage.setItem('m159.strip', JSON.stringify(g)) }, `crystal:${c.id}`, GATHER)
      const g = await p.evaluate(() => localStorage.getItem('m159.strip')!); await p.evaluateOnNewDocument((g, GK) => { const s = localStorage.getItem('m159.strip'); if (s) { localStorage.setItem(GK, s); localStorage.removeItem('m159.strip') } void g }, g, GATHER)
      await load(); await travel(c)
      for (let i = 0; i < 8; i++) { await aimAt(p, c.x, c.z, 0.5); await frame(); if ((await A<{ id: string } | null>('crystal()'))?.id === c.id) break; await sleep(500) }
      ok(!((await ls(GATHER))?.[`crystal:${c.id}`]?.drops ?? [{ id: 'dewl' }]).some((d: { id: string }) => d.id === 'dewl'), `${kind}: an old half-worked record, no dewls in its roll`)
      await mineGo()
    }
    for (let i = 0; i < 400 && !(await ls(MINED))?.[c.id]; i++) { await A('setMana(100)'); await p.evaluate(() => { const k = (window as any).__ather.combat?.()?.keeper; if (k) k.hp = 100 }); await frame(); if (!(await A('chan()')) && !(await ls(MINED))?.[c.id]) { await aimAt(p, c.x, c.z, 0.5); await mineGo() } }
    if (!(await ls(MINED))?.[c.id]) { console.log(`     (${kind} ${c.id}: never finished, ${await A('zone()')}, next)`); continue }   // Hollows took the keeper: not this check's subject
    return { c, drops: (await lootOf(p)).filter(d => d.id.startsWith(`crystal:${c.id}:`)) }
  }
  return null
}
/** M446 s3: walk the entry tiles and take, per kind, the crystals the GAME holds there (nearest the entry first, none in a void) */
const scout = async () => {
  for (const k of KINDS) cands[k] = []
  // M446 sweep2: past the first 10 entry tiles only while a kind still has NO candidate (1206-040709: 0 violet in 10 reaches)
  for (const [n, e] of entries.entries()) {
    if (KINDS.every(k => cands[k].length >= 3) || (n >= 10 && KINDS.every(k => cands[k].length >= 1)) || n >= 24) break
    await travel(e)
    type Near = { crystals: { id: string; x: number; z: number; kind: string }[] } | null
    let near: Near = null
    for (let i = 0; i < 60; i++) { near = await p.evaluate((x, z) => (window as any).__wildsNodes?.(x, z, 1500) ?? null, e.sx, e.sz) as Near; if (near?.crystals.length) break; await frame(); await sleep(1000) }
    const got = (near?.crystals ?? []).filter(o => V.weight(o.x, o.z) <= 0).sort((a, b) => Math.hypot(a.x - e.sx, a.z - e.sz) - Math.hypot(b.x - e.sx, b.z - e.sz))
    const byKind: Record<string, number> = {}; for (const o of near?.crystals ?? []) byKind[o.kind] = (byKind[o.kind] ?? 0) + 1
    console.log(`     scout ${e.tile}: the game holds ${near?.crystals.length ?? 0} crystals in reach ${JSON.stringify(byKind)}`)
    for (const o of got) { const l = cands[o.kind]; if (!l || l.length >= 6 || l.some(c => c.id === o.id)) continue
      l.push({ kind: o.kind, id: o.id, tile: e.tile, x: o.x, z: o.z, lx: e.lx, lz: e.lz, sx: o.x + 4, sz: o.z, ex: e.sx, ez: e.sz }) }
  }
}
try {
  await load()
  const gotLv = await p.evaluate((l: number) => (window as any).__ather.skillTo?.('prospecting', l) ?? null, KNOW)
  console.log(`     prospecting learned to ${gotLv} (want ${KNOW})`)
  if (gotLv !== KNOW) { ok(false, `prospecting learned to ${KNOW} (read ${gotLv})`) }
  await scout(); let have = 0, first = 0, n = 0
  for (const k of KINDS) {
    if (n === 1) { await bagFill(true) }
    const d0 = await held('dewl'), s0 = await held('blankstone')
    const r = await mineOne(k, n === 2)
    ok(!!r, `${k}: found and worked (${cands[k]?.length ?? 0} candidates)`); if (!r) { n++; continue }
    const early = (await held('dewl')) - d0, earlyStone = (await held('blankstone')) - s0   // M446 s18: fetched into the bag before the read
    const d = r.drops.filter(o => o.item === 'dewl').reduce((a, o) => a + o.n, 0) + early
    if (early || earlyStone) console.log(`     (${k}: a spirit bagged ${early} dewls / ${earlyStone} blankstone before the ground was read)`)
    ok(d === WANT[k] && (SEEP(k) || earlyStone > 0 || r.drops.some(o => o.item === 'blankstone')) && r.drops.some(o => o.item !== 'blankstone' && o.item !== 'dewl'), `${k}: ${d} dewls on the ground (want ${WANT[k]}) beside ${JSON.stringify(r.drops.filter(o => o.item !== 'dewl').map(o => `${o.item} ${o.n}`))}`)
    try { await p.screenshot({ path: `${out}/${k}.png` }) } catch { /* slow */ }
    if (n === 1) {   // full: an existing dewl stack would take it, so the bag is emptied of dewls by the first kind's stack: fill that too
      const st = await ls('open.inv.v1') as { slots: ({ id: string; n: number } | null)[] }
      ok(st.slots.every(Boolean), 'full: every slot taken')
      await p.evaluate((DS: number) => { const i = JSON.parse(localStorage.getItem('open.inv.v1')!); i.slots = i.slots.map((s: { id: string; n: number }) => s.id === 'dewl' ? { id: 'dewl', n: DS } : s); localStorage.setItem('open.inv.v1', JSON.stringify(i)); sessionStorage.setItem('m159.fresh', '1') }, FILL || DEWL_STACK)   // s18: fresh for this leg's reload too (1207-222520 red)
      await load(); await travel(r.c); const row = (await lootOf(p)).find(o => o.item === 'dewl')
      if (row) { await p.evaluate((x, z) => (window as any).__ather.tp(x, z), row.x, row.z); let said = false; for (let i = 0; i < 12; i++) { await frame(); said ||= (await text()).includes('Your bag is full.'); await sleep(300) }
        const still = (await lootOf(p)).some(o => o.id === row.id), b = await bag(); ok(said && b === DEWL_STACK && still, `full: the dewls stay on the ground and the bag says why (said ${said}, bag ${b} of ${DEWL_STACK}, pile there ${still})`) } else ok(false, 'full: a dewl pile to try')
      await p.evaluate(h => { const i = JSON.parse(localStorage.getItem('open.inv.v1')!); i.slots = i.slots.map((s: { id: string; n: number }) => s.id === 'dewl' ? { id: 'dewl', n: h } : s); localStorage.setItem('open.inv.v1', JSON.stringify(i)); sessionStorage.setItem('m159.fresh', '1') }, have)
      await bagFill(false); await travel(r.c)
    }
    let seen = false; const w = (async () => { for (let i = 0; i < 3; i++) await collect(p, frame) })(); let done = false; void w.then(() => { done = true })
    while (!done) { seen ||= (await text()).includes(FIRST); await sleep(200) }
    for (let i = 0; i < 10; i++) { await frame(); seen ||= (await text()).includes(FIRST); await sleep(200) }
    if (seen) first++; have += d
    ok((await bag()) === have, `${k}: picked up, ${await bag()} dewls in the bag`)
    if (n === 0) ok(seen, `the first dewl says "${FIRST}"`)
    n++
  }
  ok(first === 1, `the first line showed once (${first})`)
  // the fall
  // M446 s18: the fall at the first kind WITH a candidate (a kind with none threw here)
  const c0 = KINDS.map(k => cands[k]?.[0]).find(Boolean)!; await travel(c0); const had = await bag()
  await A('fall()'); await sleep(6000); await frame()
  const pk = await A<{ x: number; z: number; items: { id: string; n: number }[] } | null>('pack()'), inPack = pk?.items.filter(i => i.id === 'dewl').reduce((a, i) => a + i.n, 0)
  ok(had > 0 && (await bag()) === 0 && inPack === had, `a fall drops them with the pack (${inPack} of ${had}, bag ${await bag()})`)
  if (pk) { await travel(c0); await p.evaluate((x, z) => (window as any).__ather.tp(x + 4, z), pk.x, pk.z); await sleep(1000); await frame(); await p.evaluate((x, z) => (window as any).__ather.tp(x, z), pk.x, pk.z); for (let i = 0; i < 20 && (await bag()) !== had; i++) { await frame(); await sleep(300) } }
  ok((await bag()) === had, `touched: ${await bag()} back`)
  ok(errs.length === 0, `0 page errors ${errs.join(' | ')}`)
} catch (e) { ok(false, 'threw: ' + String(e).slice(0, 300)) } finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
