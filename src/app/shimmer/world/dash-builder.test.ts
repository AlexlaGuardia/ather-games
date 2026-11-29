// BETA M260 s1: the Dash tent floor as a builder map (pure). Run: npx tsx src/app/shimmer/world/dash-builder.test.ts
import { DASH_BRUSH_TILE, DASH_N, DASH_SIZE, DASH_LAYER_TILE, sampleDashBase, dashDeltaAt, cleanDashGround, cleanDashWater, dashPondCells, dashSandAt, DASH_SAND, dashBasinFill } from './dash-builder'
import { ARENA, emptyCourse, type DashCourse } from '../open/ather/dash-course'
import { applyBrush, mergeEdits, cleanTile, type Edits } from '../open/ather/wilds-edits'
import { cleanLayer, sameLayer } from './builder'
import { raceTrack, trackY, racerAt } from '../open/ather/dash-track'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

// ── 1. the tile IS the tent floor ──
ok(DASH_SIZE === ARENA && DASH_N === ARENA + 1 && DASH_BRUSH_TILE.cell === 1, 'the Dash tile is the ARENA square at a 1 m cell')
ok(DASH_BRUSH_TILE.ox === 0 && DASH_BRUSH_TILE.oz === 0, 'centred on the race floor (0, 0)')
const B = sampleDashBase()
ok(B.h.length === DASH_N * DASH_N && B.h.every(v => v === 0) && B.voidV.every(v => v === 0), 'the bare floor is flat 0, all ground')
ok(cleanTile({ [String(DASH_N * DASH_N - 1)]: 5 }) !== null, "the last vertex survives the game's cleanTile")

// ── 2. the World Builder's own brush sculpts it (a hill) and the layer carries terrain + course together ──
const E: Edits = {}
const heightAt = (x: number, z: number) => dashDeltaAt(E[DASH_LAYER_TILE] ?? null, x, z)
for (let i = 0; i < 40; i++) mergeEdits(E, applyBrush(heightAt, [DASH_BRUSH_TILE], E, { kind: 'raise', x: 10, z: 5, r: 12, s: 0.2 }))
const hill = dashDeltaAt(E[DASH_LAYER_TILE], 10, 5)
ok(hill > 3, `a raise brush builds a hill on the floor (${hill.toFixed(2)} m at its top)`)
ok(dashDeltaAt(E[DASH_LAYER_TILE], -40, -40) === 0, 'away from the hill the floor stays flat')
ok(dashDeltaAt(E[DASH_LAYER_TILE], 200, 0) === 0, 'off the floor = 0 (never NaN)')
const vk = Object.keys(E[DASH_LAYER_TILE])[0], vi = +vk % DASH_N, vj = Math.floor(+vk / DASH_N)
ok(Math.abs(dashDeltaAt(E[DASH_LAYER_TILE], vi - 45, vj - 45) - E[DASH_LAYER_TILE][vk] / 10) < 1e-9, 'exact at a vertex (dm / 10)')
const course: DashCourse = { ...emptyCourse(), strokes: [[[-30, 5], [-10, 5], [10, 5], [30, 5]]], marks: [{ x: 0, z: 5, kind: 'climb' }] }
const L = cleanLayer({ tiles: { [DASH_LAYER_TILE]: E[DASH_LAYER_TILE] }, course })
ok(!!L.tiles[DASH_LAYER_TILE] && !!L.course && L.course.strokes[0].length === 4, 'one layer carries the sculpt AND the course through the cleaner')
ok(sameLayer(L, cleanLayer(JSON.parse(JSON.stringify(L)))), 'it round-trips (draft -> version -> live file)')
const old = cleanLayer({ v: 1, tiles: {}, water: {}, falls: {}, course })
ok(!!old.course && Object.keys(old.tiles).length === 0, "M247's course-only layer still loads (format unchanged)")

// ── 3. the public route's shape + junk ──
const g = cleanDashGround({ v: 1, course, ground: E[DASH_LAYER_TILE] })!
ok(!!g && Object.keys(g).length === Object.keys(E[DASH_LAYER_TILE]).length, 'cleanDashGround reads the route ({ ground })')
ok(!!cleanDashGround(L), '... and a layer ({ tiles: { dash } })')
ok(cleanDashGround(null) === null && cleanDashGround({ ground: [1, 2] }) === null && cleanDashGround({ ground: { x: 3, '-1': 4, 99999999: 5, 7: 'a', 8: 0 } }) === null, 'junk / out-of-grid / zero = no sculpt')

// ── 4. the race stands on it ──
const flat = raceTrack(course), lifted = raceTrack(course, g)
ok(flat.published && lifted.published, 'the sprayed course races')
ok(flat.lift(10, 5) === 0 && Math.abs(lifted.lift(10, 5) - hill) < 1e-9, 'raceTrack(course, ground).lift = the sculpt; without ground = flat')
let maxLift = 0
for (let d = 0; d < lifted.track.len; d += 1) { const p = racerAt(lifted, d, 0); maxLift = Math.max(maxLift, lifted.lift(p.x, p.z)) }
ok(maxLift > 3, `the course runs over the hill (max lift along it ${maxLift.toFixed(2)} m)`)
ok(trackY(lifted.track, 5) === trackY(flat.track, 5), 'the section heights are unchanged (the lift adds on top)')


