// BETA M126 (play, 2026-11-24): THE GROUND A FOLLOWING SPIRIT MAY USE in the garden. Her roam (workshop.tsx planterNav) is the
// open garden at her planter's own level, which is right for roaming and was wrong for following: a raised house, its door
// steps, its stairs, and the path / valley / Green past the island were all refused, so she stopped at the door or the edge.
//   open ground = any floor of yours at HER level, clear of walls / chests / pieces by her body; and the valley, its paths and
//                 the Green (the cluster's ground) clear of its trees.
//   trail       = anywhere the keeper walked (shared/keeper-trail.ts), feet height and all: doors, steps, stairs, jumps.
// The page says what the garden is (setGardenGround). No three, no react. Tested in garden-follow.test.ts.
import { footBlocked, plotFootprints, type Foot, type PieceFoot } from './obstacles'
import { pieceFloor, type Works } from './rooms'
import { GROUND_Y, plotHeightAt, squareAt, sqId } from './plot'
import type { Frame } from './cluster'
import { clusterGround, mateAt } from './cluster'
import type { Box } from '../terrain-world'
import { doorSteps } from './plot-found'
import { WALL_T } from './plot-walls'
import { keeperTrail, makeGuide, TRAIL, type Trail } from '../shared/keeper-trail'
import type { Vec } from '../shared/follow-formation'

export type GardenGround = { owned: ReadonlySet<string>; works: Works; walls: readonly Box[]; frame?: Frame }
type Ground = GardenGround & { feet: PieceFoot[]; solid: Box[]; steps: Box[] }
let cur: Ground | null = null, seen: Works | null = null
export function setGardenGround(g: GardenGround | null) {
  if (!g) { cur = null; return }
  // pieces are in the footprints (what she keeps her whole body clear of), so the solid list is walls, chests and house boxes
  const feet = plotFootprints(g.works.pieces), k = new Set(feet.map(f => `${f.rect.x0.toFixed(2)},${f.rect.z0.toFixed(2)},${f.rect.x1.toFixed(2)},${f.rect.z1.toFixed(2)}`))
  if (seen && (seen.walls !== g.works.walls || seen.rooms !== g.works.rooms)) keeperTrail.clear()   // a wall may stand across it now
  // M126 s5c: the door steps are ground to stand on (their tops), not walls: a spirit left on one with no trail was stranded there
  const steps = doorSteps(g.works, GROUND_Y), ks = new Set(steps.map(b => `${b.x0.toFixed(2)},${b.z0.toFixed(2)},${b.x1.toFixed(2)},${b.z1.toFixed(2)},${b.y1.toFixed(2)}`))
  seen = g.works; cur = { ...g, feet, steps, solid: g.walls.filter(b => !k.has(`${b.x0.toFixed(2)},${b.z0.toFixed(2)},${b.x1.toFixed(2)},${b.z1.toFixed(2)}`) && !ks.has(`${b.x0.toFixed(2)},${b.z0.toFixed(2)},${b.x1.toFixed(2)},${b.z1.toFixed(2)},${b.y1.toFixed(2)}`)) }
}
export const gardenGround = () => cur

const distTo = (b: Foot, x: number, z: number) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1))
const SAME = 0.12     // m: the same floor
const SLOPE = 0.8     // m: the valley's slope between her and the point asked for
// m: M126 s5c: by the door steps, one step up or down is the same way: a step is at most 0.45 (plot-found doorSteps), and feet
// from the keeper's trail can stand between two step tops (prod: 2.65 / 2.91 on steps of 2.4 / 2.8); two steps (0.8+) stay no
const STEP_UP = 0.7
const STEP_LIP = WALL_T / 2 + 0.01   // m: plot-found doorSteps start WALL_T/2 out from the wall's line
const STEP_NEAR = 0.45   // m: past her body, this close to a door step she is 'at the steps' (one step deep: plot-found STEP_DEPTH)
/** the open ground's height at (x, z) for a body of radius r whose feet are at y; null = not open ground there */
export function openAt(x: number, z: number, r: number, y: number): number | null {
  const g = cur; if (!g) return null
  const s = squareAt(x, z)
  if (s) {
    if (!g.owned.has(sqId(s.i, s.j)) || Math.abs(plotHeightAt(x, z) - GROUND_Y) > 0.05) return null
    // M126 s5c: on a door step the ground is the step's top; at the steps one step's rise is no wall (up / down the flight, and
    // the rim of the raised floor at its head); off them, the same floor only, as before
    let h = pieceFloor(g.works, { item: '', x, z }), near = false
    // (a step's top reaches on over the half wall it starts behind: the strip in the doorway between the top step and the wall's
    // line was ground height under the raised floor's rim, a wall to any body; and at the steps a body keeps one step deep clear
    // of a riser, not her whole radius: prod's bigger bodies stood on the bottom step under the rim and never came up)
    for (const b of g.steps) { const d = distTo(b, x, z); if (d < r + STEP_NEAR) near = true; if (d <= STEP_LIP) h = Math.max(h, b.y1) }
    const rise = near ? STEP_UP : SAME, clear = near ? Math.min(r, STEP_NEAR) : r
    if (Math.abs(h - y) > rise) return null
    for (const b of g.solid) if (b.y0 < h + 1 && b.y1 > h + Math.max(0.3, rise) && distTo(b, x, z) < clear) return null
    return footBlocked(g.feet, x, z, r) ? null : h
  }
  const f = g.frame; if (!f?.linked || !f.meadow || mateAt(f, x, z)) return null
  if (plotHeightAt(x, z) > -Infinity) return null   // the island's own rim: the trail's
  const h = clusterGround(f, x, z); if (!Number.isFinite(h) || Math.abs(h - y) > SLOPE) return null
  for (const t of f.meadow.trees) if (Math.hypot(t.x - x, t.z - z) < r + 0.5) return null
  return h
}

