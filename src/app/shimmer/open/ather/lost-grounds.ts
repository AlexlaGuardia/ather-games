// ── BETA M384 s1: THE LOST GROUNDS (abandoned carnival sites across the Wilds; ?lostgrounds=1 until Alex sees it) ─────────────────
// Alex picked B (5 lost grounds, design docs/looks/m384-abandoned-2026-12-03/design.md, sprites-M384abandoned 37794b7c).
// CANON (Magii RULED athernyx 1a7e0d8): built by the Moglin cities' builders in their greedy days (metal + mana cells), left when
// the Silt thinned; the troupe knows them as a warning; mood SPENT, not haunted; they share the cities' fate, so they are
// GENERATED PER SEASON (not purge-proof): placed by the season seed with the design's spot rules, never hard-coded. A stopped
// clock is OK; a keeper's mana briefly wakes a dead cell (the mechanic is ours); Hollows nest in them.
// Names for the sites and the relic are OPEN with Alex: the UI says "Lost ground N" (UNSIGNED placeholder, slot for @lark).
//
// The spot rules (design §1, on the real Wilds data): a site sits at the CENTRE of one 200 m zone square of a wild zone
// (meadows / arid / thicket / springs; never trails, never caverns), inside the land rim by >= 250 m, >= 220 m off every path,
// >= 450 m from every settlement, >= 550 m from Lingston's Green, >= 800 m from Greg's waymark and from any city (M360).
// Five picks spread by farthest-point sampling; the SEASON picks the first one, so each season lays them out afresh.
// The two farthest from Lingston hold a Hollow nest.
//
// ★ PURE (no three, no react). The parts ARE the collision (terrain-world Box) and the render (lost-grounds-view.tsx).

import type { Box, Shape } from '../terrain-world'

export const LOST_N = 5, LOST_NESTS = 2
export const LOST_RULES = { sq: 200, rimIn: 250, trail: 220, settlement: 450, lingston: 550, greg: 800, city: 800 } as const
export const LOST_WILD: readonly string[] = ['meadows', 'arid', 'thicket', 'springs']
/** the ride ruin each ground is told apart by (design §2 B), in pick order */
export const LOST_RIDES = ['wheel', 'spinner', 'bigtop', 'dash', 'bell'] as const
export type LostRide = typeof LOST_RIDES[number]
/** UNSIGNED placeholder (names are open with Alex; @lark owes the label) */
export const lostGroundLabel = (n: number) => `Lost ground ${n}`
/** the wake: a keeper's mana into the dead hub cell turns the ride for WAKE_S, then it goes dark again. No reward. */
export const WAKE_S = 20, WAKE_MANA = 10, WAKE_TURN = 0.55 /* rad/s at full turn */, WAKE_R = 7
export const NEST_R = 16, NEST_RAISE_R = 90, NEST_LET_GO_R = 220, NEST_N = 5

export interface LostIndexNode { i: number; j: number; zone?: string }
export interface LostInputs {
  tiles: readonly { tx: number; ty: number; nodes: readonly LostIndexNode[] }[]
  paths: readonly { pts: readonly (readonly (number | undefined)[])[] }[]
  settlements: readonly { x: number; z: number }[]
  /** flat [x0, z0, x1, z1, ...] (wilds-rim.ts WILDS_RIM) */
  rim: readonly number[]
  lingston: { x: number; z: number }
  greg: { x: number; z: number }
  cities?: readonly { x: number; z: number }[]
}
export interface LostSpot { x: number; z: number; zone: string }
export interface LostGround extends LostSpot { id: string; n: number; ride: LostRide; nest: boolean; clock: boolean }