// ── M260 s3: the Water brush's pools (cleanDashWater, dashPondCells) + the sand look ──
{
  const N = DASH_N
  const cx = N - 1, k = (i: number, j: number) => String(j * cx + i)
  ok(cleanDashWater(null) === null && cleanDashWater({ water: {} }) === null && cleanDashWater({ water: { dash: { x: 1, [-1]: 3 } } }) === null, 's3 junk water reads as none')
  const lay = cleanDashWater({ water: { dash: { [k(45, 45)]: 10, [k(46, 45)]: 10, [k(10, 10)]: 0, [String(cx * cx)]: 10 } } })
  ok(!!lay && Object.keys(lay).length === 2, `s3 a layer's water.dash keeps the two real cells (${JSON.stringify(lay)})`)
  const route = cleanDashWater({ water: lay })
  ok(JSON.stringify(route) === JSON.stringify(lay), 's3 the route shape ({ water: { k: dm } }) reads the same')
  const flat = dashPondCells(null, lay)
  ok(flat.length === 2 && flat.every(c => c.y === 1) && flat[0].x0 === 0 && flat[0].z0 === 0, `s3 on the flat floor both cells are wet at 1 m, at their world spot (${JSON.stringify(flat)})`)
  // a hill under one cell: its corners stand at 2 m, over the 1 m level -> dry
  const hill: Record<string, number> = {}; for (const [i, j] of [[46, 45], [47, 45], [46, 46], [47, 46]]) hill[String(j * N + i)] = 20
  const onHill = dashPondCells(hill, lay)
  ok(onHill.length === 1 && onHill[0].x0 === 0, `s3 a cell whose ground stands above the level stays dry (${onHill.length} wet)`)
  ok(dashPondCells(null, null).length === 0, 's3 no water, no cells')
  const s0 = dashSandAt(0, 1), up = dashSandAt(4, 1), dn = dashSandAt(-4, 1)
  ok(Math.abs(s0[0] - DASH_SAND[0]) < 1e-9 && up[0] > s0[0] && dn[0] < s0[0] && s0[1] > s0[2], `s3 the floor is the old sand, lighter up a hill, darker in a dip (${s0.map(v => v.toFixed(2))})`)
}

// ── s5: a Water click inside a carved hollow fills it to its spill level (Alex 11-29 "bits of water") ──
{
  const C = DASH_N - 1, vid = (x: number, z: number) => Math.round(z + DASH_SIZE / 2) * DASH_N + Math.round(x + DASH_SIZE / 2)
  // a bowl dug in the flat floor with the World Builder's own Lower brush
  const G: Edits = {}, hA = (x: number, z: number) => dashDeltaAt(G[DASH_LAYER_TILE] ?? null, x, z)
  for (let i = 0; i < 30; i++) mergeEdits(G, applyBrush(hA, [DASH_BRUSH_TILE], G, { kind: 'lower', x: 5, z: -8, r: 7, s: 0.2 }))
  const bowl = G[DASH_LAYER_TILE]
  const f = dashBasinFill(bowl, 5, -8)!
  ok(!!f && hA(5, -8) < -1, `s5 a click in a bowl dug in flat floor floods it (${f?.cells} cells, bottom ${hA(5, -8).toFixed(2)} m)`)
  const vals = f ? new Set(Object.values(f.water)) : new Set()
  ok(!!f && vals.size === 1 && f.level === -0.1, `s5 one flat sheet at the rim (flat floor = 0 m, stored -0.1 m so it never sits over the sand): ${[...vals]}`)
  const wet = dashPondCells(bowl, f?.water ?? null)
  const far = Object.keys(f?.water ?? {}).every(k => { const i = +k % C, j = Math.floor(+k / C); return Math.hypot(i + 0.5 - 45 - 5, j + 0.5 - 45 + 8) < 8 })
  ok(far && wet.length > 60 && wet.every(c => Math.hypot(c.x0 + 0.5 - 5, c.z0 + 0.5 + 8) < 7.5), `s5 every wet cell is inside the bowl's rim, none outside (${wet.length} wet)`)
  // every cell of the bowl whose lowest corner is under the sheet is wet (the whole hollow, not a brush disc)
  let missing = 0
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) {
    const lo = Math.min(...[[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].map(([a, b]) => (bowl[String(b * DASH_N + a)] ?? 0) / 10))
    if (lo < -0.1 && !(f?.water ?? {})[String(j * C + i)]) missing++
  }
  ok(missing === 0, `s5 no cell under the sheet is left dry (${missing} missed)`)
  // a raised rim: the sheet sits at the LOWEST point of the rim
  const R: Record<string, number> = {}
  for (let z = -6; z <= 6; z++) for (let x = -6; x <= 6; x++) { const ring = Math.max(Math.abs(x), Math.abs(z)); R[String(vid(x, z))] = ring === 6 ? (x === 6 && z === 0 ? 15 : 30) : -10 }
  const fr = dashBasinFill(R, 0, 0)!
  ok(!!fr && fr.level === 1.5 && fr.cells === 12 * 12 && Object.values(fr.water).every(v => v === 15), `s5 a walled pit fills to its lowest rim point, 1.5 m (${fr?.level} m, ${fr?.cells} cells)`)
  // fall back to the brush
  ok(dashBasinFill(null, 0, 0) === null && dashBasinFill({}, 10, 10) === null, 's5 flat ground: no flood (the brush paints its disc)')
  const T: Record<string, number> = {}
  for (let x = -45; x <= 0; x++) for (let z = -2; z <= 2; z++) T[String(vid(x, z))] = -10   // a trench open to the floor's edge
  ok(dashBasinFill(T, -10, 0) === null, 's5 a hollow open to the edge: no flood (never fills the whole map)')
  ok(dashBasinFill(G[DASH_LAYER_TILE], 5, -8, 20) === null, 's5 a pool bigger than the cap: no flood')
  ok(dashBasinFill(bowl, 200, 0) === null && dashBasinFill(bowl, -30, 30) === null, 's5 off the floor / on flat sand beside the bowl: no flood')
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed')
process.exit(fails ? 1 : 0)
