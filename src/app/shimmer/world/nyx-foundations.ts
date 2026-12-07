// ── M448 s5 NYX FOUNDATIONS (Alex 12-06 10:4x, on the row: "don't worry about the buildings; do the foundation with a register
// desk for the stores, an office-like building for the travelers station and suppliers; the market stands are already
// outdoors, fine"). The stand-in BUILDINGS (world/nyx-clear.ts NYX_STAND_INS) become FOUNDATIONS: a flat graybox pad where the
// building stood, and on it
//   · a REGISTER DESK: every store (gun shops, runesmiths, the Smithy, Spirit Corner, Eyuun's Bookstore, Hollis, the Corkhouse,
//     Idony's imbue),
//   · a BAR COUNTER: the Kindled Mug and the Forgelight Inn,
//   · a small OFFICE: the suppliers (the Co. trade board). The Travelers Station keeps its walk-in hall (M423), untouched.
// OUTDOORS as they are (no pad): every market lot, the courser yards + lots, the smokehouses, the Shipyard yard.
//
// The DOOR does not move: E at the same step point opens the same panel (doors.ts binds as before). The desk stands just inside
// where the facade stood, the step point in front of it.
//
// How the pad meets Alex's sculpt (his data is never touched): its top is the ground at the door step (+ PAD_H), so the walk
// in from the street is level. Wherever the ground under the pad would stand over its top (a hill behind), the pad is trimmed
// back from that side (never past the desk); if even the smallest pad is buried, its top rises to clear it and a ramp in front
// carries the walker up. Where the ground falls away, a skirt runs from the top down past the lowest ground under it, so
// nothing floats. The walker stands on the pad (foot-extras ground) and the desk / office are solid.
// ★ PURE (no three, no react): nyx-foundations-view.tsx draws and registers them.
import type { Building } from '../open/towns/plan'
import { doorU } from '../open/towns/shop-door'
import type { OBox } from '../open/foot-solids'

export type FoundationKind = 'desk' | 'bar' | 'office' | 'outdoor'

/** which foundation a lit door gets (a door with an `offer` is a market lot: outdoors) */
export function foundationKind(key: string, isLot = false): FoundationKind {
  if (isLot) return 'outdoor'
  if (key === 'front:station' || key === 'front:shipyard') return 'outdoor'
  if (key.startsWith('front:courseryard:') || key.startsWith('front:courserlot:') || key.startsWith('front:smokehouse:')) return 'outdoor'
  if (key === 'front:kindled-mug' || key === 'front:forgelight-inn') return 'bar'
  if (key === 'front:trade-co') return 'office'
  return 'desk'
}

// ── the switch: ?nyxpads=0 turns them off (sticky for the tab, like ?nyxclear). s6: ON by default. The 12-06 'stopped ~2-3 m
// short' (m448s5-pads-check 1206-151827) was the check's 9 s wall-clock cap at the EliteDesk's 1-3 fps (a trace walked on
// through the step); the two long ramps (Water School, the Co.) are SUNK pads now; the check walks all 37 with the flag ──
export const PADS_DEFAULT = true
const SESSION_KEY = 'ather:nyxpads'
let forced: boolean | null = null, fromUrl: boolean | null = null
/** tests (and only tests) force the switch; null = read the URL again */
export function setNyxPads(on: boolean | null) { forced = on; if (on === null) fromUrl = null }
/** are the foundations on? (only ever with the clear on: the caller checks nyxClearOn too) */
export function nyxPadsOn(): boolean {
  if (forced !== null) return forced
  if (fromUrl === null) {
    fromUrl = false
    try {
      if (typeof window !== 'undefined') {
        const q = new URLSearchParams(window.location.search).get('nyxpads')
        if (q === '1' || q === '0') { try { sessionStorage.setItem(SESSION_KEY, q) } catch { /* blocked storage */ } }
        let s: string | null = null
        try { s = sessionStorage.getItem(SESSION_KEY) } catch { /* blocked storage */ }
        const v = q ?? s
        fromUrl = v === null ? PADS_DEFAULT : v === '1'
      }
    } catch { fromUrl = false }
  }
  return fromUrl
}

