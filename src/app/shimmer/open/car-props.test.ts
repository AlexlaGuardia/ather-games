// M334: the courser vs roadside props, in numbers. Run: npx tsx src/app/shimmer/open/car-props.test.ts
import { PropGrid, PostFall, carHitProps, newPropRun, postGrid, signGrid, treeGridOf, carPropsOn, POST_DOWN_S, POST_KEEP, type Prop } from './car-props'
import { wallSlide, DRIVE_DIALS } from './drive-feel'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const DT = 1 / 120
type Car = { x: number; y: number; z: number; yaw: number; vx: number; vz: number; yawRate: number }
// a car at (x, z) heading yaw at `sp` m/s (yaw 0 faces -z)
const car = (x: number, z: number, yaw: number, sp: number): Car => ({ x, y: 0, z, yaw, vx: -Math.sin(yaw) * sp, vz: -Math.cos(yaw) * sp, yawRate: 0 })
/** drive straight for `secs`, the Driver's order: move, props, wallSlide; returns the per-step speeds */
const drive = (c: Car, grids: PropGrid[], fall: PostFall, secs: number, run = newPropRun()) => {
  const sp: number[] = []; let t = 0
  for (let i = 0; i < Math.round(secs / DT); i++) {
    c.x += c.vx * DT; c.z += c.vz * DT; t += DT
    const wx = c.x, wz = c.z
    carHitProps(c, grids, fall, run, t, DT)
    wallSlide(c, wx, wz, DT, DRIVE_DIALS)   // the push's displacement: a slide when glancing, a stop head on
    sp.push(Math.hypot(c.vx, c.vz))
  }
  return { sp, run }
}
const one = (p: Partial<Prop>): PropGrid => { const g = new PropGrid(); g.add({ x: 0, z: 0, y: 0, r: 0.35, h: 8, kind: 'tree', id: 1, ...p }); return g }

// ── the flag ──
ok(carPropsOn('?carprops=1') && !carPropsOn('') && !carPropsOn('?carprops=0'), 'carprops flag reads ?carprops=1 only')

// ── the grid: a query reads its own cells, not the world ──
{
  const g = new PropGrid()
  for (let i = 0; i < 100; i++) for (let j = 0; j < 100; j++) g.add({ x: i * 14, z: j * 14, y: 0, r: 0.3, h: 8, kind: 'tree', id: i * 100 + j })
  const n = g.near(700, 700, 3).length
  ok(g.size === 10000 && n > 0 && n <= 4, `grid near() reads a few cells: ${n} of ${g.size}`)
}

// ── a tree head on: a stop, never through the trunk ──
{
  const c = car(0, 20, 0, 20), { sp, run } = drive(c, [one({})], new PostFall(), 2)
  ok(sp[sp.length - 1] <= 0.2 * 20 + 1e-9 && c.vz >= 0, `tree head on at 20 m/s: stopped, a little bounce back (${sp[sp.length - 1].toFixed(2)} m/s, vz ${c.vz.toFixed(2)})`)
  ok(c.z > 0.35, `tree head on: the car stays on its side of the trunk (z ${c.z.toFixed(2)})`)
  ok(run.solidHits > 0, 'tree head on: counted as a solid hit')
}
// ── a tree glancing (the disc clips the trunk's side): a slide that keeps most of the speed, and goes past ──
{
  const c = car(1.1, 20, 0, 20), { sp, run } = drive(c, [one({})], new PostFall(), 2)
  const minSp = Math.min(...sp)
  ok(run.solidHits > 0, 'tree glancing: a hit')
  ok(minSp > 10, `tree glancing: a slide, not a stop (lowest ${minSp.toFixed(1)} m/s from 20)`)
  ok(c.z < -5, `tree glancing: carried past the trunk (z ${c.z.toFixed(1)})`)
}
// ── a tree on the summit while the car is in the bore below: nothing ──
{
  const c = car(0, 20, 0, 20); c.y = -20
  const { run } = drive(c, [one({})], new PostFall(), 2)
  ok(run.solidHits === 0 && c.z < -10, 'a tree above the car (tunnel) is not hit')
}
// ── a waystone + a fingerpost are solid ──
{
  const sg = signGrid({ waystones: [{ x: 0, y: 0, z: 0 }], fingerposts: [{ x: 40, y: 0, z: 0 }] })
  const a = car(0, 20, 0, 15); drive(a, [sg], new PostFall(), 2)
  const b = car(40, 20, 0, 15); drive(b, [sg], new PostFall(), 2)
  ok(a.z > 0 && a.vz >= 0 && Math.hypot(a.vx, a.vz) <= 3 + 1e-9, `waystone head on: stopped short (z ${a.z.toFixed(2)})`)
  ok(b.z > 0 && b.vz >= 0 && Math.hypot(b.vx, b.vz) <= 3 + 1e-9, `fingerpost head on: stopped short (z ${b.z.toFixed(2)})`)
}
// ── a post breaks away: >= 80 % kept, it falls, it stands again later; no one-frame jump the thump would hear ──
{
  const fall = new PostFall(), pg = postGrid([[0, 0], [0, -25]], () => 0)
  const c = car(0, 20, 0, 30), { sp, run } = drive(c, [pg], fall, 2)
  const kept = sp[sp.length - 1] / 30
  ok(run.knocked === 2, `two posts in line both knocked (${run.knocked})`)
  ok(kept >= 0.8 && kept <= POST_KEEP, `posts: the car keeps ${(kept * 100).toFixed(1)} % (>= 80 %)`)
  ok(run.solidHits === 0, 'posts are not solid hits (no thump)')
  let jump = 0; for (let i = 1; i < sp.length; i++) jump = Math.max(jump, sp[i - 1] - sp[i])
  // the thump (shared/audio-engine.ts) needs > 80 m/s² in a frame; at 30 fps that is 2.7 m/s in a frame
  ok(jump / DT < 80, `post loss bleeds in: worst ${(jump / DT).toFixed(1)} m/s² per step (< 80)`)
  ok(fall.isDown(0, 2) && fall.pose(0, 2)!.tilt === 1, 'the post lies flat after the hit')
  ok(fall.pose(0, 1.5)!.dz < -0.9, 'it falls the way the car was going')
  ok(!fall.isDown(0, POST_DOWN_S + 1) && fall.pose(0, POST_DOWN_S + 1) === null, 'it stands again after POST_DOWN_S')
  const v0 = fall.ver; fall.active(POST_DOWN_S + 5); ok(fall.count === 0 && fall.ver > v0, 'stood-up posts are forgotten (ver bumps)')
}
// ── a post already down is not hit twice ──
{
  const fall = new PostFall(), pg = postGrid([[0, 0]], () => 0)
  fall.knock(0, 0, -1, 0)
  const c = car(0, 20, 0, 30), { run } = drive(c, [pg], fall, 1)
  ok(run.knocked === 0 && Math.abs(Math.hypot(c.vx, c.vz) - 30) < 1e-9, 'a lying post costs nothing')
}
// ── trees from a streamed block: one grid per block array, cached ──
{
  const blk = [{ x: 5, y: 1, z: 5, s: 1.2 }, { x: 50, y: 1, z: 50, s: 1 }]
  const g = treeGridOf(blk)
  ok(g === treeGridOf(blk) && g.size === 2, 'tree grid built once per block')
  ok(Math.abs(g.near(5, 5, 1)[0].r - 0.36) < 1e-9, 'a tree trunk radius scales with its size')
}

console.log(`car-props: ${pass} ok, ${fails.length} failed`)
for (const f of fails) console.log('  ✗ ' + f)
process.exit(fails.length ? 1 : 0)
