// THE COURSER vs ROADSIDE PROPS (M334, audit R5, play lane 11-30, toward a Need for Speed feel). Behind ?carprops=1 until
// Alex's feel call. Trees, waystones and fingerposts are SOLID: the car is pushed out of the trunk and loses its speed INTO
// it (the same rule as foot-extras.ts › carPush), and drive-feel.ts › wallSlide then turns a glancing hit into a slide and a
// head-on one into a stop (M318). The glowing roadside posts BREAK AWAY: the car knocks one over and keeps >= 80 % of its
// speed (POST_KEEP, bled over ~0.2 s so the M321 impact thump, which listens for a one-frame velocity jump, stays for the
// solid hits); a post stands again after POST_DOWN_S, and on reload.
// Cheap: props sit in a spatial hash (PropGrid, CELL m cells); a step reads the few cells round the car's two discs, never
// every tree. The trees' grids are built per streamed 256 m block, once, the first time the car is in that block.
// ★ PURE (no three, no react): car-props.test.ts drives the same functions the page does.
import { CAR_DISC_R, CAR_DISC_OFF, type CarBody } from './foot-extras'

export type PropKind = 'tree' | 'stone' | 'finger' | 'post'
/** a prop as the car sees it: a disc on the ground at (x, z), radius r, standing from y to y + h */
export interface Prop { x: number; z: number; y: number; r: number; h: number; kind: PropKind; id: number }

/** ?carprops=1 turns it on (dev / Alex's feel call); off: the Driver never builds a grid or touches the car */
export const carPropsOn = (search: string) => new URLSearchParams(search).get('carprops') === '1'

// the bodies (continent/page.tsx draws them): a trunk is a cylinder 0.3 m at the base scaled by the tree's s; a waystone a
// 0.32 x 0.55 slab; a fingerpost a 0.16 m square post; a roadside post 0.14 m, 1 m tall
export const TREE_R = 0.3, STONE_R = 0.3, FINGER_R = 0.12, POST_R = 0.1
/** a knocked post: the speed the car keeps (total), how fast that loss bleeds in (/s), how long the post lies down */
export const POST_KEEP = 0.9, POST_BLEED = 0.6, POST_DOWN_S = 30, POST_FALL_S = 0.35
/** most a burst of posts can take before the car is past them (the >= 80 % promise) */
export const POST_DRAG_MAX = 0.18

const CELL = 8
export class PropGrid {
  private cells = new Map<number, Prop[]>()
  size = 0
  private static key(i: number, j: number) { return (i + 32768) * 65536 + (j + 32768) }
  add(p: Prop) {
    const k = PropGrid.key(Math.floor(p.x / CELL), Math.floor(p.z / CELL))
    let c = this.cells.get(k); if (!c) this.cells.set(k, c = [])
    c.push(p); this.size++
  }
  /** every prop whose cell is within reach of (x, z) ± r (a superset: callers test the distance) */
  near(x: number, z: number, r: number, out: Prop[] = []): Prop[] {
    const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL), j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL)
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const c = this.cells.get(PropGrid.key(i, j)); if (c) for (const p of c) out.push(p) }
    return out
  }
}
/** the biggest prop radius any grid holds (a big tree): how far past the car's discs a query must reach */
const REACH = CAR_DISC_R + CAR_DISC_OFF + 0.6

/** the roadside posts lying down: knocked at `t` (seconds, the caller's clock) toward (dx, dz) */
export class PostFall {
  private down = new Map<number, { t: number; dx: number; dz: number }>()
  ver = 0
  knock(id: number, dx: number, dz: number, t: number) { const l = Math.hypot(dx, dz) || 1; this.down.set(id, { t, dx: dx / l, dz: dz / l }); this.ver++ }
  isDown(id: number, t: number) { const d = this.down.get(id); return !!d && t - d.t < POST_DOWN_S }
  /** 0 standing .. 1 flat on the ground, and the way it fell; null = standing (never knocked, or stood up again) */
  pose(id: number, t: number): { tilt: number; dx: number; dz: number } | null {
    const d = this.down.get(id); if (!d) return null
    const age = t - d.t
    if (age >= POST_DOWN_S) return null
    const u = Math.min(1, Math.max(0, age / POST_FALL_S))
    return { tilt: 1 - (1 - u) * (1 - u), dx: d.dx, dz: d.dz }
  }
  /** the ids lying down (or falling) at t; stood-up ones are forgotten (ver bumps so the drawing puts them back) */
  active(t: number): number[] {
    const out: number[] = []
    for (const [id, d] of this.down) { if (t - d.t >= POST_DOWN_S) { this.down.delete(id); this.ver++ } else out.push(id) }
    return out
  }
  get count() { return this.down.size }
}