/** the pad's top over the ground at the door step */ export const PAD_H = 0.15
/** a pad corner may sit this far under the ground (a lip of grass over the slab edge) */ export const BURY_TOL = 0.25
/** the pad runs this far in front of the old facade (the door step stands 0.45 out, so it stands ON the pad) */ export const APRON = 0.95
/** the pad runs this far past the old footprint's sides and back */ export const RIM = 0.5
/** the desk: along the street x deep x high; the bar counter is longer and has a back shelf */
export const DESK_W = 2.4, DESK_D = 0.7, DESK_H = 1.05, BAR_W = 4.6, SHELF_D = 0.45, SHELF_H = 2.1
/** the desk's centre stands this far inside the old facade line (the step point is DESK_IN + 0.45 in front of it) */
export const DESK_IN = 0.65
/** the office: at most this wide x deep, 1 floor of OFFICE_H */
export const OFFICE_W = 7, OFFICE_D = 5.5, OFFICE_H = 3.2
/** the ramp in front: this rise per metre, at most MAX_RAMP long */ export const RAMP_GRADE = 0.35, MAX_RAMP = 20
/** s6: a top raised over a hill keeps its rise only if its ramp is at most this long; else it is SUNK (stays at the step) */ export const RAMP_CAP = 6
/** how far (m) a foundation may move out toward the street from its old facade to clear a hill behind it */ export const MAX_SHIFT = 8
/** the ground at the skirt's foot runs this far under the lowest ground under the pad */ export const SKIRT_SINK = 0.3
const SAMPLE = 1

/** the pad's frame: centre (x, z), e = along the street (the plan's local +x), f = out of the facade toward the street */
export interface Foundation {
  kind: Exclude<FoundationKind, 'outdoor'>
  x: number; z: number; yaw: number; ex: number; ez: number; fx: number; fz: number
  /** the pad's extent in (u along e, v along f) from the building's centre */
  u0: number; u1: number; v0: number; v1: number
  /** the pad's top, and the skirt's foot (under the lowest ground under the pad) */
  top: number; foot: number
  /** the ramp in front (0 = none): its length (m) out from v1, and the ground it starts from */
  ramp: number; rampTo: number
  /** s6: the top stayed at the door step although the hill under the slab stands over it (its ramp would have run past RAMP_CAP) */
  sunk: boolean
  /** the door step: E there opens the panel (the old step, moved out by `shift` m when the hill behind left no room) */
  at: { x: number; y: number; z: number }; shift: number
  /** s6: the way in the walker takes: from `from` m out along (dx, dz) to the step; its worst step up */
  approach: { dx: number; dz: number; from: number; worst: number }
  /** the solid pieces on the pad (the desk / the counter + shelf / the office) */
  solids: OBox[]
  /** the office as a plan Building (drawn as a small house; its door stands at the same step) */
  office?: Building
}

const toW = (F: Pick<Foundation, 'x' | 'z' | 'ex' | 'ez' | 'fx' | 'fz'>, u: number, v: number): [number, number] => [F.x + F.ex * u + F.fx * v, F.z + F.ez * u + F.fz * v]

function box(F: Pick<Foundation, 'x' | 'z' | 'ex' | 'ez' | 'fx' | 'fz'>, uc: number, vc: number, hu: number, hv: number, y0: number, y1: number): OBox {
  const [cx, cz] = toW(F, uc, vc)
  return { cx, cz, ux: F.ex, uz: F.ez, vx: F.fx, vz: F.fz, hu, hv, y0, y1 }
}

