// BETA M84 s3: published zone builds in the game (pure). Run: npx tsx src/app/shimmer/open/ather/zone-parts.test.ts
import { publishedZones, zoneParts, zonePartBoxes, withZoneParts, zoneClearRects, zoneKeepOut, ZONE_CLEAR_M } from './zone-parts'
import { FURNITURE } from './furniture'
import type { Shape } from '../terrain-world'
import { parseGladeLayer, gladeLayerEmpty } from './glade-layer'
import { createCourser, tickCourser } from '../courser'
import { carPush, aabbToOBox } from '../foot-extras'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6

// a live layer as the builder publishes it: one zone at (100, -40)..(112, -30), ground 3 m, with a wide slab, a bench on it, a wall
const layer = {
  v: 1, tiles: {}, water: {}, falls: {},
  zones: [
    { id: 'za', x0: 100, z0: -40, x1: 112, z1: -30, h: 3, tag: { kind: 'other' }, prev: {}, build: [
      { id: 'p1', item: 'goldwood_slab_wide', x: 4, z: 4, q: 0 },
      { id: 'p2', item: 'goldwood_bench', x: 4, z: 4, q: 0 },
      { id: 'p3', item: 'goldwood_panel_wide', x: 8, z: 2, q: 0.5 },
      { id: 'p4', item: 'goldwood_stool', x: 10, z: 8, q: 0 },
      { id: 'px', item: 'not_a_thing', x: 1, z: 1, q: 0 },
    ] },
    { id: 'zb', x0: 0, z0: 0, x1: 10, z1: 10, h: 1, tag: null, prev: {} },   // no build: not a published build
  ],
}
const wallItem = 'goldwood_panel_wide'
const zs = publishedZones(layer)
ok(zs.length === 1 && zs[0].id === 'za', 'only zones WITH a build (or a tag, M114 s2) are published; untagged + no build = dropped')
ok(publishedZones({ zones: [{ id: 'zt', x0: 0, z0: 0, x1: 10, z1: 10, h: 1, tag: { kind: 'other' }, prev: {} }] }).length === 1, 'M114 s2: a tagged zone with no build is published (its E point)')
ok(zs[0].build!.length === 4, 'junk parts dropped (unknown item), real ones kept')
ok(zs[0].tag?.kind === 'other', 'the tag rides along in the published data')
ok(publishedZones(null).length === 0 && publishedZones({ zones: 'x' }).length === 0, 'junk layer = no zones')

const ground = (x: number, z: number) => (x >= 90 && x <= 130 ? 3 : NaN)
const parts = zoneParts(zs, ground)
const by = (id: string) => parts.find(p => p.key === `za:${id}`)!
ok(parts.length === 4, 'every part drawn')
ok(near(by('p1').x, 104) && near(by('p1').z, -36), 'zone-local -> world (x0 + x, z0 + z)')
ok(near(by('p1').y, 3), 'a slab stands on the ground')
ok(near(by('p2').y, 3 + FURNITURE.goldwood_slab_wide.h), 'a bench ON the slab stands on the slab top (player rule)')
ok(near(by('p4').y, 3), 'a stool off the slab stands on the ground')
ok(by('p3').q === 0.5, 'the turn is kept')
ok(zoneParts(zs, () => NaN).length === 0, 'no ground (void) = no part')

const boxes = zonePartBoxes(parts)
ok(!boxes.some(b => b.x0 <= 110 && b.x1 >= 110 && b.z0 <= -32 && b.z1 >= -32), 'the stool (not solid) has no box')
const bench = boxes.filter(b => b.x0 <= 104 && b.x1 >= 104 && b.z0 <= -36 && b.z1 >= -36 && b.y1 > 3 + FURNITURE.goldwood_slab_wide.h + 0.1)
ok(bench.length === 1 && near(bench[0].y1, 3 + FURNITURE.goldwood_slab_wide.h + FURNITURE.goldwood_bench.h), 'the bench box tops out at slab + bench')
const wallBoxes = boxes.filter(b => b.x0 >= 100 && b.x1 <= 112 && Math.abs((b.x0 + b.x1) / 2 - 108) < FURNITURE[wallItem].w && Math.abs((b.z0 + b.z1) / 2 + 38) < FURNITURE[wallItem].w)
ok(wallBoxes.length > 1, `a 45 deg wall panel blocks as a chain of boxes (${wallBoxes.length})`)

