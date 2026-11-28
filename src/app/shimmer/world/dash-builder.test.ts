// BETA M260 s1: the Dash tent floor as a builder map (pure). Run: npx tsx src/app/shimmer/world/dash-builder.test.ts
import { DASH_BRUSH_TILE, DASH_N, DASH_SIZE, DASH_LAYER_TILE, sampleDashBase, dashDeltaAt, cleanDashGround } from './dash-builder'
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

console.log(fails ? `\n${fails} FAILED` : '\nall passed')
process.exit(fails ? 1 : 0)
