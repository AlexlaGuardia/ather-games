// BETA M259 s2 (world, 2026-11-28): THE COMPANY ROAMS. Alex 11-28: "extend the follow distance to like a max of 30 meters.. and
// respect their surroundings that way they dont sacrifice personal space just to follow the player". Supersedes M91 (3-6 m) and
// M126's arc-at-heel for SPIRITS (the Mana'mal keeps its heel slot; tight space keeps single file).
//
// Each following spirit has its OWN SPOT near the keeper, in world space, and stays on it: a stand, a sniff, a sit (the trot's
// stood-by beats). It picks a new one when
//   · WANDER: her own time is up (temperament: an eager spirit wanders sooner and farther, a stay-close one rarely and near),
//   · DRIFT:  the keeper is past ROAM.drift from the spot (she walked off): the new spot is round her, towards where she walks,
//   · YIELD:  the keeper, walking, comes within her personal space (she steps aside, never stacked on her),
//   · the spot's ground refuses it now.
// A spot is on ground the spirit may stand on, in straight sight of the keeper (never behind a wall from her), at least
// ROAM.inR from her, and clear of every other member's spot by both bodies plus ROAM.space. No spot found = the caller keeps the
// old formation slot (the arc / file), so a tight room still works. Picks are rare (seconds apart, a failed one waits ROAM.retry),
// so the cost is a few hundred ground tests per pick, never per frame.
// Pure: no three, no React. Tested in follow-roam.test.ts.
import type { Blocked, Keeper, Member, Slot, Vec } from './follow-formation'

export const ROAM = {
  max: 30,       // m: Alex's hard max between the keeper and a spirit (drift re-picks well inside it; the Wilds set-down is at 30)
  drift: 12,     // m: the keeper this far from a spirit's spot = it picks a new one round her (she walked off)
  inR: 2.6,      // m: the nearest a spot is picked to the keeper, plus the spirit's body (her personal space)
  outLo: 5,      // m: the farthest a spot is picked, a stay-close temperament (Dewbear)
  outHi: 10,     // m: ... a roaming temperament (Vulnyx)
  waitLo: 5,     // s between wanders, the roaming temperament
  waitHi: 15,    // s between wanders, the stay-close temperament
  yield: 1.6,    // m: walking, the keeper comes this near a spot (plus both bodies) = the spirit steps aside
  space: 1.0,    // m kept between two spots on top of both radii (their own personal space)
  look: 0.9,     // rad: stood on her spot she looks out, away from the keeper, up to this either side
  stroll: 1.6,   // m/s: a wander's pace cap (a potter, not a dash)
  jog: 2.5,      // m/s over the keeper's pace when she walked off (keeps up without a sprint)
  tries: 14,     // candidate spots per pick
  retry: 0.6,    // s before a failed pick is tried again
  sample: 0.4,   // m between ground tests on the keeper -> spot sight line
  keeperR: 0.35, // m: the keeper's own body
} as const

export type Spot = { x: number; z: number; face: number; vMax?: number; next: number; cool: number }
export type RoamState = Map<string, Spot>
export type RoamWhy = 'new' | 'wander' | 'drift' | 'yield' | 'ground'

/** a temperament 0 (stay close) .. 1 (roams): the farthest out and the wait between wanders */
export const roamOut = (temper = 0.5) => ROAM.outLo + (ROAM.outHi - ROAM.outLo) * clamp01(temper)
export const roamWait = (temper = 0.5) => ROAM.waitHi - (ROAM.waitHi - ROAM.waitLo) * clamp01(temper)
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

/** a small seeded rng per spirit (two spirits never pick in step) */
export function roamRng(id: string): () => number {
  let s = 2166136261; for (let i = 0; i < id.length; i++) s = Math.imul(s ^ id.charCodeAt(i), 16777619)
  s = s >>> 0 || 1
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s % 1e6) / 1e6 }
}

