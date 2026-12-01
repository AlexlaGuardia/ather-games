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
  ahead: 0.9,    // s: the keeper's path is read this far ahead (her pace x this): a yield is decided on where she WILL be, so a
                 //    slow frame (a phone at 4-6 fps) still steps aside in time, never once she is already on top of her
  lane: 2.0,     // s: walking, no spot is picked in her way this far ahead (her pace x this, at least laneMin m)
  laneMin: 4,    // m
  pace: 4,       // m/s: the least pace her way is read ahead at (a smoothed pace dips between steps; she walks ~4 m/s)
  near: 1.6,     // m centre to centre: nearer than this a following spirit never steps towards the walking keeper (s3 body test)
  gapK: 0.3,     // m kept between the keeper's body and hers on top of both radii (the same test, a small spirit's floor is near)
  settleS: 3,    // s: after the keeper stops facing her company, the least wait before a spirit wanders (M259 s4b)
  carryMax: 4,   // m: M132 a keeper step longer than this in one frame is a jump (tp, travel), not a walk: the spot is not carried
} as const

/** M254 fix (play 11-29): E's reach on a FOLLOWING spirit (her capsule's nearest side from the keeper). She holds at least ROAM.inR
 *  + her body off the keeper and steps aside (stepAside: just past her way, out of her space) from a keeper walking at her, so the
 *  keeper who walks up and stops stands up to ~ROAM.yield short of abreast of her: measured on prod 3.6-3.7 m centre to centre for
 *  a base Lepara (pick r 0.44), past the 3 m PICK_REACH, and E on the spirit you walked up to opened nothing. Her personal space +
 *  the yield's slack covers it; a spirit out on a far wander spot (5-10 m) is still walked to. */
export const FOLLOW_E_REACH = ROAM.inR + ROAM.yield

/** `off` (M259 s4b) = her look-out turn off straight away from the keeper (+-ROAM.look): her face is read off where the keeper
 *  stands NOW, so a spot picked while the keeper was elsewhere never leaves her stood there half-facing her */
export type Spot = { x: number; z: number; face: number; off?: number; vMax?: number; next: number; cool: number
  /** M132 (Alex 12-01): where the keeper stood when the spot was last carried: while she walks the spot travels with her */ kx?: number; kz?: number }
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
/** distance from p to the keeper's path ahead: the segment k -> k + dir * len */
export function pathDist(p: Vec, k: Vec, dir: Vec, len: number): number {
  const px = p.x - k.x, pz = p.z - k.z, t = Math.max(0, Math.min(len, px * dir.x + pz * dir.z))
  return Math.hypot(px - dir.x * t, pz - dir.z * t)
}
/** distance between the segments a0-a1 and b0-b1 (0 = they cross) */
export function segCross(a0: Vec, a1: Vec, b0: Vec, b1: Vec): boolean {   // a proper crossing (touching an end is not)
  const cr = (o: Vec, p: Vec, q: Vec) => (p.x - o.x) * (q.z - o.z) - (p.z - o.z) * (q.x - o.x)
  const d1 = cr(b0, b1, a0), d2 = cr(b0, b1, a1), d3 = cr(a0, a1, b0), d4 = cr(a0, a1, b1)
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
}
export function segDist(a0: Vec, a1: Vec, b0: Vec, b1: Vec): number {
  if (segCross(a0, a1, b0, b1)) return 0
  const pd = (p: Vec, s0: Vec, s1: Vec) => { const L = Math.hypot(s1.x - s0.x, s1.z - s0.z); return L < 1e-9 ? Math.hypot(p.x - s0.x, p.z - s0.z) : pathDist(p, s0, { x: (s1.x - s0.x) / L, z: (s1.z - s0.z) / L }, L) }
  return Math.min(pd(a0, b0, b1), pd(a1, b0, b1), pd(b0, a0, a1), pd(b1, a0, a1))
}
/** which side of her way p is on (1 = right of dir, -1 = left) */
export const sideOf = (p: Vec, k: Vec, dir: Vec): 1 | -1 => ((p.x - k.x) * dir.z - (p.z - k.z) * dir.x) >= 0 ? 1 : -1
/** the keeper's way for a pick or a yield: where she is heading, how far ahead is read, and the width each side kept clear */
export type Way = { dir: Vec; len: number }
/** the half-width of her way kept clear of a spirit of radius r */
export const wayClear = (r: number) => ROAM.yield + r + ROAM.keeperR
/** M259 s4: the nearest a following spirit may step towards the keeper, centre to centre (her body + the keeper's + gapK, at least near) */
export const keeperNeed = (r: number) => Math.max(ROAM.near, r + ROAM.keeperR + ROAM.gapK)
/** may a spirit of radius r stand at c: ground, sight of the keeper, out of her space, clear of every taken spot */
export function spotOk(k: Vec, c: Vec, r: number, blocked: Blocked | undefined, taken: readonly Taken[]): boolean {
  if (Math.hypot(c.x - k.x, c.z - k.z) < ROAM.inR + r - 1e-9) return false
  for (const t of taken) if (Math.hypot(c.x - t.x, c.z - t.z) < r + t.r + ROAM.space - 1e-9) return false
  if (blocked && blocked(c.x, c.z)) return false
  return sightClear(k, c, blocked)
}

