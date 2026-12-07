// M446 (Alex 12-07): NO wall-catch climb on a tree trunk. Run: npx tsx src/app/shimmer/open/tree-no-climb.test.ts
//
// A keeper sprinting into a Pearlwood's 1.6 m trunk box hit it at >= WALL_CATCH_SPEED, caught it (forward = climb),
// mantled onto its top and stood inside the crown. A trunk box now carries `noClimb` (terrain-world Box): it blocks
// like any box, but the climb verbs (wall catch, wall contact / climb, hang + mantle, vault) never take it. A wall or
// a rock of the same size still catches. Pure: the real tick on synthetic land, no DOM.

import { createLoco, tickLocomotion, type LocoInput } from './shared/locomotion'
import { terrainWorld, type Box, type Shape } from './terrain-world'
import { sceneryBoxes, SCENERY } from './ather/scenery'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

const DT = 1 / 60
const input = (o: Partial<LocoInput> = {}): LocoInput => ({
  mvX: 0, mvZ: 0, fwdX: 1, fwdZ: 0, rightX: 0, rightZ: 1, jumpKey: false, crouchKey: false, dt: DT, ...o,
})
const flat = (solids: Box[]): Shape => ({ ground: () => 0, solids: () => solids, water: () => [] })
/** a Pearlwood-sized trunk box (0.72 m across, 1.6 m tall) 6 m ahead of the keeper */
const trunk = (tag: boolean): Box => ({ x0: 6, x1: 6.72, z0: -0.36, z1: 0.36, y0: -0.5, y1: 1.6, ...(tag ? { noClimb: true as const } : {}) })

/** Sprint +x into the box with W held (and, in a second pass, Space held too): what the walker did. */
function sprintInto(b: Box, space: boolean) {
  const w = terrainWorld(flat([b]))
  const s = createLoco(0, 0, 0)
  for (let i = 0; i < 20; i++) tickLocomotion(s, input(), w)
  let caught = false, climbed = false, mantled = false, hung = false, onWall = false, topY = 0
  for (let i = 0; i < 6 * 60; i++) {
    tickLocomotion(s, input({ mvX: 1, jumpKey: space && i > 60 }), w)
    if (s.wallCatchT > 0) caught = true
    if (s.climbing) climbed = true
    if (s.mantleT > 0) mantled = true
    if (s.hanging) hung = true
    if (s.onWall) onWall = true
    topY = Math.max(topY, s.py)
  }
  return { caught, climbed, mantled, hung, onWall, topY, x: s.px }
}

// 1. the world queries themselves
const wTree = terrainWorld(flat([trunk(true)])), wWall = terrainWorld(flat([trunk(false)]))
ok(wWall.tallFace(5.5, 0, 0, 1, 0), 'a wall box beside the body is a tall face')
ok(!wTree.tallFace(5.5, 0, 0, 1, 0), 'a tree trunk box is NOT a tall face (no catch, no climb)')
ok(wWall.lipAt(5.5, 0, 0.3, 1, 0) !== null, 'a wall box has a lip to hang from')
ok(wTree.lipAt(5.5, 0, 0.3, 1, 0) === null, 'a tree trunk box has NO lip (no hang, no mantle)')
ok(!wTree.bodyFree(6.3, 0, 0), 'the trunk still blocks the body')

// 2. the real walk: sprint into it, W held (the m272 run-up), then W + Space
for (const space of [false, true]) {
  const tag = space ? 'W+Space' : 'W'
  const wall = sprintInto(trunk(false), space), tree = sprintInto(trunk(true), space)
  ok(space ? wall.caught || wall.climbed || wall.hung : wall.caught, `${tag}: a sprint into a wall box still catches (or, Space held, climbs/hangs)`)
  ok(wall.topY > 1.5, `${tag}: and climbs it (top ${wall.topY.toFixed(2)})`)
  ok(!tree.caught, `${tag}: a sprint into a tree trunk never catches`)
  ok(!tree.climbed && !tree.mantled && !tree.hung && !tree.onWall, `${tag}: and never climbs, hangs or mantles it`)
  ok(tree.topY < 1.6, `${tag}: and never stands on its top (feet max ${tree.topY.toFixed(2)})`)
  ok(tree.x < 6, `${tag}: the trunk still blocks (x ${tree.x.toFixed(2)})`)
}

// 3. the tag rides every scenery tree (Trees group + tree nodes), and nothing else that blocks
const placed = SCENERY.filter(k => k.solid && !k.floats).map(k => ({ k, boxes: sceneryBoxes([{ k: k.k, x: 0, z: 0, y: 0, s: 1, q: 0 } as never]) }))
for (const { k, boxes } of placed) {
  if (!boxes.length) continue
  const isTree = k.group === 'Trees' || (k.group === 'Nodes' && 'node' in k.model)
  ok(boxes.every(b => !!b.noClimb === isTree), `${k.k}: noClimb ${isTree ? 'on' : 'off'} (a ${isTree ? 'tree' : 'non-tree'} piece)`)
}
ok(placed.some(p => p.k.k.startsWith('decor:') && p.boxes.some(b => b.noClimb)), 'a decor tree (the Pearlwood family) is tagged')
ok(placed.some(p => p.k.group === 'Rocks and logs' && p.boxes.length && p.boxes.every(b => !b.noClimb)), 'a rock is not tagged')

console.log(`tree-no-climb: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL ' + f)
if (fails.length) process.exit(1)
