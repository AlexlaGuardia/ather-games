// ── BETA M400 (Alex 12-03): THE SCALE AVATAR's rules (pure). The World Builder's Fly view stands a static copy of the keeper on the
// ground as a size reference; click him to pick him up, he follows the cursor (or the crosshair when the mouse is locked) over the
// ground, click to set him down, Esc puts him back. The view (scale-avatar.tsx) asks these: where he first stands, did a click
// land on him, and what a click / Esc does to the carry.

type Ground = (x: number, z: number) => number
export interface Spot { x: number; z: number }

/** how far the avatar stands from the spot the editor opens on (so he is in view, not under the camera) */
export const SPAWN_OFF = 6
/** a click within this many pixels of his body (feet to crown on screen) picks him up: he is a few px tall from high up */
export const HIT_SLOP_PX = 14

/** Where he first stands: SPAWN_OFF m off the focus, else the nearest dry ground on a spiral out (the Glade's centre is void, a
 *  Wilds tile's centre can be sea). `waterY` = the sea level (ground at or under it is skipped while there is dry ground). */
export function spawnSpot(focus: Spot, heightAt: Ground, waterY = -Infinity, maxR = 400): Spot | null {
  let wet: Spot | null = null
  const tryAt = (x: number, z: number): Spot | null => {
    const h = heightAt(x, z); if (!Number.isFinite(h)) return null
    if (h > waterY) return { x, z }
    wet ??= { x, z }; return null
  }
  const first = tryAt(focus.x + SPAWN_OFF, focus.z + SPAWN_OFF); if (first) return first
  for (let r = 4; r <= maxR; r += 4) {
    const n = Math.max(8, Math.round((2 * Math.PI * r) / 4))
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, s = tryAt(focus.x + Math.cos(a) * r, focus.z + Math.sin(a) * r); if (s) return s }
  }
  return wet
}

/** distance (px) from a point to the segment a-b (screen space) */
export function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy
  const t = L > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

/** Did a click at (px, py) land on him? `feet` / `crown` = his feet and crown on screen (px; `behind` = either is behind the
 *  camera), `halfW` = half his body width on screen (px). A hit = within max(halfW, HIT_SLOP_PX) of the feet-crown line. */
export function hitsAvatar(px: number, py: number, feet: { x: number; y: number; behind: boolean }, crown: { x: number; y: number; behind: boolean }, halfW: number): boolean {
  if (feet.behind || crown.behind) return false
  return segDist(px, py, feet.x, feet.y, crown.x, crown.y) <= Math.max(halfW, HIT_SLOP_PX)
}

/** the carry: idle, or carried from `from` (where Esc puts him back) */
export type Carry = { carrying: false } | { carrying: true; from: Spot }
export const IDLE: Carry = { carrying: false }

/** A left click on the view: `hit` = it landed on him, `at` = where he stands now, `ground` = is there ground under him.
 *  Returns the next carry and whether the click is his (then nothing else in the view gets it: no sculpt, no pointer lock). */
export function clickCarry(c: Carry, hit: boolean, at: Spot, ground: boolean): { next: Carry; mine: boolean } {
  if (c.carrying) return ground ? { next: IDLE, mine: true } : { next: c, mine: true }   // set down only on ground; the click is still his
  if (hit) return { next: { carrying: true, from: { ...at } }, mine: true }
  return { next: c, mine: false }
}

/** Esc while carried: back where he was picked up from. Returns null when there is nothing to cancel (Esc is not his). */
export function escCarry(c: Carry): { next: Carry; back: Spot } | null {
  return c.carrying ? { next: IDLE, back: { ...c.from } } : null
}