function sightClear(a: Vec, b: Vec, blocked: Blocked | undefined): boolean {
  if (!blocked) return true
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d / ROAM.sample))
  for (let i = 1; i <= n; i++) { const t = i / n; if (blocked(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false }
  return true
}

export type Taken = { x: number; z: number; r: number }
/** may a spirit of radius r stand at c: ground, sight of the keeper, out of her space, clear of every taken spot */
export function spotOk(k: Vec, c: Vec, r: number, blocked: Blocked | undefined, taken: readonly Taken[]): boolean {
  if (Math.hypot(c.x - k.x, c.z - k.z) < ROAM.inR + r - 1e-9) return false
  for (const t of taken) if (Math.hypot(c.x - t.x, c.z - t.z) < r + t.r + ROAM.space - 1e-9) return false
  if (blocked && blocked(c.x, c.z)) return false
  return sightClear(k, c, blocked)
}

/** pick a spot round the keeper: `dir` (unit, the way she walks) leans it ahead and to her sides; none = all round */
export function pickSpot(k: Vec, m: Pick<Member, 'r' | 'blocked'>, taken: readonly Taken[], rand: () => number, out: number, dir?: Vec | null): Vec | null {
  const lo = ROAM.inR + m.r, hi = Math.max(lo + 0.5, out + m.r)
  const base = dir ? Math.atan2(dir.x, dir.z) : 0
  for (let i = 0; i < ROAM.tries; i++) {
    const a = dir ? base + (rand() - 0.5) * Math.PI * 1.2 : rand() * Math.PI * 2
    const rr = lo + (hi - lo) * Math.sqrt(rand())   // even over the ring's area
    const c = { x: k.x + Math.sin(a) * rr, z: k.z + Math.cos(a) * rr }
    if (spotOk(k, c, m.r, m.blocked, taken)) return c
  }
  return null
}

export type RoamIn = {
  k: Keeper
  clock: number       // s: the formation's own clock
  walking: boolean
  speed: number       // m/s: the keeper's smoothed pace
  dir?: Vec | null    // unit: the way she walks (null stood)
  freeze?: boolean    // she faces her company (M253): no wander, no yield; they stay where they stand and look at her
  others?: readonly Taken[]   // members who do not roam (the Mana'mal's slot)
}

/** why this spirit's spot must change now (null = keep it) */
export function roamWhy(s: Spot | undefined, m: Member, I: RoamIn): RoamWhy | null {
  if (!s) return 'new'
  const d = Math.hypot(s.x - I.k.x, s.z - I.k.z)
  if (d > ROAM.drift) return 'drift'
  if (I.clock < s.cool) return null
  if (m.blocked?.(s.x, s.z)) return 'ground'
  if (I.freeze) return null
  if (I.walking && d < ROAM.yield + m.r + ROAM.keeperR) return 'yield'
  if (I.clock >= s.next) return 'wander'
  return null
}

/** THE ROAM STEP (pure but for `st`): each roaming spirit's slot this frame. A spirit with no spot it may use is left out
 *  (the caller keeps her formation slot). `temper(id)` = her temperament 0..1. */
export function roamSlots(st: RoamState, members: readonly Member[], I: RoamIn, temper: (m: Member) => number = () => 0.5, rng: (id: string) => () => number = roamRngOf): Record<string, Slot> {
  const sp = members.filter(m => m.kind === 'spirit')
  for (const id of [...st.keys()]) if (!sp.some(m => m.id === id)) st.delete(id)
  const out: Record<string, Slot> = {}
  for (const m of sp) {
    const s = st.get(m.id), why = roamWhy(s, m, I)
    if (why) {
      const taken: Taken[] = [{ x: I.k.x, z: I.k.z, r: ROAM.keeperR }, ...(I.others ?? []),
        ...sp.filter(o => o.id !== m.id && st.has(o.id)).map(o => ({ x: st.get(o.id)!.x, z: st.get(o.id)!.z, r: o.r }))]
      const rand = rng(m.id), t = temper(m)
      const c = pickSpot(I.k, m, taken, rand, roamOut(t), why === 'drift' || why === 'yield' || (why === 'new' && I.walking) ? I.dir : null)
      if (c) {
        const face = Math.atan2(c.x - I.k.x, c.z - I.k.z) + (rand() * 2 - 1) * ROAM.look   // looking out, about her
        const vMax = why === 'wander' || why === 'ground' ? ROAM.stroll : why === 'drift' || why === 'yield' ? Math.max(ROAM.stroll, I.speed + ROAM.jog) : undefined
        st.set(m.id, { x: c.x, z: c.z, face, vMax, next: I.clock + roamWait(t) * (0.6 + 0.8 * rand()), cool: 0 })
      } else if (s && why !== 'drift' && why !== 'ground') s.cool = I.clock + ROAM.retry   // keep the old spot a while
      else { st.delete(m.id); continue }   // nowhere to stand round her: the formation slot
    }
    const v = st.get(m.id)!
    out[m.id] = { x: v.x, z: v.z, face: v.face, ...(v.vMax !== undefined ? { vMax: v.vMax } : {}) }
  }
  return out
}
const rngs = new Map<string, () => number>()
function roamRngOf(id: string) { let r = rngs.get(id); if (!r) { r = roamRng(id); rngs.set(id, r) } return r }

// ── M259 s3: bodies never overlap ─────────────────────────────────────────────────────────────────────────────────────
/** a step from `from` to (x, z) by a body of radius r is refused when it ends overlapping another body (centre nearer than
 *  both radii) AND nearer to it than before (a step that only gets it out of an overlap is fine, so nobody is ever pinned) */
export function stepCrowded(from: Vec, x: number, z: number, r: number, bodies: readonly Taken[]): boolean {
  for (const b of bodies) {
    const need = r + b.r, dn = Math.hypot(x - b.x, z - b.z)
    if (dn < need - 1e-6 && dn < Math.hypot(from.x - b.x, from.z - b.z) - 1e-6) return true
  }
  return false
}