// the shape: the walker meets the bench; elsewhere the base answers unchanged (the same array)
const baseBox = [{ x0: 0, y0: 0, z0: 0, x1: 1, y1: 1, z1: 1 }]
const shape: Shape = { ground, solids: () => baseBox, water: () => [] }
const s = withZoneParts(shape, boxes)
const q = s.solids(103.9, 3, -36.1, 104.1, 4, -35.9)
ok(q.length === 3 && q[0] === baseBox[0] && q.some(b => near(b.y1, 3 + FURNITURE.goldwood_slab_wide.h + FURNITURE.goldwood_bench.h)), 'the walker query at the bench returns base + the slab + the bench')
ok(s.solids(50, 0, 50, 51, 9, 51) === baseBox, 'away from the zone the base answer is returned as is')
ok(withZoneParts(shape, []) === shape, 'no parts = the same shape')
ok(s.ground === shape.ground, 'ground untouched')

// the Glade's live layer carries them to the game (glade-layer.ts parseGladeLayer)
const gl = parseGladeLayer(layer)
ok(gl.zones?.length === 1 && gl.zones[0].build?.length === 4, 'the Glade layer parse keeps the published zone builds')
ok(!gladeLayerEmpty(gl) && parseGladeLayer({ v: 1, tiles: {}, water: {}, falls: {} }).zones === undefined, 'a layer with only a build is not empty; none = no zones key')

// M84: the COURSER stops at a published zone part too (continent/page.tsx Driver: carPush over aabbToOBox(zonePartBoxes)), the walker's boxes
{
  const cz = publishedZones({ zones: [{ id: 'zc', x0: 0, z0: 0, x1: 8, z1: 6, h: 0, tag: null, prev: {}, build: [{ id: 'w', item: wallItem, x: 4, z: 3, q: 0 }] }] })
  const cb = zonePartBoxes(zoneParts(cz, () => 0)).map(aabbToOBox), flat = () => 0
  const drive = (boxes: typeof cb) => {
    const c = createCourser(4, 15, 0, flat); let minZ = c.z
    for (let i = 0; i < 360; i++) { tickCourser(c, { throttle: 1, steer: 0, handbrake: false, dt: 1 / 60, surface: 1 }, flat); carPush(c, boxes); minZ = Math.min(minZ, c.z) }
    return minZ
  }
  ok(cb.length > 0 && drive([]) < 0, `control: with no boxes the courser drives straight through the wall line (minZ ${drive([]).toFixed(1)})`)
  ok(drive(cb) > 3, `the courser driven at the zone wall stops before its line z 3 (minZ ${drive(cb).toFixed(2)})`)
}


// M84 11-30: a published zone clears the scenery generator over its footprint + ZONE_CLEAR_M (and nothing anywhere else)
{
  const zs = publishedZones(layer)
  ok(zoneKeepOut([]) === undefined, 'no zone: no keep-out at all (the generators keep their bare hot path)')
  const rs = zoneClearRects(zs), ko = zoneKeepOut(rs)!
  const za = rs[0]
  ok(za.x0 <= 100 - ZONE_CLEAR_M && za.x1 >= 112 + ZONE_CLEAR_M && za.z0 <= -40 - ZONE_CLEAR_M && za.z1 >= -30 + ZONE_CLEAR_M, `the keep-out covers the zone rect + ${ZONE_CLEAR_M} m (${JSON.stringify(za)})`)
  ok(za.x1 - za.x0 < 12 + 2 * ZONE_CLEAR_M + 2 && za.z1 - za.z0 < 10 + 2 * ZONE_CLEAR_M + 2, 'and not much more (a part inside the rect does not grow it)')
  ok(ko(106, -35) && ko(100 - ZONE_CLEAR_M + 0.1, -35) && ko(106, -30 + ZONE_CLEAR_M - 0.1), 'inside, and inside the margin: kept out')
  ok(!ko(100 - ZONE_CLEAR_M - 0.5, -35) && !ko(106, -30 + ZONE_CLEAR_M + 0.5) && !ko(0, 0), 'past the margin / far away: free')
  // a part overhanging the zone's own rectangle grows the keep-out to cover it
  const over = zoneClearRects([{ ...zs[0], build: [{ id: 'o', item: 'goldwood_panel_wide', x: 13, z: 5, q: 0 }] } as never])[0]
  ok(over.x1 >= 114 + ZONE_CLEAR_M - 1e-6, `a part past the rect's east edge pushes the keep-out east (x1 ${over.x1})`)
}

console.log(fails ? `\n${fails} FAIL` : '\nall pass')
process.exit(fails ? 1 : 0)