/** what one step of the car against the props did */
export interface PropHit { solid: boolean; knocked: number }
/** the car's running state against the props (a knocked post's drag still to bleed in, counters for the check probe) */
export interface PropRun { drag: number; solidHits: number; knocked: number }
export const newPropRun = (): PropRun => ({ drag: 0, solidHits: 0, knocked: 0 })

const tmp: Prop[] = []
/** One physics step of the car against the props in `grids`. Solid props push the car out and take away its speed into
 *  them (a little bounce, as carPush); a standing post in reach is knocked over and books a speed loss that bleeds in over
 *  the next steps (POST_BLEED /s, POST_DRAG_MAX at most outstanding). Call it after the car's own tick and BEFORE wallSlide,
 *  so the slide reads the push. */
export function carHitProps(c: CarBody, grids: readonly PropGrid[], fall: PostFall, run: PropRun, t: number, dt: number): PropHit {
  let solid = false, knocked = 0
  const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw)
  for (const g of grids) {
    tmp.length = 0
    g.near(c.x, c.z, REACH, tmp)
    for (const p of tmp) {
      if (c.y + 0.3 <= p.y || c.y + 0.2 >= p.y + p.h) continue   // under a hill (the bore) or flying over it
      for (const s of [CAR_DISC_OFF, -CAR_DISC_OFF]) {
        const px = c.x + fx * s, pz = c.z + fz * s, dx = px - p.x, dz = pz - p.z, d = Math.hypot(dx, dz)
        const pen = CAR_DISC_R + p.r - d
        if (pen <= 0) continue
        if (p.kind === 'post') {
          if (fall.isDown(p.id, t)) break
          fall.knock(p.id, c.vx || fx, c.vz || fz, t)
          knocked++; run.knocked++
          run.drag = Math.min(POST_DRAG_MAX, run.drag + (1 - POST_KEEP))
          break
        }
        solid = true
        const nx = d > 1e-6 ? dx / d : -fx * Math.sign(s), nz = d > 1e-6 ? dz / d : -fz * Math.sign(s)
        c.x += nx * pen; c.z += nz * pen
        const vn = c.vx * nx + c.vz * nz
        if (vn < 0) { c.vx -= nx * vn * 1.2; c.vz -= nz * vn * 1.2 }
      }
    }
  }
  if (solid) run.solidHits++
  // a knocked post's loss, bled in (never in one frame: that would read as a wall to the thump)
  if (run.drag > 0) {
    const take = Math.min(run.drag, POST_BLEED * dt)
    run.drag -= take
    c.vx *= 1 - take; c.vz *= 1 - take
  }
  return { solid, knocked }
}

/** the tree grid of one streamed tree block (built once per block array; the block arrays are the scene's own cache) */
const treeGrids = new WeakMap<object, PropGrid>()
let treeIds = 1
export function treeGridOf(block: readonly { x: number; y: number; z: number; s: number }[]): PropGrid {
  let g = treeGrids.get(block)
  if (!g) {
    g = new PropGrid()
    for (const tr of block) g.add({ x: tr.x, z: tr.z, y: tr.y - 0.5, r: TREE_R * tr.s, h: 9 * tr.s, kind: 'tree', id: treeIds++ })
    treeGrids.set(block, g)
  }
  return g
}

/** waystones + fingerposts (region.ts › roadside) as one grid */
export function signGrid(signs: { waystones: readonly { x: number; y: number; z: number }[]; fingerposts: readonly { x: number; y: number; z: number }[] }): PropGrid {
  const g = new PropGrid(); let id = 1
  for (const w of signs.waystones) g.add({ x: w.x, z: w.z, y: w.y - 0.3, r: STONE_R, h: 1.6, kind: 'stone', id: id++ })
  for (const f of signs.fingerposts) g.add({ x: f.x, z: f.z, y: f.y - 0.3, r: FINGER_R, h: 3, kind: 'finger', id: id++ })
  return g
}

/** the roadside posts ([x, z] pairs, the scene's own list; id = the post's index in it) as one grid */
export function postGrid(posts: readonly (readonly [number, number])[], ground: (x: number, z: number) => number): PropGrid {
  const g = new PropGrid()
  posts.forEach(([x, z], k) => g.add({ x, z, y: ground(x, z) - 0.3, r: POST_R, h: 1.4, kind: 'post', id: k }))
  return g
}