/** One following spirit's ground and way. `y` = her feet. */
export type FollowNav = {
  blocked: (x: number, z: number) => boolean
  /** the same question for her SLOT, from the keeper's floor */
  slotBlocked: (x: number, z: number) => boolean
  toward: (pos: Vec, goal: Vec, dt: number) => Vec | null
  /** she stands here now: her feet height (null = nothing known there: she keeps the last) */
  stand: (x: number, z: number) => number
  y: () => number
  /** she is on her own ground again (not following): her feet are at h */
  put: (h: number) => void
  /** the ground's height there for feet near `near` (none = the keeper's floor); null = not hers to walk */
  height: (x: number, z: number, near?: number) => number | null
  /** she could not get anywhere for TRAIL.lost s: a spot by the keeper, out of their sight and hers there too; else null */
  lost: (pos: Vec, k: Vec & { yaw: number }, slot: Vec, dt: number) => Vec | null
}
/** m: M259 s3: a body past this radius keeps clear of walls on the keeper's trail too */
export const BIG_R = 0.6
export function gardenFollow(r: number, y0: number, trail: Trail = keeperTrail): FollowNav {
  let y = y0, stuck = 0, from: Vec | null = null
  // M259 s3: for a BIG body (past BIG_R: the awakened forms) the keeper's trail too keeps her whole body clear of walls (the keeper
  // is slim; an awakened form brushing a corner the keeper brushed would stand half inside it), so a body too big for a door does
  // not pass it. A small one goes wherever the keeper went, as before (M126: doors, stairs).
  const trailAt = (x: number, z: number, near: number) => { const h = trail.at(x, z, near); if (h === null || !cur || r <= BIG_R) return h
    for (const b of cur.solid) if (b.y0 < h + 1 && b.y1 > h + 0.3 && distTo(b, x, z) < r) return null
    return h }
  const heightAt = (x: number, z: number, near: number) => openAt(x, z, r, near) ?? trailAt(x, z, near)
  // M126 s5c: stood at the door steps, the levels the flight joins are hers too (each step's top and the floor at its foot), so her
  // way off them is not judged from one step's height alone (prod: left on a step with no trail she never moved until set down)
  let levels: number[] = [y]
  const atSteps = (x: number, z: number) => { levels = [y]; if (!cur) return
    for (const b of cur.steps) if (distTo(b, x, z) < r + STEP_NEAR) levels.push(b.y1, pieceFloor(cur.works, { item: '', x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 })) }
  const blocked = (x: number, z: number) => levels.every(l => heightAt(x, z, l) === null)
  // M126 s5d: the grid search keeps each cell's own height (heightAt from the cell before), so from a raised floor it plans down
  // the door steps (prod: stranded in the room's far corner with no trail, the one-floor search found no way, set down 44 m)
  const guide = makeGuide(trail, blocked, (x, z, h) => heightAt(x, z, h), () => y)
  return {
    blocked,
    slotBlocked: (x, z) => heightAt(x, z, trail.level() ?? y) === null,
    toward: guide.toward,
    stand: (x, z) => { let h = heightAt(x, z, y); for (const l of levels) if (h === null) h = heightAt(x, z, l); y = h ?? y; atSteps(x, z); return y },
    y: () => y, put: h => { y = h; levels = [h] }, height: (x, z, near) => heightAt(x, z, near ?? trail.level() ?? y),
    lost(pos, k, slot, dt) {
      const d = Math.hypot(pos.x - k.x, pos.z - k.z)
      // M126 s5: stood on her own slot she is not lost, however far out it is (an M259 roam spot is 5-10 m out, past TRAIL.far): the
      // clock only runs while she is trying to get there, else her next spot was a set-down, not a walk (16.5 m in one frame on prod)
      if (Math.hypot(pos.x - slot.x, pos.z - slot.z) < TRAIL.home) { from = { ...pos }; stuck = 0; return null }
      if (d < TRAIL.far || !from || Math.hypot(pos.x - from.x, pos.z - from.z) > 0.6) { from = { ...pos }; stuck = 0; if (d < 40) return null }
      stuck += dt; if (stuck < TRAIL.lost && d < 40) return null
      const unseen = (p: Vec) => (p.x - k.x) * -Math.sin(k.yaw) + (p.z - k.z) * -Math.cos(k.yaw) < 0   // behind the keeper's facing
      const lv = trail.level() ?? y
      if (!(unseen(pos) || d > 40) || !unseen(slot)) return null
      const h = heightAt(slot.x, slot.z, lv); if (h === null) return null
      stuck = 0; from = null; y = h; levels = [h]; return { x: slot.x, z: slot.z }
    },
  }
}