const dseg = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => {
  const vx = bx - ax, vz = bz - az, L = vx * vx + vz * vz
  const t = L === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / L))
  return Math.hypot(px - ax - t * vx, pz - az - t * vz)
}
export function inRim(rim: readonly number[], x: number, z: number): boolean {
  let c = false; const n = rim.length / 2
  for (let k = 0, j = n - 1; k < n; j = k++) {
    const x1 = rim[j * 2], z1 = rim[j * 2 + 1], x2 = rim[k * 2], z2 = rim[k * 2 + 1]
    if ((z1 > z) !== (z2 > z) && x < x1 + (z - z1) * (x2 - x1) / (z2 - z1)) c = !c
  }
  return c
}
export function rimDist(rim: readonly number[], x: number, z: number): number {
  let d = Infinity; const n = rim.length / 2
  for (let k = 0, j = n - 1; k < n; j = k++) d = Math.min(d, dseg(x, z, rim[j * 2], rim[j * 2 + 1], rim[k * 2], rim[k * 2 + 1]))
  return d
}
const pathDist = (paths: LostInputs['paths'], x: number, z: number) => {
  let d = Infinity
  for (const p of paths) for (let k = 1; k < p.pts.length; k++) d = Math.min(d, dseg(x, z, p.pts[k - 1][0]!, p.pts[k - 1][1]!, p.pts[k][0]!, p.pts[k][1]!))
  return d
}

/** Every zone-square centre the spot rules allow (design §1). */
export function lostCandidates(I: LostInputs): LostSpot[] {
  const R = LOST_RULES, out: LostSpot[] = []
  for (const t of I.tiles) for (const n of t.nodes) {
    const zone = n.zone ?? 'meadows'
    if (!LOST_WILD.includes(zone)) continue
    const x = (t.tx * 5 + n.i - 2) * R.sq, z = (t.ty * 5 + n.j - 2) * R.sq
    if (!inRim(I.rim, x, z) || rimDist(I.rim, x, z) < R.rimIn) continue
    if (Math.hypot(x - I.lingston.x, z - I.lingston.z) < R.lingston || Math.hypot(x - I.greg.x, z - I.greg.z) < R.greg) continue
    if ((I.cities ?? []).some(c => Math.hypot(x - c.x, z - c.z) < R.city)) continue
    if (I.settlements.some(s => Math.hypot(x - s.x, z - s.z) < R.settlement)) continue
    if (pathDist(I.paths, x, z) < R.trail) continue
    out.push({ x, z, zone })
  }
  return out.sort((a, b) => a.x - b.x || a.z - b.z)   // a stable order, whatever order the index lists them in
}

