// Run: npx tsx src/app/shimmer/open/ather/atc-ground.test.ts
// BETA M383 s2: LINGSTON'S 300 m SQUARE (the ATC's kept garden) is LEVEL, never voided, and the HUD names it.
//   (1) on the square (Benji's counter included) the HUD names Lingston, never the Fair (Magii df89e8c, Alex 12-03: the Fair
//       settles as a carnival INSIDE Lingston, so its tents may stand there; the place is still Lingston). No zone border's void
//       is carved on the square.
//   (2) on the real tiles, with the season's road field and the page's voids, the square's dry ground sits flat (the Green's
//       footprint dead level at every point), its edge blends back to the land with no cliff, and the road through it keeps a
//       walkable grade.
import { readFileSync } from 'node:fs'
import { parseWilds, type Wilds } from './wilds'
import { tileOf, TILE_M } from './wilds-world'
import { roadField, clearing, withGlade, nearFair, tentsOf, type Network } from './network'
import { ATC_HALF, ATC_LEVEL_Y, KEPT_FADE, BENJI, attendantSpots, atcWorld, toLocal, onLingston, ATC } from './lingston'
import { MAX_WALK_GRADIENT } from '../terrain-world'
import { LEVEL_MAX } from './relief'
import { makeVoids } from './wilds-voids'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

const intoSquare = (x: number, z: number) => { const p = toLocal(x, z, ATC); return Math.max(Math.abs(p.x), Math.abs(p.z)) - ATC_HALF }

const B = 'public/open/wilds'
const net = withGlade(JSON.parse(readFileSync(`${B}/network-s1.json`, 'utf8')) as Network)

ok(tentsOf(net).some(t => intoSquare(t.x, t.z) < 0), "this season's bake has a tent on the square (so the HUD assert below bites)")
// 1b. at Benji's counter (and anywhere on the square) the HUD names Lingston, never the Fair
const benji = attendantSpots()[BENJI]
ok(onLingston(benji.x, benji.z) && !nearFair(net, benji.x, benji.z), "at Benji's counter the HUD names Lingston, not the Fair")
let fairy = 0
for (let i = -ATC_HALF; i <= ATC_HALF; i += 10) for (let j = -ATC_HALF; j <= ATC_HALF; j += 10) { const w = atcWorld(i, j); if (nearFair(net, w.x, w.z)) fairy++ }
ok(fairy === 0, `no point of the square reads as the Fair (${fairy})`)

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
