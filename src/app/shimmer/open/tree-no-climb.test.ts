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

// 4. M505 (Alex 12-08): the catch was gone, but a sprint, jump + DOUBLE jump still cleared the Pearlwood's 1.6 m trunk box and
//    LANDED on it (inside the crown). Sweep approach angle x first-jump frame x second-jump delay against the real Pearlwood
//    scenery box: the keeper never stands on the trunk and never gets above the ground near it. Control: the same box untagged
//    (a rock / post of that size) IS landed on by the same inputs, so the sweep can still see a landing.
{
  const pw = sceneryBoxes([{ k: 'decor:pearlwood', x: 0, z: 0, y: 0, s: 1, q: 0 } as never])
  ok(pw.length === 1 && !!pw[0].noClimb && Math.abs(pw[0].y1 - 1.6) < 1e-9, `the Pearlwood's trunk box is 1.6 m and tagged (${JSON.stringify(pw)})`)
  const jumpOnto = (boxes: Box[]) => {
    const w = terrainWorld(flat(boxes))
    let landings = 0, worst = 0
    for (let ang = 0; ang < 360; ang += 30) for (let j1 = 0; j1 <= 60; j1 += 4) for (const j2 of [8, 12, 16, 20, 24, 28]) {
      const a = ang * Math.PI / 180, fx = Math.cos(a), fz = Math.sin(a), s = createLoco(-fx * 8, 0, -fz * 8)
      let top = 0
      for (let i = 0; i < 5 * 60; i++) {
        const f = i - 30 - j1
        tickLocomotion(s, input({ mvX: fx, mvZ: fz, fwdX: fx, fwdZ: fz, rightX: -fz, rightZ: fx, jumpKey: (f >= 0 && f < 3) || (f >= j2 && f < j2 + 3) }), w)
        if (!s.airborne && Math.abs(s.px) < 0.6 && Math.abs(s.pz) < 0.6) top = Math.max(top, s.py)
      }
      if (top > 0.5) landings++
      worst = Math.max(worst, top)
    }
    return { landings, worst }
  }
  const tree = jumpOnto(pw), post = jumpOnto(pw.map(b => ({ ...b, noClimb: undefined })))
  ok(post.landings > 0, `control: the same box untagged IS landed on by a sprint + double jump (${post.landings} runs, top ${post.worst.toFixed(2)})`)
  ok(tree.landings === 0, `a sprint + double jump never lands on the Pearlwood trunk (${tree.landings} runs did, top ${tree.worst.toFixed(2)})`)
  // the column blocks at any height, but only the body: the gun's point query still ends at the box's own top
  const wPw = terrainWorld(flat(pw))
  ok(!wPw.bodyFree(0, 0, 3), 'the trunk blocks the body above its box top too (its column runs up through the crown)')
  ok(wPw.floorAt(0, 0, 1.6, 0.1) === null, 'the trunk top is not a floor')
  ok(wPw.pointSolid!(0, 1.0, 0) && !wPw.pointSolid!(0, 2.0, 0), 'pointSolid keeps the box itself (1.0 solid, 2.0 clear)')
}

console.log(`tree-no-climb: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL ' + f)
if (fails.length) process.exit(1)