/** the foundation a stand-in door gets (null = outdoors: no pad). `heightAt` = the live ground (Alex's sculpt). */
/** `lay` (M486): its LEVELED site (world/nyx-ground.ts): moved out by the shift it had on his sculpt, its extent as leveled (no search, no trim) */
export function foundationOf(d: { key: string; b: Building; at: { x: number; y: number; z: number }; offer?: unknown }, heightAt: (x: number, z: number) => number, lay?: { shift: number; u0: number; u1: number; v0: number }): Foundation | null {
  const kind = foundationKind(d.key, !!d.offer)
  if (kind === 'outdoor') return null
  const b = d.b
  // the plan's local axes (shop-door.tsx shopDoorPoint: rotation.y = π/2 − yaw): local +x = (sin yaw, −cos yaw), +z = (cos yaw, sin yaw)
  const F = { x: b.x, z: b.z, ex: Math.sin(b.yaw), ez: -Math.cos(b.yaw), fx: Math.cos(b.yaw), fz: Math.sin(b.yaw) }
  const du = (d.at.x - b.x) * F.ex + (d.at.z - b.z) * F.ez     // the door's u (doorU(b.w))
  const ground = (u: number, v: number) => { const [x, z] = toW(F, u, v); return heightAt(x, z) }
  const steps = (a: number, c: number) => { const n = Math.max(1, Math.ceil((c - a) / SAMPLE)); return Array.from({ length: n + 1 }, (_, k) => a + ((c - a) * k) / n) }
  const dv = (d.at.x - b.x) * F.fx + (d.at.z - b.z) * F.fz     // the step's v (b.d / 2 + 0.45)
  // what the pad must keep, whatever it is trimmed to: the desk (or counter + shelf, or the office) with room round it
  const keepHalf = kind === 'office' ? Math.min(OFFICE_W, b.w) / 2 + RIM : (kind === 'bar' ? BAR_W : DESK_W) / 2 + 1
  const keepDepth = kind === 'office' ? Math.min(OFFICE_D, b.d) + RIM : DESK_IN + DESK_D / 2 + (kind === 'bar' ? SHELF_D + 1.2 : 1.6)
  // SHIFT: a door at the foot of a cliff (the old house was buried in it, plan.ts BURY) has no room behind its step for a desk:
  // the whole foundation (desk, step, pad) moves out toward the street until the kept part is clear of the hill
  let sv = 0
  if (lay) sv = lay.shift
  else for (; sv <= MAX_SHIFT; sv += 0.5) {
    const top0 = heightAt(d.at.x + F.fx * sv, d.at.z + F.fz * sv) + PAD_H
    const front0 = b.d / 2 + sv
    if (steps(du - keepHalf, du + keepHalf).every(u => steps(front0 - keepDepth, front0 + APRON).every(v => ground(u, v) <= top0 + BURY_TOL))) break
  }
  if (sv > MAX_SHIFT) sv = 0
  const front = b.d / 2 + sv
  const deskV = front - DESK_IN
  const at = { x: d.at.x + F.fx * sv, z: d.at.z + F.fz * sv, y: 0 }
  const gDoor = heightAt(at.x, at.z)
  at.y = gDoor
  let u0 = -b.w / 2 - RIM, u1 = b.w / 2 + RIM, v0 = -b.d / 2 - RIM
  const v1 = front + APRON
  const keepU0 = Math.max(u0, du - keepHalf), keepU1 = Math.min(u1, du + keepHalf)
  const keepV0 = front - keepDepth
  let top = gDoor + PAD_H
  const over = (u: number, v: number) => ground(u, v) > top + BURY_TOL
  if (lay) { u0 = lay.u0; u1 = lay.u1; v0 = lay.v0 }
  // trim the back toward the desk, row by row, while any ground on the row stands over the top
  else for (const v of steps(v0, keepV0)) { if (steps(u0, u1).some(u => over(u, v))) v0 = Math.min(keepV0, v + SAMPLE) }
  // then each side toward the desk
  if (!lay) {
    for (const u of steps(u0, keepU0)) { if (steps(v0, v1).some(v => over(u, v))) u0 = Math.min(keepU0, u + SAMPLE) }
    for (const u of steps(u1, keepU1)) { if (steps(v0, v1).some(v => over(u, v))) u1 = Math.max(keepU1, u - SAMPLE) }
  }
  // still buried at its smallest (no shift found room): the top rises to clear the highest ground under it
  let hi = -Infinity, lo = Infinity
  for (const u of steps(u0, u1)) for (const v of steps(v0, v1)) { const g = ground(u, v); hi = Math.max(hi, g); lo = Math.min(lo, g) }
  // the RAMP: out from the pad's front edge at RAMP_GRADE until it meets the ground (none when the edge is a small step)
  const uMid = du
  const rampFor = (t: number) => {
    if (t - ground(uMid, v1 + 0.3) <= 0.35) return 0
    let r = 0.5
    for (; r < MAX_RAMP; r += 0.25) if (t - RAMP_GRADE * r <= ground(uMid, v1 + r)) break
    return r
  }
  let sunk = false
  if (hi > top + BURY_TOL) {
    const raised = hi - BURY_TOL + 0.05
    // s6 (prod 12-06: the Water School's ramp ran 20 m out over the lake, the Co.'s 12.75 m across a road): a raised top whose
    // ramp would run past RAMP_CAP means the front is not the way in (a shore, a terrace): the top stays at the door step and the
    // hill shows through the slab behind the desk (SUNK, like the plan's buried houses), so the walk in stays level
    if (rampFor(raised) <= RAMP_CAP) top = raised; else sunk = true
  }
  // a ramp past RAMP_CAP is no way in (s6: the Water School's ran 18.75 m out into the lake): no ramp; the walker comes in
  // from a side (approachOf) as it did to the old house
  let ramp = rampFor(top)
  if (ramp > RAMP_CAP) ramp = 0
  if (ramp) for (const u of steps(u0, u1)) for (let r = 0; r <= ramp; r += 0.5) lo = Math.min(lo, ground(u, v1 + r))
  const foot = Math.min(lo, gDoor) - SKIRT_SINK
  const Fr = { ...F, kind, yaw: b.yaw, u0, u1, v0, v1, top, foot, ramp, rampTo: top - RAMP_GRADE * ramp, sunk, at: { ...at, y: top }, shift: sv }
  const solids: OBox[] = []
  let office: Building | undefined
  if (kind === 'desk') solids.push(box(F, du, deskV, DESK_W / 2, DESK_D / 2, top - 0.1, top + DESK_H))
  else if (kind === 'bar') {
    const w = Math.min(BAR_W, u1 - u0 - 1)
    solids.push(box(F, du, deskV, w / 2, DESK_D / 2, top - 0.1, top + DESK_H))
    solids.push(box(F, du, deskV - DESK_D / 2 - 1.1 - SHELF_D / 2, w / 2, SHELF_D / 2, top - 0.1, top + SHELF_H))
  } else {
    // the office: its facade on the old facade line, its door (doorU of its own width) on the same step
    const w = Math.min(OFFICE_W, b.w), dd = Math.min(OFFICE_D, b.d)
    const uc = du - doorU(w), vc = front - dd / 2
    const [ox, oz] = toW(F, uc, vc)
    office = { ...b, x: ox, z: oz, w, d: dd, floors: 1, y0: foot, y1: top - 0.25 }
    solids.push(box(F, uc, vc, w / 2, dd / 2, top - 0.1, top + OFFICE_H + 0.6))
  }
  const P: Foundation = { ...Fr, solids, ...(office ? { office } : {}), approach: { dx: F.fx, dz: F.fz, from: 3 + ramp, worst: 0 } }
  P.approach = approachOf(P, heightAt)
  return P
}