/** pick a spot round the keeper: `dir` (unit, the way she walks) leans it ahead and to her sides; none = all round.
 *  `o.way` (M259 s4) = she walks: no spot in her way (within wayClear of her path ahead). `o.side` = a yield: the spot is on
 *  that side of her way, and `o.from` (where the spirit stands) = the straight walk there never comes within keeperNeed of her
 *  (nor nearer than she is now) and never crosses her way ahead (o.way): she never cuts in front of her. */
export function pickSpot(k: Vec, m: Pick<Member, 'r' | 'blocked'>, taken: readonly Taken[], rand: () => number, out: number, dir?: Vec | null,
  o: { way?: Way; side?: 1 | -1; from?: Vec; behind?: Vec } = {}): Vec | null {
  const lo = ROAM.inR + m.r, hi = Math.max(lo + 0.5, out + m.r)
  const base = dir ? Math.atan2(dir.x, dir.z) : 0, w = o.way, wc = wayClear(m.r)
  // a yield: centred square off her way on the spirit's side (from a little ahead to a little behind), never across her
  const side = o.side && dir ? base + o.side * Math.PI / 2 : null
  for (let i = 0; i < ROAM.tries * (side !== null ? 2 : 1); i++) {
    const a = side !== null ? side + (rand() - 0.5) * Math.PI * 0.9 : dir ? base + (rand() - 0.5) * Math.PI * 1.2 : rand() * Math.PI * 2
    const rr = lo + (hi - lo) * Math.sqrt(rand())   // even over the ring's area
    const c = { x: k.x + Math.sin(a) * rr, z: k.z + Math.cos(a) * rr }
    if (w && pathDist(c, k, w.dir, w.len) < wc) continue
    if (o.behind && (c.x - k.x) * o.behind.x + (c.z - k.z) * o.behind.z > -keeperNeed(m.r)) continue   // M259 s5: no overtaking her (not even abreast)
    if (o.from && (segDist(o.from, c, k, k) < Math.min(keeperNeed(m.r), Math.hypot(o.from.x - k.x, o.from.z - k.z))
      || (w && segCross(o.from, c, k, { x: k.x + w.dir.x * w.len, z: k.z + w.dir.z * w.len })))) continue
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
  at?: (id: string) => Vec | undefined   // M259 s4: where each really stands (a yield reads her body, not only her spot)
}
/** M259 s4: her way while she walks (null stood): the path read ahead for a yield */
export function wayOf(I: RoamIn, secs: number, min = 0): Way | null {
  if (!I.walking || !I.dir) return null
  return { dir: I.dir, len: Math.max(min, Math.max(I.speed, ROAM.pace) * secs) }
}

/** why this spirit's spot must change now (null = keep it) */
export function roamWhy(s: Spot | undefined, m: Member, I: RoamIn): RoamWhy | null {
  if (!s) return 'new'
  const d = Math.hypot(s.x - I.k.x, s.z - I.k.z)
  if (d > ROAM.drift) return 'drift'
  if (I.clock < s.cool) return null
  if (m.blocked?.(s.x, s.z)) return 'ground'
  if (I.freeze) return null
  if (I.walking && d < wayClear(m.r)) return 'yield'
  // M259 s4: decided on her path ahead, not only where she is now: her spot in the way, or the spirit herself in it with her
  // spot across it (she would cross in front of her)
  const w = wayOf(I, ROAM.ahead)
  if (w) {
    const wc = wayClear(m.r)
    if (pathDist(s, I.k, w.dir, w.len) < wc) return 'yield'
    const p = I.at?.(m.id)
    if (p && pathDist(p, I.k, w.dir, w.len) < wc && sideOf(p, I.k, w.dir) !== sideOf(s, I.k, w.dir)) return 'yield'
  }
  if (I.clock >= s.next && !I.walking) return 'wander'   // M259 s4: she wanders while the keeper stands, not across her walk
  return null
}

/** THE ROAM STEP (pure but for `st`): each roaming spirit's slot this frame. A spirit with no spot it may use is left out
 *  (the caller keeps her formation slot). `temper(id)` = her temperament 0..1. */
export function roamSlots(st: RoamState, members: readonly Member[], I: RoamIn, temper: (m: Member) => number = () => 0.5, rng: (id: string) => () => number = roamRngOf): Record<string, Slot> {
  const sp = members.filter(m => m.kind === 'spirit')
  for (const id of [...st.keys()]) if (!sp.some(m => m.id === id)) st.delete(id)
  const out: Record<string, Slot> = {}
  for (const m of sp) {
    const s0 = st.get(m.id)
    // M132 (Alex 12-01: "followers KEEP PACE with a walking keeper"): while she walks, each spot travels WITH her (moved by her own
    // step), so her company walks at her pace in formation round her; stood, the spot stays put and the roam is as M259 made it
    // (wander, sniff, sit). Was: held in the world until she was ROAM.drift 12 m off it, so on a short walk they crawled behind.
    // Only a spot level with her or behind is carried: one ahead stays put until she comes level (no spirit is pushed on ahead of
    // her, into the corner she turns next; M259 s5), then it travels with her.
    if (s0) { if (I.walking && s0.kx !== undefined && s0.kz !== undefined) { const dx = I.k.x - s0.kx, dz = I.k.z - s0.kz, L = Math.hypot(dx, dz)
      if (L > 1e-9 && L < ROAM.carryMax && (s0.x - s0.kx) * dx + (s0.z - s0.kz) * dz <= 0) { s0.x += dx; s0.z += dz } }
      s0.kx = I.k.x; s0.kz = I.k.z }
    const s = s0, why = roamWhy(s, m, I)
    if (why) {
      const taken: Taken[] = [{ x: I.k.x, z: I.k.z, r: ROAM.keeperR }, ...(I.others ?? []),
        ...sp.filter(o => o.id !== m.id && st.has(o.id)).map(o => ({ x: st.get(o.id)!.x, z: st.get(o.id)!.z, r: o.r }))]
      const rand = rng(m.id), t = temper(m)
      const way = wayOf(I, ROAM.lane, ROAM.laneMin) ?? undefined, p = I.at?.(m.id) ?? (s ? { x: s.x, z: s.z } : undefined)
      const yside = why === 'yield' && way && p ? sideOf(p, I.k, way.dir) : undefined
      // M259 s5: a walking keeper's NEW spot for a spirit BEHIND her (out of single file: she trailed on the keeper's path) is never
      // ahead of her: the walk up past her shoulder stood her in the corner the keeper turned next (prod 1.54 / 1.20 m at the
      // house's SE corner; keeperNeed 1.6). She stays behind / abreast, leaning back; her wander takes her out again once she stands.
      const trails = why === 'new' && I.walking && I.dir && p ? (p.x - I.k.x) * I.dir.x + (p.z - I.k.z) * I.dir.z < 0 : false
      const lean = trails && I.dir ? { x: -I.dir.x, z: -I.dir.z } : why === 'drift' || why === 'yield' || (why === 'new' && I.walking) ? I.dir : null
      // a wander never strolls across in front of her either; nor (M259 s5) a walking keeper's new / drift spot
      const from = why === 'yield' || why === 'wander' || (I.walking && (why === 'new' || why === 'drift')) ? p : undefined
      // a yield: first straight out of her way (the shortest way out, so a slow frame or a slow turner still clears in time)
      // and while SHE stands in the way it is only ever straight out (a spot she may use, else just ground): a pick across the
      // ring would walk her along the way, or round past the keeper, while the keeper walks into her
      const inWay = !!(yside && way && p && pathDist(p, I.k, way.dir, way.len) < wayClear(m.r))
      const aside = yside && way && p ? stepAside(I.k, p, m, way, yside, taken) ?? (inWay ? stepAside(I.k, p, m, way, yside) : null) : null
      const c = aside ?? pickSpot(I.k, m, taken, rand, roamOut(t), lean, { way, side: yside, from, behind: trails ? I.dir! : undefined })
        ?? (yside ? pickSpot(I.k, m, taken, rand, roamOut(t), lean, { way, side: (-yside) as 1 | -1, from }) : null)
        ?? (yside && way && p ? stepAside(I.k, p, m, way, yside) : null)
      if (c) {
        const off = (rand() * 2 - 1) * ROAM.look, face = Math.atan2(c.x - I.k.x, c.z - I.k.z) + off   // looking out, about her
        const vMax = why === 'wander' || why === 'ground' ? ROAM.stroll : why === 'drift' || why === 'yield' ? Math.max(ROAM.stroll, I.speed + ROAM.jog) : undefined
        st.set(m.id, { x: c.x, z: c.z, face, off, vMax, next: I.clock + roamWait(t) * (0.6 + 0.8 * rand()), cool: 0, kx: I.k.x, kz: I.k.z })
      } else if (s && why !== 'drift' && why !== 'ground') s.cool = I.clock + ROAM.retry   // keep the old spot a while
      else { st.delete(m.id); continue }   // nowhere to stand round her: the formation slot
    }
    const v = st.get(m.id)!
    // M259 s4b: faced (M253), her own time waits: once the keeper turns away she settles back to looking out before a wander
    if (I.freeze) v.next = Math.max(v.next, I.clock + ROAM.settleS)
    if (v.off !== undefined && Math.hypot(v.x - I.k.x, v.z - I.k.z) > 1e-6) v.face = Math.atan2(v.x - I.k.x, v.z - I.k.z) + v.off
    // M259 s4: while the keeper walks a stroll cap never holds a spirit in her way: at least the keeper's pace + a jog
    const vMax = v.vMax !== undefined && I.walking ? Math.max(v.vMax, I.speed + ROAM.jog) : v.vMax
    out[m.id] = { x: v.x, z: v.z, face: v.face, ...(vMax !== undefined ? { vMax } : {}) }
  }
  return out
}
/** M259 s4: a yield: straight out of her way on the side she is on (else the other), to just past its edge and out of her space.
 *  With `taken` it must be a spot she may use (spotOk); without (the last resort, crowded ground) ground only, so a spirit in
 *  the keeper's way always gets out of it. null = no ground there either. */
export function stepAside(k: Vec, p: Vec, m: Pick<Member, 'r' | 'blocked'>, w: Way, side: 1 | -1, taken?: readonly Taken[]): Vec | null {
  const nx = w.dir.z * side, nz = -w.dir.x * side   // unit, to her side of the way (sideOf's sign)
  const along = Math.max(0, (p.x - k.x) * w.dir.x + (p.z - k.z) * w.dir.z), lat = Math.max(wayClear(m.r) + 0.3, ROAM.inR + m.r)
  for (const s of (taken ? [side] : [side, -side]) as (1 | -1)[]) { const sx = nx * s * side, sz = nz * s * side
    const c = { x: k.x + w.dir.x * along + sx * lat, z: k.z + w.dir.z * along + sz * lat }
    if (taken ? spotOk(k, c, m.r, m.blocked, taken) : !m.blocked?.(c.x, c.z)) return c }
  return null
}
/** M259 s4b: SINGLE FILE YIELDS. In tight space the file's slots run back along her trail, but a keeper who turns back (round a
 *  house corner, a U-turn in a passage) walks straight at a follower who now stands AHEAD of her. A member whose body is in her
 *  way ahead (`w`, read ahead like the roam's yield) gets a slot out of it: straight aside on the side she is on (out of the way,
 *  else just out of the keeper's space when a wall is near), else back off ahead of her along her way (she leads until it
 *  opens), else aside across the way if that walk keeps clear of the keeper. Each must be her ground, reached in a straight
 *  line. Kept until the keeper is past her (she is then behind, and the file takes her again). A slot already out of the way,
 *  reached without passing the keeper or crossing her way (a roam yield's spot), is left as it is. */
export function fileYield(slots: Record<string, Slot>, members: readonly Member[], k: Vec, w: Way, at: (id: string) => Vec | undefined): Record<string, Slot> {
  const out = { ...slots }, rx = w.dir.z, rz = -w.dir.x   // unit, to her right (sideOf's sign)
  for (const m of members) {
    const p = at(m.id), sl = slots[m.id]; if (!p || !sl) continue
    const px = p.x - k.x, pz = p.z - k.z, along = px * w.dir.x + pz * w.dir.z, lat = px * rx + pz * rz, wc = wayClear(m.r)
    if (along < -0.2 || along > w.len + m.r + ROAM.keeperR || Math.abs(lat) >= wc + 0.5) continue   // behind her, past her way, or out of it
    // her slot already out of the way, the walk there clear of the keeper and not across her way (a roam yield): hers stands
    const end = { x: k.x + w.dir.x * w.len, z: k.z + w.dir.z * w.len }
    if (pathDist(sl, k, w.dir, w.len) >= wc && segDist(p, sl, k, k) >= Math.min(keeperNeed(m.r), Math.hypot(px, pz)) && !segCross(p, sl, k, end)) continue
    const side = lat >= 0 ? 1 : -1, a = Math.max(0, along), at2 = (fw: number, l: number): Vec => ({ x: k.x + w.dir.x * fw + rx * l, z: k.z + w.dir.z * fw + rz * l })
    const need = keeperNeed(m.r) + 0.3, ahead = Math.max(a, need) + w.len
    const cands: Vec[] = [at2(a, side * (wc + 0.3)), at2(a, side * need), at2(ahead, lat), at2(ahead * 0.6, lat), at2(a, -side * (wc + 0.3)), at2(a, -side * need)]
    const c = cands.find((c, i) => !m.blocked?.(c.x, c.z) && sightClear(p, c, m.blocked) && (i < 4 || segDist(p, c, k, k) >= need))
    if (c) out[m.id] = { x: c.x, z: c.z, face: Math.atan2(k.x - c.x, k.z - c.z) }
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
