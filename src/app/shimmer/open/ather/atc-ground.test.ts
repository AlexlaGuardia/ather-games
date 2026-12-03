// Run: npx tsx src/app/shimmer/open/ather/atc-ground.test.ts
// BETA M383 s2: LINGSTON'S 300 m SQUARE (the ATC's kept garden) is the Fair's no-go ground and is LEVEL.
//   (1) no Thistledown Fair tent pitches inside the square or near enough that its ground / HUD reach it: not in this season's
//       bake, not in any season pickTents rolls, not beside a settlement the owner asks a tent for; and the Fair still finds
//       every tent of its plan each season. At Benji's counter the HUD names Lingston, not the Fair.
//   (2) on the real tiles, with the season's road field, the square's dry ground sits flat (the Green's footprint dead level),
//       its edge blends back to the land with no cliff, and the road through it keeps a walkable grade.
import { readFileSync } from 'node:fs'
import { parseWilds, type Wilds } from './wilds'
import { tileOf, TILE_M } from './wilds-world'
import { roadField, clearing, withGlade, pickTents, evictKeptTents, ownerTentSpot, nearFair, tentsOf, TENT_PLAN, FAIR_CLEAR, FAIR_R, type Network, type Settlement } from './network'
import { ATC, ATC_HALF, ATC_LEVEL_Y, KEPT_FADE, BENJI, attendantSpots, atcWorld, toLocal, onLingston } from './lingston'
import { MAX_WALK_GRADIENT } from '../terrain-world'
import { LEVEL_MAX } from './relief'
import { makeVoids } from './wilds-voids'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// the square's ground as a tent sees it: the square itself, grown by a tent's own ground (its flat disc + the HUD's reach)
const MARGIN = Math.max(FAIR_CLEAR, FAIR_R)
const intoSquare = (x: number, z: number) => { const p = toLocal(x, z, ATC); return Math.max(Math.abs(p.x), Math.abs(p.z)) - ATC_HALF }
const clearOf = (x: number, z: number) => intoSquare(x, z) >= MARGIN

const B = 'public/open/wilds'
const net = withGlade(JSON.parse(readFileSync(`${B}/network-s1.json`, 'utf8')) as Network)

// 1a. this season's bake
const baked = tentsOf(net)
ok(baked.length === TENT_PLAN.length, `season 1 has its whole plan (${baked.length} of ${TENT_PLAN.length} tents)`)
for (const t of baked) ok(clearOf(t.x, t.z), `season 1 ${t.contest}${t.level ? ' ' + t.level : ''} tent stands clear of Lingston's square (${intoSquare(t.x, t.z).toFixed(0)} m out, want >= ${MARGIN})`)
// 1b. at Benji's counter (and anywhere on the square) the HUD names Lingston, never the Fair
const benji = attendantSpots()[BENJI]
ok(onLingston(benji.x, benji.z) && !nearFair(net, benji.x, benji.z), "at Benji's counter the HUD names Lingston, not the Fair")
let fairy = 0
for (let i = -ATC_HALF; i <= ATC_HALF; i += 10) for (let j = -ATC_HALF; j <= ATC_HALF; j += 10) { const w = atcWorld(i, j); if (nearFair(net, w.x, w.z)) fairy++ }
ok(fairy === 0, `no point of the square reads as the Fair (${fairy})`)