/** the walker's ground along a walk in to the step: from `from` m out along (dx, dz), in 0.25 m strides; the worst step up */
export function walkInStep(P: Foundation, heightAt: (x: number, z: number) => number, dx: number, dz: number, from: number): number {
  let prev = heightAt(P.at.x + dx * from, P.at.z + dz * from), worst = 0
  for (let s = from; s >= 0; s -= 0.25) {
    const x = P.at.x + dx * s, z = P.at.z + dz * s, g = Math.max(heightAt(x, z), padGround(P, x, z))
    worst = Math.max(worst, g - prev); prev = g
  }
  return worst
}
/** the walk in (s6): straight out from the front (up its ramp) when that is easy (no 0.25 m stride rises over FRONT_EASY), else the easiest of it and along the
 *  street from a side, as the walker came to the old house (a door over a shore or a terrace) */
export const WALK_STEP = 0.5, FRONT_EASY = 0.25
export function approachOf(P: Foundation, heightAt: (x: number, z: number) => number): Foundation['approach'] {
  const du = (P.at.x - P.x) * P.ex + (P.at.z - P.z) * P.ez
  const cands = [{ dx: P.fx, dz: P.fz, from: 3 + P.ramp }, { dx: P.ex, dz: P.ez, from: P.u1 - du + 3 }, { dx: -P.ex, dz: -P.ez, from: du - P.u0 + 3 }]
    .map(c => ({ ...c, worst: walkInStep(P, heightAt, c.dx, c.dz, c.from) }))
  // the front when it is an easy walk (a stride rises at most FRONT_EASY: a ramp, a gentle street); else the easiest of the three
  return cands[0].worst <= FRONT_EASY ? cands[0] : cands.reduce((a, c) => (c.worst < a.worst ? c : a))
}

