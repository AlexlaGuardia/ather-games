// BETA M435 (play lane 12-05, Alex building Stonewall in the Move Workbench: "I'd need an option for a shape, or one large mote. It's
// basically instant cover"; 12-05 redirect: no new shape, the M428 LINE gets a HEIGHT and a SOLID toggle). A line wall saved SOLID
// stands, at the aim point, as one upright slab across the caster's aim (wall-line.ts lineAngleAcross), Length long, Width thick,
// Height tall, for the move's Duration. While it stands it is SOLID: the keeper's walker cannot enter it, Hollows steer round it, a
// keeper's round or a Hollow's spit stops on it, like a building (the same Structures query: obstacles.ts wildsStructures).
// It is the M428 lasting-wall record (a CombatField with `wall`, `line` = { ang, len, w } and `solid` = its height), so wall-sync.ts
// relays it to chord mates like Firewall and it blocks on their side too. Solid off = the M428 line exactly as before.
//
// Here: the slab's geometry (an exact turned box for the walker, a chain of axis boxes for the Structures query), and the ONE live
// registry of standing slabs the walker and the Structures query read (combat-layer.tsx feeds it every frame from c.fields).
// ★ PURE (no three, no react). solid-wall.test.ts.
import type { Box } from '../terrain-world'
import type { OBox } from '../foot-solids'
import { BODY_H, BODY_R, type LocoWorld } from './locomotion'

/** foot-solids.ts bodyHits, the same rule (the body's square footprint turned into the box's frame), kept here so this stays light */
export function bodyHits(b: OBox, x: number, z: number, feetY: number): boolean {
  if (feetY + 0.01 >= b.y1 || feetY + BODY_H - 0.01 <= b.y0) return false
  const dx = x - b.cx, dz = z - b.cz
  const ru = BODY_R * (Math.abs(b.ux) + Math.abs(b.uz)), rv = BODY_R * (Math.abs(b.vx) + Math.abs(b.vz))
  return Math.abs(dx * b.ux + dz * b.uz) < b.hu + ru && Math.abs(dx * b.vx + dz * b.vz) < b.hv + rv
}

/** a standing slab: centre on the ground (cx, base, cz), its long axis at `ang` (radians, atan2(z, x)), `w` long, `t` thick, `h` tall */
export interface Slab { id: number; cx: number; cz: number; base: number; ang: number; w: number; t: number; h: number }
/** a slab sinks this far into the ground, so a slope under one end leaves no gap to walk or shoot under */
export const SLAB_SINK = 0.4

/** the slab of a combat field (a CombatField with `solid` and a `line`), or null when it is not a solid wall */
export function slabOfField(f: { id: number; x: number; y: number; z: number; solid?: number; line?: { ang: number; len: number; w: number } }): Slab | null {
  if (!f.solid || !f.line) return null
  return { id: f.id, cx: f.x, cz: f.z, base: f.y, ang: f.line.ang, w: f.line.len, t: f.line.w, h: f.solid }
}

/** the slab as a turned box (foot-solids OBox: the walker's bodyHits). u = its long axis, v = across it. */
export function slabOBox(s: Slab): OBox {
  const ux = Math.cos(s.ang), uz = Math.sin(s.ang)
  return { cx: s.cx, cz: s.cz, ux, uz, vx: -uz, vz: ux, hu: s.w / 2, hv: s.t / 2, y0: s.base - SLAB_SINK, y1: s.base + s.h }
}

/** is (x, z) inside the slab's footprint, widened by `pad` m on every side? */
export function inSlab(s: Slab, x: number, z: number, pad = 0): boolean {
  const ux = Math.cos(s.ang), uz = Math.sin(s.ang), dx = x - s.cx, dz = z - s.cz
  return Math.abs(dx * ux + dz * uz) <= s.w / 2 + pad && Math.abs(-dx * uz + dz * ux) <= s.t / 2 + pad
}

/** the slab as axis boxes for a Structures query (obstacles.ts: Hollow steering, line of sight, rounds and spit): cubes of side
 *  `t` (at least 0.3 m) laid end to end along its axis. A turned slab becomes a stair of them that covers its whole footprint
 *  (each cube holds the slab's full thickness at its spot) and never reaches more than `t` past it. */
export function slabBoxes(s: Slab): Box[] {
  const ux = Math.cos(s.ang), uz = Math.sin(s.ang), side = Math.max(0.3, s.t)
  const n = Math.max(1, Math.ceil(s.w / side)), step = s.w / n
  // each cube is the axis box round one stretch of the slab (its `step` along, its `t` across), so no gap opens at any angle
  const hx = (Math.abs(ux) * step + Math.abs(uz) * s.t) / 2, hz = (Math.abs(uz) * step + Math.abs(ux) * s.t) / 2
  const out: Box[] = []
  for (let i = 0; i < n; i++) {
    const a = -s.w / 2 + step * (i + 0.5), x = s.cx + ux * a, z = s.cz + uz * a
    out.push({ x0: x - hx, y0: s.base - SLAB_SINK, z0: z - hz, x1: x + hx, y1: s.base + s.h, z1: z + hz })
  }
  return out
}

// ── the live registry (one per page: the open world's combat) ──────────────────────────────────────────────────────────
let slabs: Slab[] = [], boxes: Box[] = [], oboxes: OBox[] = [], sig = ''
/** slabs the keeper was standing in when they rose (a wall laid on top of her): she may walk OUT of these, never back in */
const inside = new Set<number>()

/** set the standing slabs (combat-layer, every frame from c.fields: mine and heard). Cheap when nothing changed. */
export function setSolidWalls(next: readonly Slab[]) {
  const s = next.map(q => `${q.id}:${q.cx.toFixed(2)}:${q.cz.toFixed(2)}:${q.h}`).join('|')
  if (s === sig) return
  sig = s; slabs = [...next]; boxes = slabs.flatMap(slabBoxes); oboxes = slabs.map(slabOBox)
  for (const id of [...inside]) if (!slabs.some(q => q.id === id)) inside.delete(id)
}
export const solidWalls = (): readonly Slab[] => slabs
/** where the keeper's body stands now (combat-layer, every frame): a slab she overlaps becomes one she may leave; one she is clear of, solid */
export function noteKeeperAt(x: number, z: number, feetY: number) {
  for (let i = 0; i < slabs.length; i++) { if (bodyHits(oboxes[i], x, z, feetY)) inside.add(slabs[i].id); else inside.delete(slabs[i].id) }
}
/** the walker's question: does a body at these feet stand in a standing slab (bar one it is already leaving)? */
export function solidWallHit(x: number, z: number, feetY: number): boolean {
  for (let i = 0; i < slabs.length; i++) if (!inside.has(slabs[i].id) && bodyHits(oboxes[i], x, z, feetY)) return true
  return false
}
/** the Structures query's share: the slabs' axis boxes that may touch the ground rectangle */
export function solidWallBoxes(x0: number, z0: number, x1: number, z1: number): Box[] {
  if (!boxes.length) return boxes
  return boxes.filter(b => b.x0 <= x1 && b.x1 >= x0 && b.z0 <= z1 && b.z1 >= z0)
}
/** the walker's world with the standing slabs in it: every move the walker makes asks bodyFree (it moves x and z apart, so it slides
 *  along a slab at any angle), the same hook on-foot.ts uses for houses */
export const withSolidWalls = (w: LocoWorld): LocoWorld => ({ ...w, bodyFree: (x, z, feetY) => w.bodyFree(x, z, feetY) && !solidWallHit(x, z, feetY) })