// 1c. every season pickTents rolls (the same paths, a fresh seed each season; ground test open so only the rule decides)
let worst = Infinity, short = 0
for (let season = 1; season <= 200; season++) {
  for (const fair of [null, net.fair]) {
    const tents = pickTents({ ...net, season, fair }, () => true)
    if (tents.length < TENT_PLAN.length) short++
    for (const t of tents) worst = Math.min(worst, intoSquare(t.x, t.z))
  }
}
ok(worst >= MARGIN, `over 200 seasons x 2 first-big-top cases no tent pitches in the square's ground (closest ${worst.toFixed(0)} m, want >= ${MARGIN})`)
ok(short === 0, `every season the Fair still finds its whole plan (${short} short)`)
// a first big top baked INSIDE the square is not kept there
{
  const inside = { x: ATC.x, z: ATC.z, yaw: 0, path: 'x' }
  const tents = pickTents({ ...net, season: 7, fair: inside }, () => true)
  ok(tents.length === TENT_PLAN.length && tents.every(t => clearOf(t.x, t.z)), 'a first big top baked inside the square moves out (the plan stays whole)')
}
// 1c'. a season already baked: only the tent on the square moves; the rest stay put, and it keeps its contest + level
{
  const inside = { ...baked[0], x: ATC.x + 20, z: ATC.z - 10 }
  const others = baked.slice(1).filter(t => clearOf(t.x, t.z))
  const ev = evictKeptTents(net, [inside, ...others], () => true)
  ok(!!ev && ev.length === others.length + 1 && clearOf(ev[0].x, ev[0].z) && ev[0].contest === inside.contest && (ev[0].level ?? null) === (inside.level ?? null), 'an evicted tent moves off the square keeping its contest + level')
  ok(!!ev && ev.slice(1).every((t, i) => t.x === others[i].x && t.z === others[i].z), 'every tent clear of the square stays where it was baked')
  ok(!!ev && ev.every((t, i) => ev.every((u, k) => k === i || Math.hypot(t.x - u.x, t.z - u.z) >= 450)), 'the moved tent keeps the troupe spacing')
}
// 1d. the owner's "the Fair pitches beside it" tent, for settlements all round the square's edge, the ground test only taking
// spots on the square's side (so only the kept-ground rule can keep the tent off it)
{
  let bad = 0, tried = 0
  for (let k = 0; k < 16; k++) for (const out of [20, 60]) {
    const a = (k / 16) * Math.PI * 2, r = ATC_HALF + out, w = atcWorld(Math.sin(a) * r, Math.cos(a) * r)
    const s = { id: `edge-${k}-${out}`, x: w.x, z: w.z } as Settlement, mine = intoSquare(w.x, w.z)
    const spot = ownerTentSpot({ ...net, paths: [], settlements: [s] }, s, [], (x, z) => intoSquare(x, z) < mine)
    tried++; if (spot && !clearOf(spot.x, spot.z)) bad++
  }
  ok(bad === 0, `owner tents beside settlements round the square's edge never pitch on its ground (${bad} of ${tried})`)
}

// 1e. no cloud void (a zone border's pit) is carved on the square: it straddles a zone edge (prod 12-03: the Green read -26 m)
{
  const vf = makeVoids(JSON.parse(readFileSync(`${B}/tiles.json`, 'utf8')), net)
  let worstW = 0
  for (let i = -ATC_HALF; i <= ATC_HALF; i += 4) for (let j = -ATC_HALF; j <= ATC_HALF; j += 4) { const w = atcWorld(i, j); worstW = Math.max(worstW, vf.weight(w.x, w.z)) }
  ok(worstW === 0, `no void is carved anywhere on the square (max weight ${worstW.toFixed(2)})`)
}

