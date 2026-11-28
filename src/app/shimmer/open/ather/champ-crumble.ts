// THE CHAMPION'S GROUND, AND THE CRUMBLE (BETA M252, Alex 11-28 08:0x: "the ground around the champion about 30 meters.. an
// infected mask sprayed on and when the champ is defeated it all evaporates").
//
// Every champion's node wears an infected MASK on the ground, INFECT_R round (drawn once per node, combat-layer InfectMask).
// When the champion falls the mask crumbles away OUTWARD from the node over CRUMBLE.maskT seconds, and every Hollow standing
// inside INFECT_R crumbles the same way as the front reaches it: it stops, dissolves over CRUMBLE.hollowT, and leaves
// CRUMBLE.grey grey matter where it stood. Hollows outside the radius are not touched.
//
// Build vocabulary only ("mask", "crumble" never show in the UI). The look follows design-briefs/hollows.md (goop, no colour
// of its own). ★ PURE, like champion.ts: stepCombat steps it, the layer only draws it.

import type { Combat, Hollow, Terrain } from './combat'

/** metres round the node the mask covers, and the reach of the crumble */
export const INFECT_R = 30
/** the crumble's dials. `grey` is the ONE economy number (grey matter per crumbled Hollow): Alex's to tune. */
export const CRUMBLE = { maskT: 3.5, hollowT: 1.4, grey: 2 }
/** the crumble front's reach, in mask radii, at progress 1 (past 1 so the noisy rim is gone too). The mask shader uses it. */
export const WAVE_K = 1.3

/** one node's mask crumbling away: `t` = seconds since its champion fell; `n` = the Hollows it took with it */
export interface Crumble { nodeId: string; x: number; z: number; t: number; n: number }

/** seconds after the fall that the front reaches a Hollow `d` metres from the node */
export const waveAt = (d: number) => (CRUMBLE.maskT * Math.min(1, Math.max(0, d) / INFECT_R)) / WAVE_K
/** a mask's crumble, 0 (whole) to 1 (gone) */
export const maskProg = (cr: Crumble) => Math.min(1, Math.max(0, cr.t / CRUMBLE.maskT))
/** a Hollow's dissolve, 0 (whole, or the front not yet there) to 1 (gone); null = not crumbling */
export const crumblePhase = (h: Hollow) => (h.crumble === undefined ? null : Math.min(1, Math.max(0, h.crumble / CRUMBLE.hollowT)))
/** is this Hollow on its way out (frozen, not a target, does no harm)? */
export const crumbling = (h: Hollow) => h.crumble !== undefined

/** The champion of `nodeId` fell: its mask starts to crumble, and (unless `hollows` is false: a guest only draws the mask, the
 *  host's word moves its Hollows) every live Hollow inside INFECT_R is marked to crumble when the front reaches it.
 *  Returns how many Hollows it took. Once per node: a second call while that crumble runs does nothing. */
export function startCrumble(c: Combat, nodeId: string, x: number, z: number, hollows = true): number {
  const list = (c.crumbles ??= [])
  if (list.some(cr => cr.nodeId === nodeId)) return 0
  let n = 0
  if (hollows) for (const h of c.hollows) {
    if (h.hp <= 0 || h.crumble !== undefined) continue
    const d = Math.hypot(h.x - x, h.z - z)
    if (d > INFECT_R) continue
    h.crumble = -waveAt(d); n++
  }
  list.push({ nodeId, x, z, t: 0, n })
  return n
}

/** Steps every crumble: the masks' clocks, and each marked Hollow's dissolve. A Hollow that has dissolved is gone and leaves its
 *  grey matter (one drop of CRUMBLE.grey) and a 'crumbled' event (the layer blooms the ground there). */
export function stepCrumbles(c: Combat, T: Terrain, dt: number) {
  if (c.crumbles?.length) {
    for (const cr of c.crumbles) cr.t += dt
    // a mask is done once it has gone and the last Hollow it took has had time to go too
    c.crumbles = c.crumbles.filter(cr => cr.t < CRUMBLE.maskT / WAVE_K + CRUMBLE.hollowT + 0.5 || cr.t < CRUMBLE.maskT)
  }
  let gone = false
  for (const h of c.hollows) {
    if (h.crumble === undefined || h.hp <= 0) continue
    h.crumble += dt
    if (h.crumble < CRUMBLE.hollowT) continue
    gone = true
    c.drops.push({ id: c.nextId++, x: h.x, y: T.heightAt(h.x, h.z), z: h.z, amount: CRUMBLE.grey, age: 0 })
    c.crumbleDrops = (c.crumbleDrops ?? 0) + 1
    c.events.push({ kind: 'crumbled', id: h.id, x: h.x, y: h.y, z: h.z })
    h.hp = 0
  }
  if (gone) c.hollows = c.hollows.filter(h => h.hp > 0)
}