/** a season's 32-bit hash (FNV-1a over the words), the first pick's index */
export function seasonHash(season: number): number {
  let h = 0x811c9dc5
  for (const ch of `lost-grounds:${season}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0 }
  return h >>> 0
}

/** THE SEASON'S FIVE: the season picks the first spot, the rest spread by farthest-point sampling; the 2 farthest from Lingston nest. */
export function pickLostGrounds(season: number, I: LostInputs): LostGround[] {
  const C = lostCandidates(I)
  if (!C.length) return []
  const pick: LostSpot[] = [C[seasonHash(season) % C.length]]
  while (pick.length < Math.min(LOST_N, C.length)) {
    let best: LostSpot | null = null, bd = -1
    for (const c of C) { const d = Math.min(...pick.map(p => Math.hypot(c.x - p.x, c.z - p.z))); if (d > bd) { bd = d; best = c } }
    pick.push(best!)
  }
  const far = [...pick].sort((a, b) => Math.hypot(b.x - I.lingston.x, b.z - I.lingston.z) - Math.hypot(a.x - I.lingston.x, a.z - I.lingston.z)).slice(0, LOST_NESTS)
  return pick.map((p, k) => ({ ...p, id: `lg${k + 1}`, n: k + 1, ride: LOST_RIDES[k], nest: far.includes(p), clock: LOST_RIDES[k] === 'bigtop' }))
}

// ── the ruin's parts ───────────────────────────────────────────────────────────────────────────────────────────────────────────
/** what a part is made of: the Lingston kit left to rot (rag canvas, grey troupe wood, dead grey cells; no gold kerb, no lamps) */
export type LostMat = 'wood' | 'rag' | 'rose' | 'metal' | 'cell' | 'seat' | 'clock'
export interface LostPart {
  /** centre, world metres */
  x: number; y: number; z: number
  /** size along the part's own axes */
  sx: number; sy: number; sz: number
  /** euler (XYZ) */
  rx: number; ry: number; rz: number
  mat: LostMat
  /** true = the part turns with the ride when the cell wakes (about the ride's hub axis) */
  turns?: boolean
  /** a cylinder rather than a box */
  round?: boolean
}
export interface LostRuin { site: LostGround; hub: { x: number; y: number; z: number }; parts: LostPart[]; solids: Box[] }

const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

/** One ground's ruin, seated on the land (`ground` = the walk height). Deterministic per season + site. */
export function buildLostRuin(season: number, g: LostGround, ground: (x: number, z: number) => number): LostRuin {
  const r = rng(seasonHash(season) ^ (g.n * 7919)), P: LostPart[] = []
  const gy = (x: number, z: number) => { const y = ground(x, z); return Number.isFinite(y) ? y : 0 }
  const hy = gy(g.x, g.z)
  const add = (dx: number, dz: number, lift: number, sx: number, sy: number, sz: number, mat: LostMat, o: Partial<LostPart> = {}) => {
    const x = g.x + dx, z = g.z + dz
    P.push({ x, y: (o.turns ? hy : gy(x, z)) + lift, z, sx, sy, sz, rx: 0, ry: 0, rz: 0, mat, ...o, ...(o.turns ? { y: hy + lift } : {}) })
  }
  // two old tent stake rings with rag canvas slumped between (every ground)
  for (const [cx, cz, rr] of [[-14, 10, 5], [13, -12, 4]] as const) {
    for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2 + r(); add(cx + Math.cos(a) * rr, cz + Math.sin(a) * rr, 0.45, 0.14, 0.9, 0.14, 'wood', { rz: (r() - 0.5) * 0.5 }) }
    add(cx, cz, 0.12, rr * 1.6, 0.18, rr * 1.4, r() < 0.5 ? 'rag' : 'rose', { ry: r() * 3, rx: (r() - 0.5) * 0.2 })
  }
  // a snapped pennant pole
  add(6, 14, 1.4, 0.18, 2.8, 0.18, 'wood', { rz: 0.35 })
  add(6.6, 14, 2.2, 0.9, 0.5, 0.04, 'rose', { rz: 1.1 })
  // the dead hub cell (the wake point) on its plinth: every ride is driven from one
  add(0, 0, 0.35, 1.6, 0.7, 1.6, 'metal')
  // the ride ruin
  if (g.ride === 'wheel') {   // the wheel toppled onto its side: the ring lies flat on the hub and turns flat; one A-frame leg still up
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; add(Math.cos(a) * 7, Math.sin(a) * 7, 0.95, 2.8, 0.25, 0.25, 'metal', { ry: -a + Math.PI / 2, turns: true }) }
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; add(Math.cos(a) * 3.5, Math.sin(a) * 3.5, 0.95, 7, 0.12, 0.12, 'metal', { ry: -a, turns: true }) }
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + 0.2; add(Math.cos(a) * 7.4, Math.sin(a) * 7.4, 0.6, 1.1, 0.7, 0.9, 'seat', { ry: -a, turns: true }) }
    add(9, -3, 3, 0.3, 6.4, 0.3, 'wood', { rz: 0.28 }); add(9.6, 1, 3, 0.3, 6.4, 0.3, 'wood', { rz: 0.28, rx: 0.3 })
  } else if (g.ride === 'spinner') {   // the spinner leaning off its post: canopy slid, arms + bowls turn with it, two bowls overturned
    add(0, 0, 2.6, 0.45, 4.6, 0.45, 'metal', { rz: 0.16, round: true })
    add(0.5, 0, 4.9, 8, 0.3, 8, 'rag', { rz: 0.16, turns: true, round: true })
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; add(Math.cos(a) * 2.6, Math.sin(a) * 2.6, 2.4, 5, 0.14, 0.14, 'metal', { ry: -a, turns: true }); add(Math.cos(a) * 5, Math.sin(a) * 5, 1.3, 1.4, 0.9, 1.4, 'seat', { turns: true, round: true }) }
    add(-8, 6, 0.4, 1.4, 0.8, 1.4, 'seat', { rx: 2.6, round: true }); add(7, 7, 0.4, 1.4, 0.8, 1.4, 'seat', { rx: 2.3, round: true })
  } else if (g.ride === 'bigtop') {   // the big top's ribs still up, the centre pole snapped, the canvas slumped into a low cone; the stopped clock
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; add(Math.cos(a) * 9, Math.sin(a) * 9, 2.6, 0.3, 5.2, 0.3, 'wood', { rz: Math.cos(a) * 0.12, rx: -Math.sin(a) * 0.12 }) }
    add(0, 0, 2.2, 0.5, 3.6, 0.5, 'wood', { round: true })
    add(2.4, 1, 0.35, 0.5, 0.5, 4.2, 'wood', { rx: Math.PI / 2, ry: 0.6, round: true })   // the snapped top, on the grass
    add(0, 0, 1.6, 15, 1.2, 15, 'rag', { turns: true, round: true })                       // the slumped canvas (the wake turns the old carousel ring under it)
    add(-4, -4, 0.3, 0.9, 0.6, 0.9, 'rose', { round: true })                                  // the puff finial, grey on the grass
    add(11, 0, 1.4, 0.2, 2.8, 0.2, 'wood'); add(11, 0, 3.1, 1.1, 1.1, 0.2, 'clock')           // THE STOPPED CLOCK on its post
  } else if (g.ride === 'dash') {   // the overgrown Dash course: hurdles in a line, a toppled start arch, a turnstile at the hub that turns
    for (let k = 0; k < 6; k++) { add(-16 + k * 6, 8, 0.55, 0.15, 1.1, 0.15, 'wood'); add(-16 + k * 6, 11, 0.55, 0.15, 1.1, 0.15, 'wood'); add(-16 + k * 6, 9.5, 1.0, 0.12, 0.15, 3, 'wood', { rx: k % 2 ? 0.4 : 0 }) }
    add(-18, -6, 0.3, 6, 0.35, 0.35, 'wood', { rz: 0.05 }); add(-18, -6, 0.6, 5, 0.6, 0.1, 'rag')
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI; add(0, 0, 1.6, 4, 0.16, 0.16, 'metal', { ry: a, turns: true }) }
    add(0, 0, 2.2, 0.5, 0.5, 0.5, 'rose', { turns: true })
  } else {   // the Smash bell pole with no bell: the yoke still on top (it turns), the striker sled toppled
    add(0, 0, 4.2, 0.4, 7.4, 0.4, 'metal', { round: true })
    add(0, 0, 7.9, 3, 0.25, 0.25, 'metal', { turns: true }); add(1.4, 0, 7.6, 0.2, 0.6, 0.2, 'metal', { turns: true }); add(-1.4, 0, 7.6, 0.2, 0.6, 0.2, 'metal', { turns: true })
    add(2.5, 1.5, 0.3, 2.2, 0.5, 0.9, 'wood', { ry: 0.7, rz: 0.2 })
    add(-3, 2, 0.15, 2.8, 0.3, 0.4, 'wood', { ry: 1.2 })   // the mallet, dropped
  }
  // the dead cell itself sits on the plinth (it glows while awake)
  add(0, 0, 1.05, 0.7, 0.7, 0.7, 'cell', { round: true })
  // COLLISION: every non-flat part that stands taller than a step (canvas on the grass is walked over), as its upright AABB
  const solids: Box[] = P.filter(p => p.mat !== 'rag' && p.mat !== 'rose' && p.sy > 0.5).map(p => {
    const tilt = Math.abs(p.rx) > 0.3 || Math.abs(p.rz) > 0.3, h = tilt ? Math.max(p.sx, p.sy, p.sz) / 2 : p.sy / 2
    const ax = tilt || p.ry ? Math.max(p.sx, p.sz, tilt ? p.sy : 0) / 2 : p.sx / 2, az = tilt || p.ry ? ax : p.sz / 2
    return { x0: p.x - ax, y0: p.y - h, z0: p.z - az, x1: p.x + ax, y1: p.y + h, z1: p.z + az }
  })
  return { site: g, hub: { x: g.x, y: hy, z: g.z }, parts: P, solids }
}

/** the walker's shape with every ruin's solids added (none = the shape as it was) */
export function withLostGrounds<S extends Shape>(shape: S, ruins: readonly LostRuin[] | null): S {
  if (!ruins?.length) return shape
  return { ...shape, solids(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
    const a = shape.solids(x0, y0, z0, x1, y1, z1)
    let b: Box[] | null = null
    for (const r of ruins) {
      if (r.hub.x + 30 < x0 || r.hub.x - 30 > x1 || r.hub.z + 30 < z0 || r.hub.z - 30 > z1) continue
      for (const q of r.solids) if (q.x1 >= x0 && q.x0 <= x1 && q.z1 >= z0 && q.z0 <= z1 && q.y1 >= y0 && q.y0 <= y1) (b ??= []).push(q)
    }
    return b ? [...a, ...b] : a
  } }
}

// ── the wake ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** a ground's ride: `angle` it has turned to so far, `t0` when its cell was last woken (s, any clock) */
export interface Wake { angle: number; t0: number | null }
/** the turn speed over a wake: eases up over 2 s, holds, eases down over the last 3 s; 0 outside [t0, t0 + WAKE_S] */
export function wakeSpeed(dt: number): number {
  if (dt < 0 || dt >= WAKE_S) return 0
  return WAKE_TURN * Math.min(1, dt / 2, (WAKE_S - dt) / 3)
}
/** the ride's angle at `now` (integrates wakeSpeed from the wake's last settled angle) */
export function wakeAngle(w: Wake, now: number): number {
  if (w.t0 === null) return w.angle
  const T = Math.max(0, Math.min(WAKE_S, now - w.t0))
  // closed form of the trapezoid: ramp up 2 s, hold, ramp down 3 s
  const up = Math.min(T, 2), hold = Math.max(0, Math.min(T, WAKE_S - 3) - 2), dn = Math.max(0, T - (WAKE_S - 3))
  return w.angle + WAKE_TURN * (up * up / 4 + hold + (dn * 3 - dn * dn / 2) / 3)
}
export const awake = (w: Wake | undefined, now: number) => !!w && w.t0 !== null && now - w.t0 >= 0 && now - w.t0 < WAKE_S
/** feed the cell: refused while it is already turning or without the mana; else the new wake (the old turn settled into angle) */
export function wakeRide(w: Wake | undefined, now: number, mana: number): { ok: true; wake: Wake; cost: number } | { ok: false; why: 'turning' | 'mana' } {
  if (awake(w, now)) return { ok: false, why: 'turning' }
  if (mana < WAKE_MANA) return { ok: false, why: 'mana' }
  return { ok: true, wake: { angle: w ? wakeAngle(w, now) : 0, t0: now }, cost: WAKE_MANA }
}
/** the ground whose hub cell is in reach */
export const lostAtHub = (gs: readonly LostGround[], x: number, z: number) => gs.find(g => Math.hypot(g.x - x, g.z - z) < WAKE_R) ?? null

// ── the nests ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** A nest raises its pack once per visit: when a keeper comes within NEST_RAISE_R, the nest is topped up to NEST_N round its
 *  centre; it raises again only after the keeper has gone NEST_LET_GO_R away. Returns the spots to raise a Hollow at. */
export function nestRaise(nests: readonly LostGround[], raised: Set<string>, feet: { x: number; z: number }, near: (x: number, z: number, r: number) => number, rnd: () => number): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = []
  for (const g of nests) {
    if (!g.nest) continue
    const d = Math.hypot(g.x - feet.x, g.z - feet.z)
    if (d > NEST_LET_GO_R) { raised.delete(g.id); continue }
    if (d > NEST_RAISE_R || raised.has(g.id)) continue
    raised.add(g.id)
    const want = Math.max(0, NEST_N - near(g.x, g.z, NEST_R))
    for (let k = 0; k < want; k++) { const a = rnd() * Math.PI * 2, rr = 5 + rnd() * (NEST_R - 6); out.push({ x: g.x + Math.cos(a) * rr, z: g.z + Math.sin(a) * rr }) }
  }
  return out
}

/** ?lostgrounds=1 (M384 s1): the five grounds, off by default until Alex sees them */
export const lostGroundsFromUrl = (search: string) => new URLSearchParams(search).get('lostgrounds') === '1'