// 2. LEVEL: the real tiles, the season's road field (the same parse the page streams)
{
  const idx = JSON.parse(readFileSync(`${B}/tiles.json`, 'utf8'))
  const roads = roadField(net), clear = clearing(net)
  const voids = makeVoids(idx, net)   // the cloud voids the page carves, as it carves them
  const unlevelled = roads ? { ...roads, level: () => null } : null   // the same field with no kept ground: the land as it was
  const cache = new Map<string, { W: Wilds; R: Wilds; O: Wilds; waterY: number }>()
  const at = (x: number, z: number) => {
    const { tx, ty } = tileOf(x, z), k = `${tx},${ty}`
    if (!cache.has(k)) {
      const t = idx.tiles.find((e: { tx: number; ty: number }) => e.tx === tx && e.ty === ty)
      const meta = { ...JSON.parse(readFileSync(`${B}/${t.name}.json`, 'utf8')), tx, ty }
      const dm = new Int16Array(readFileSync(`${B}/${t.name}.bin`).buffer.slice(0)), bio = new Uint8Array(readFileSync(`${B}/${t.name}.biome`))
      cache.set(k, { W: parseWilds(meta, dm, bio, (() => 'meadows') as never, clear, true, roads, voids), R: parseWilds(meta, dm, bio, (() => 'meadows') as never, undefined, false), O: parseWilds(meta, dm, bio, (() => 'meadows') as never, clear, true, unlevelled), waterY: meta.waterY })
    }
    const c = cache.get(k)!, lx = x - tx * TILE_M, lz = z - ty * TILE_M
    return { h: c.W.heightAt(lx, lz), raw: c.R.heightAt(lx, lz), old: c.O.heightAt(lx, lz), waterY: c.waterY }
  }
  ok(!!roads, 'the season bake carries path heights (a road field)')
  ok(LEVEL_MAX === KEPT_FADE, `relief.ts LEVEL_MAX (${LEVEL_MAX}) = lingston.ts KEPT_FADE (${KEPT_FADE}): the field answers as far as the blend reaches`)
  { const raw: number[] = []
    for (let i = -ATC_HALF; i <= ATC_HALF; i += 10) for (let j = -ATC_HALF; j <= ATC_HALF; j += 10) { const w = atcWorld(i, j), q = at(w.x, w.z); if (q.raw >= q.waterY + 1.5) raw.push(q.raw) }
    raw.sort((p, q) => p - q); const med = raw[raw.length >> 1]
    ok(Math.abs(ATC_LEVEL_Y - med) < 1, `the square's level (${ATC_LEVEL_Y} m) is the land's own median there (${med.toFixed(2)} m): least cut + fill`) }
  // the dry ground (raw well above the water line: the stream at the square's back keeps its banks)
  let lo = Infinity, hi = -Infinity, n = 0, glo = Infinity, ghi = -Infinity
  for (let i = -ATC_HALF; i <= ATC_HALF; i += 5) for (let j = -ATC_HALF; j <= ATC_HALF; j += 5) {
    const w = atcWorld(i, j), q = at(w.x, w.z)
    if (Math.hypot(i, j) <= 60) { glo = Math.min(glo, q.h); ghi = Math.max(ghi, q.h) }   // the Green: EVERY point (prod 12-03 read 5.80 behind it)
    if (q.raw < q.waterY + 5) continue
    n++; lo = Math.min(lo, q.h); hi = Math.max(hi, q.h)
  }
  ok(n > 2000, `most of the square is dry ground (${n} samples)`)
  ok(hi - lo <= 0.3, `the square's dry ground is level (range ${(hi - lo).toFixed(2)} m, want <= 0.3)`)
  ok(ghi - glo <= 0.05, `the Green's footprint (r 60 m) is dead level (range ${(ghi - glo).toFixed(3)} m)`)
  // no cliff: wherever the levelling MOVED the ground (the square + its KEPT_FADE ring), the steepest 4 m step stays well under
  // the walk limit (ground it left alone keeps the Wilds' own outcrops and banks, steep on purpose: relief.ts climb country)
  let steep = 0, where = '', moved = 0
  const R = ATC_HALF + KEPT_FADE
  for (let i = -R; i <= R; i += 4) for (let j = -R; j <= R; j += 4) {
    const a = atcWorld(i, j), b = atcWorld(i + 4, j), c = atcWorld(i, j + 4), qa = at(a.x, a.z), qb = at(b.x, b.z), qc = at(c.x, c.z)
    if (qa.raw < qa.waterY + 1) continue
    if ([a, b, c].some(q => voids.weight(q.x, q.z) > 0)) continue   // a zone border's void past the square: its lip is a drop on purpose
    if ([qa, qb, qc].every(q => Math.abs(q.h - q.old) < 0.05)) continue   // untouched ground
    moved++
    const g = Math.max(Math.abs(qb.h - qa.h), Math.abs(qc.h - qa.h)) / 4
    if (g > steep) { steep = g; where = `${i},${j} (it was ${(Math.max(Math.abs(qb.old - qa.old), Math.abs(qc.old - qa.old)) / 4).toFixed(2)}, raw ${qa.raw.toFixed(1)})` }
  }
  ok(moved > 3000, `the levelling moved the square's ground (${moved} samples)`)
  // (the steepest is the stream bank at the square's back corner: the level eases down to the water there, walkable, no step)
  ok(steep < MAX_WALK_GRADIENT * 0.8, `no cliff in or round the square (steepest ${steep.toFixed(2)} at ${where}, want < ${(MAX_WALK_GRADIENT * 0.8).toFixed(2)})`)
  // the road through: walk each path point to point inside the square + 80 m, the ground under it keeps a road's grade
  let roadG = 0
  for (const p of net.paths) for (let k = 1; k < p.pts.length; k++) {
    const [ax, az] = p.pts[k - 1], [bx, bz] = p.pts[k]
    if (intoSquare(ax, az) > 80 && intoSquare(bx, bz) > 80) continue
    const L = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.ceil(L / 4))
    for (let s = 1; s <= m; s++) {
      const x0 = ax + ((bx - ax) * (s - 1)) / m, z0 = az + ((bz - az) * (s - 1)) / m, x1 = ax + ((bx - ax) * s) / m, z1 = az + ((bz - az) * s) / m
      roadG = Math.max(roadG, Math.abs(at(x1, z1).h - at(x0, z0).h) / (L / m))
    }
  }
  ok(roadG < 0.35, `the roads in meet the level ground at a walkable grade (steepest ${roadG.toFixed(2)})`)
}

console.log(`${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL', f); process.exit(1) }