/** the walker's ground on the pad (its top) and up its ramp; -Infinity off it */
export function padGround(P: Foundation, x: number, z: number): number {
  const dx = x - P.x, dz = z - P.z, u = dx * P.ex + dz * P.ez, v = dx * P.fx + dz * P.fz
  if (u < P.u0 || u > P.u1) return -Infinity
  if (v >= P.v0 && v <= P.v1) return P.top
  if (P.ramp > 0 && v > P.v1 && v <= P.v1 + P.ramp) return P.top - RAMP_GRADE * (v - P.v1) - 0.02
  return -Infinity
}

/** the pad's four corners in the world (for the check: no float, no bury) */
export function padCorners(P: Foundation): [number, number][] {
  return [[P.u0, P.v0], [P.u1, P.v0], [P.u1, P.v1], [P.u0, P.v1]].map(([u, v]) => toW(P, u, v))
}
/** the pad slab as a box (top to skirt foot) */
export const padBox = (P: Foundation): OBox => box(P, (P.u0 + P.u1) / 2, (P.v0 + P.v1) / 2, (P.u1 - P.u0) / 2, (P.v1 - P.v0) / 2, P.foot, P.top)

const cache = new WeakMap<Building, Foundation | null>()
/** M486: the pad laid on its leveled ground (world/nyx-ground.ts levelPadsOnce) is the one foundationCached returns */
export function primeFoundation(b: Building, f: Foundation | null) { cache.set(b, f) }
/** foundationOf, once per stand-in building (the door's b is stable per region: doors.ts caches it) */
export function foundationCached(d: Parameters<typeof foundationOf>[0], heightAt: (x: number, z: number) => number): Foundation | null {
  if (cache.has(d.b)) return cache.get(d.b)!
  const f = foundationOf(d, heightAt)
  cache.set(d.b, f)
  return f
}
/** THE door step the game uses (M448, 12-07): the foundation's step when pads are on (moved out from a hill by `shift`), else the
 *  plan step. MarketView draws, reaches AND measures the walk-off from this one point: the walk-off once read the plan step while
 *  the Mug's desk stood 7 m+ out, so its panel closed the moment it opened. */
export function doorStep(d: Parameters<typeof foundationOf>[0], heightAt: (x: number, z: number) => number, pads: boolean): { x: number; y: number; z: number } {
  return (pads ? foundationCached(d, heightAt)?.at : null) ?? d.at
}
