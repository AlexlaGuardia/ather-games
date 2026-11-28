// BETA M260 s2: placed scenery on the Dash floor, in the race and in Play (pure). Run: npx tsx src/app/shimmer/open/ather/dash-scenery.test.ts
import { cleanDashProps, pieceGround, dashScenery, dodgeLane, offAt, blockedAt, DODGE, type Lane } from './dash-scenery'
import { cumul, pointAt, type Pt } from './dash-course'
import { laneOffset } from './dash-track'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

// a straight 60 m course along +z from (0,-30), 4 m wide
const line: Pt[] = Array.from({ length: 61 }, (_, i) => [0, -30 + i] as Pt), cum = cumul(line)
const L: Lane = { line, cum, s0: 0, len: 60, width: 4 }

// ── 1. clean: the Wilds palette, on the floor only ──
const raw = { props: [
  { id: 'p1', k: 'filler:rock-large', x: 0, z: 0, q: 0, s: 1 },          // ON the path, solid
  { id: 'p2', k: 'tree:grove', x: 6, z: -10, q: 0, s: 1 },               // beside, solid
  { id: 'p3', k: 'filler:flowers-white', x: -4, z: 5, q: 0, s: 1 },      // beside, not solid
  { id: 'p4', k: 'node:tensacia', x: 3, z: 3, q: 0, s: 1 },              // a Wilds node: dash takes the Wilds palette (it IS placeable there)
  { id: 'p5', k: 'filler:rock-large', x: 80, z: 0, q: 0, s: 1 },         // off the 90 m floor
  { id: 'p6', k: 'nope:thing', x: 1, z: 1, q: 0, s: 1 },                 // not a kind
] }
const ps = cleanDashProps(raw)
ok(ps.some(p => p.id === 'p1') && ps.some(p => p.id === 'p2') && ps.some(p => p.id === 'p3'), 'clean keeps the placed rock, tree and flowers')
ok(!ps.some(p => p.id === 'p5') && !ps.some(p => p.id === 'p6'), 'clean drops a piece off the floor and an unknown kind')
ok(cleanDashProps(null).length === 0 && cleanDashProps({ v: 1 }).length === 0, 'no props = none')

// ── 2. where they stand: on the track inside its width, on the floor off it ──
const TRACK = 0, SAND = -2.6
const g = pieceGround(L, () => TRACK + 1, () => SAND)
ok(g(0, 0) === 1 && g(1.9, 10) === 1, 'a piece on the course stands on the track')
ok(g(6, -10) === SAND && g(0, 40) === SAND, 'a piece beside it (or past the finish) stands on the floor')
const { items, boxes } = dashScenery(ps.filter(p => p.id !== 'p4'), g)
const rock = items.find(i => i.id === 'p1'), tree = items.find(i => i.id === 'p2')
ok(!!rock && rock.y === 1 && !!tree && tree.y === SAND, `placed: rock on the track (y ${rock?.y}), tree on the sand (y ${tree?.y})`)
ok(boxes.length === 2, `the rock and the tree block, the flowers do not (${boxes.length} boxes)`)

// ── 3. the race goes ROUND the solid one ──
const n = 5, lanes = Array.from({ length: n }, (_, i) => laneOffset(i, n, L.width))
let through = 0, maxSwing = 0, maxStep = 0
for (const o of lanes) {
  const lane = dodgeLane(L, boxes, o)
  for (let d = 0; d <= L.len; d += 0.05) {
    const v = offAt(lane, d), p = pointAt(line, cum, d), x = p.x + Math.cos(p.heading) * v, z = p.z - Math.sin(p.heading) * v
    if (blockedAt(boxes, x, z, 0)) through++
    maxSwing = Math.max(maxSwing, Math.abs(v - o))
  }
  for (let k = 1; k < lane.length; k++) maxStep = Math.max(maxStep, Math.abs(lane[k] - lane[k - 1]))
  ok(Math.abs(offAt(lane, 5) - o) < 1e-6 && Math.abs(offAt(lane, 55) - o) < 1e-6, `lane ${o.toFixed(2)}: in her own lane far from the rock`)
}
ok(through === 0, `no racer passes through the rock (${through} samples inside)`)
ok(maxSwing > 0.5 && maxSwing <= L.width / 2 + DODGE.reach, `they swerve round it (biggest swerve ${maxSwing.toFixed(2)} m, inside the width + reach)`)
ok(maxStep <= DODGE.slope * DODGE.step * 2.6 + 1e-6, `the swerve eases in and out, no teleport (biggest step ${maxStep.toFixed(2)} m per ${DODGE.step} m)`)
// none: no change
ok(dodgeLane(L, [], 0.7).every(v => Math.abs(v - 0.7) < 1e-6), 'no solid pieces: every racer keeps her lane')
// a wall across the whole width + reach: she cannot go round; the lane is still finite (she keeps her line, the race never stalls)
const wall = [{ x0: -20, x1: 20, y0: 0, y1: 2, z0: -0.5, z1: 0.5 }]
ok(dodgeLane(L, wall, 0).every(Number.isFinite), 'a piece wider than the course + reach: the lane stays finite')

// ── 4. prod 11-28 (m247-course-editor-check run 1): a rock ON a CURVE made the nearest side flip between samples (-1.3 m then +1.1 m)
//    and the zig-zag cut through it. One side per obstacle now: the 11-28 oval + Large rock, every lane, never inside.
{
  const ov: Pt[] = Array.from({ length: 401 }, (_, i) => [25 * Math.cos(i / 400 * 2 * Math.PI), 18 * Math.sin(i / 400 * 2 * Math.PI)] as Pt), oc = cumul(ov)
  const OL: Lane = { line: ov, cum: oc, s0: 3, len: 120, width: 4 }
  const ob = dashScenery(cleanDashProps({ props: [{ id: 'p1', k: 'filler:rock-large', x: 15.5, z: 14, q: 0, s: 1 }] }), () => 0).boxes
  let inside = 0, flips = 0
  for (const o of [0, ...lanes]) { const lane = dodgeLane(OL, ob, o); for (let k = 1; k < lane.length; k++) if ((lane[k] - o) * (lane[k - 1] - o) < -1e-6) flips++   // float32 lanes: ignore rounding dust
    for (let d = 0; d <= OL.len; d += 0.05) { const v = offAt(lane, d), p = pointAt(ov, oc, OL.s0 + d); if (blockedAt(ob, p.x + Math.cos(p.heading) * v, p.z - Math.sin(p.heading) * v, 0)) inside++ } }
  ok(ob.length === 1 && inside === 0 && flips === 0, `a rock on a curve: one side per obstacle, never through it (${inside} samples inside, ${flips} side flips)`)
}

if (fails) { console.log(`FAIL ${fails}`); process.exit(1) }
console.log('PASS')
