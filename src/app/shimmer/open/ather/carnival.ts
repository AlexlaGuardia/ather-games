// ── THE CARNIVAL IN LINGSTON (BETA M384 s1, world / Jin, 12-03; behind ?carnival=1) ─────────────────────────────────────────
// Canon: athernyx df89e8c (the Thistledown Fair stops roving and settles for good as a carnival inside Lingston; Benji keeps
// the ground, the free-Moglin troupe runs it, Clash / Dash / Smash included) + c4d30b9 (the wheel and the carousel are fine:
// troupe-built wood and cord turned by mana cells; the troupe runs the rides) + 9310c0c (the troupe runs the weekly specials).
// Layout = ALEX 12-03 (docs/looks/m384-2026-12-03/design.md › RE-PLAN B): PLOTS joined by paths to a CENTRE that holds the
// three default tents (CLASH, DASH, SMASH), plus RESERVED plots for the weekly special events (s1 = reserved and fenced as
// "coming"; no event logic yet). Dressing = look B GARDEN FAIR (Alex 11:4x): hedged plots, planter stalls, muted canvas,
// every plot gold-kerbed with lit corner lamps (the M383 kept tell).
// Frame = the ATC's (lingston.ts › atcWorld): +z = the Green's front, toward spawn. The trade side (hall, Benji's counter, the
// tower, the kit houses) stands BEHIND the Green (z < 0); the whole carnival stands in FRONT of it, past the road.
// Pure: no React, no three. The view (carnival-view.tsx), the page's E prompt, the tests and the check all read THIS file.
// Plots here are 4 m inside the design's B1 numbers where two of them overlapped (stalls / event plot 1, event 3 / event 2).
import { ATC, ATC_GREEN, ATC_HALF, toLocal, atcWorld } from './lingston'
import { CONTEST_LABEL, type Contest, type Network } from './network'
import { variantOf, type FairWeek } from './fair-events'

/** M384 s3 (Alex 12-09): the carnival + its weekly rotation are the DEFAULT for everyone and the roving Fair is retired;
 *  ?carnival=0 brings the old roving Fair back for debugging only (no carnival drawn). */
export const carnivalFromUrl = (search: string) => new URLSearchParams(search).get('carnival') !== '0'

/** the centre: a round packed-earth floor, gold kerb, 12 lit lamps on its rim; a lamp marks its heart */
export const CARNIVAL_HUB = { x: 0, z: 84, r: 34, lamps: 12 } as const
/** the three default tents in the centre: each R m round, OFF m from the heart, at its angle (deg: 0 = +x, 90 = +z, the far side).
 *  CLASH toward the gate on the left, DASH on the right, SMASH on the far side (the design's B1). The tint is the roof's canvas. */
export const CARNIVAL_TENT_R = 8.5, CARNIVAL_TENT_OFF = 20
export const CARNIVAL_TENTS: readonly { contest: Contest; deg: number; tint: string }[] = [
  { contest: 'clash', deg: 210, tint: '#5f7a92' },
  { contest: 'dash', deg: 330, tint: '#b8874f' },
  { contest: 'smash', deg: 90, tint: '#86699a' },
]
/** the gate: a lantern arch on the entry path, past the road, between the Green's front and the centre */
export const CARNIVAL_GATE = { x: 0, z: 36, w: 10 } as const
/** path width (the spokes) */
export const SPOKE_W = 4

export type PlotKind = 'ride' | 'event' | 'stalls' | 'camp'
export interface CarnivalPlot { id: string; kind: PlotKind; x: number; z: number; w: number; d: number; /** a weekly special-event plot (s1: fenced "coming") */ reserved: boolean; ride?: 'wheel' | 'carousel' }
/** the fair grounds = plots joined to the centre (design B1; rides per Magii c4d30b9). Axis-aligned in the ATC frame. */
export const CARNIVAL_PLOTS: readonly CarnivalPlot[] = [
  { id: 'ride-1', kind: 'ride', ride: 'wheel', x: -72, z: 50, w: 32, d: 32, reserved: false },
  { id: 'ride-2', kind: 'ride', ride: 'carousel', x: 72, z: 50, w: 32, d: 32, reserved: false },
  { id: 'event-1', kind: 'event', x: -110, z: 92, w: 48, d: 48, reserved: true },
  { id: 'event-2', kind: 'event', x: 110, z: 92, w: 48, d: 48, reserved: true },
  { id: 'event-3', kind: 'event', x: 66, z: 130, w: 36, d: 36, reserved: true },
  { id: 'stalls', kind: 'stalls', x: -66, z: 130, w: 36, d: 36, reserved: false },
  { id: 'camp', kind: 'camp', x: 0, z: 138, w: 20, d: 20, reserved: false },
]

/** a tent's centre and its door (on the side facing the heart) in the ATC frame */
export function carnivalTentsLocal() {
  return CARNIVAL_TENTS.map(t => {
    const a = (t.deg * Math.PI) / 180, ux = Math.cos(a), uz = Math.sin(a)
    const x = CARNIVAL_HUB.x + ux * CARNIVAL_TENT_OFF, z = CARNIVAL_HUB.z + uz * CARNIVAL_TENT_OFF
    return { ...t, label: CONTEST_LABEL[t.contest], x, z, door: { x: x - ux * (CARNIVAL_TENT_R + 1), z: z - uz * (CARNIVAL_TENT_R + 1) }, /** yaw that turns local +z to face the heart */ yaw: Math.atan2(-ux, -uz) }
  })
}

type P = { x: number; z: number }
/** where the ray from a to b first enters the axis-aligned rect (slab method); null = it misses */
function rayEnter(a: P, b: P, r: { x: number; z: number; w: number; d: number }): P | null {
  const dx = b.x - a.x, dz = b.z - a.z
  let t0 = 0, t1 = 1
  for (const [o, d, lo, hi] of [[a.x, dx, r.x - r.w / 2, r.x + r.w / 2], [a.z, dz, r.z - r.d / 2, r.z + r.d / 2]] as const) {
    if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return null; continue }
    let u = (lo - o) / d, v = (hi - o) / d; if (u > v) [u, v] = [v, u]
    t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return null
  }
  return { x: a.x + dx * t0, z: a.z + dz * t0 }
}
export interface Spoke { plot: string; from: P; to: P }
/** the paths: one from the hub's rim to each plot's edge (on the line from the heart to the plot's middle), and the entry path
 *  from the Green's kerb through the gate to the hub's rim */
export function carnivalSpokes(): Spoke[] {
  const h = CARNIVAL_HUB
  const out: Spoke[] = CARNIVAL_PLOTS.map(p => {
    const L = Math.hypot(p.x - h.x, p.z - h.z), ux = (p.x - h.x) / L, uz = (p.z - h.z) / L
    const from = { x: h.x + ux * h.r, z: h.z + uz * h.r }
    return { plot: p.id, from, to: rayEnter(from, p, p) ?? { x: p.x, z: p.z } }
  })
  out.push({ plot: 'gate', from: { x: 0, z: ATC_GREEN.kerbR }, to: { x: h.x, z: h.z - h.r } })
  return out
}

/** the ATC-frame footprints the trade side stands on (lingston.ts: the market square SQUARE_BACK behind the Green, its hall,
 *  Benji's counter, the tower, the kit houses) all lie at z < -(SQUARE_BACK - SQUARE_HALF) = -13; the Green's kerb is r 11 at
 *  the origin. So: every carnival footprint must lie wholly at z > the Green's kerb (+ a margin), inside the 300 m square. */
export const CARNIVAL_FRONT = ATC_GREEN.kerbR + 6
/** what is wrong with the plan (empty = good): plots overlapping each other or the hub, a tent leaving the hub, a footprint
 *  behind the Green's front (the trade side / Benji's counter / the Green) or past the square's edge, a plot with no path */
export function carnivalClashes(plots: readonly CarnivalPlot[] = CARNIVAL_PLOTS): string[] {
  const bad: string[] = [], h = CARNIVAL_HUB, EDGE = ATC_HALF - 2
  const box = (p: CarnivalPlot) => ({ x0: p.x - p.w / 2, x1: p.x + p.w / 2, z0: p.z - p.d / 2, z1: p.z + p.d / 2 })
  plots.forEach((p, i) => {
    const b = box(p)
    for (const q of plots.slice(i + 1)) { const c = box(q); if (b.x0 < c.x1 && c.x0 < b.x1 && b.z0 < c.z1 && c.z0 < b.z1) bad.push(`${p.id} overlaps ${q.id}`) }
    const nx = Math.max(b.x0, Math.min(h.x, b.x1)), nz = Math.max(b.z0, Math.min(h.z, b.z1))
    if (Math.hypot(nx - h.x, nz - h.z) < h.r + 2) bad.push(`${p.id} overlaps the hub`)
    if (b.z0 < CARNIVAL_FRONT) bad.push(`${p.id} reaches behind the Green's front (z ${b.z0})`)
    if (b.x0 < -EDGE || b.x1 > EDGE || b.z1 > EDGE) bad.push(`${p.id} leaves the square`)
  })
  if (h.z - h.r < CARNIVAL_FRONT) bad.push('the hub reaches behind the Green\'s front')
  if (CARNIVAL_GATE.z - 2 < CARNIVAL_FRONT) bad.push('the gate stands behind the Green\'s front')
  for (const t of carnivalTentsLocal()) if (Math.hypot(t.x - h.x, t.z - h.z) + CARNIVAL_TENT_R > h.r - 1) bad.push(`the ${t.contest} tent leaves the hub`)
  const tl = carnivalTentsLocal()
  tl.forEach((a, i) => tl.slice(i + 1).forEach(b => { if (Math.hypot(a.x - b.x, a.z - b.z) < CARNIVAL_TENT_R * 2 + 2) bad.push(`${a.contest} and ${b.contest} tents touch`) }))
  const spokes = carnivalSpokes()
  for (const p of plots) {
    const s = spokes.find(k => k.plot === p.id)
    if (!s) { bad.push(`${p.id} has no path`); continue }
    const b = box(p), onEdge = Math.min(Math.abs(s.to.x - b.x0), Math.abs(s.to.x - b.x1), Math.abs(s.to.z - b.z0), Math.abs(s.to.z - b.z1)) < 0.01
    if (Math.abs(Math.hypot(s.from.x - h.x, s.from.z - h.z) - h.r) > 0.01 || !onEdge) bad.push(`${p.id}'s path does not join the hub to the plot`)
  }
  return bad
}

/** the carnival's ground, for the tree clearing (no tree on a plot, the hub, a path or the gate): world (x, z) → on it */
export function onCarnivalGround(wx: number, wz: number, margin = 3): boolean {
  const p = toLocal(wx, wz, ATC), h = CARNIVAL_HUB
  if (p.z < CARNIVAL_FRONT - 8 || Math.abs(p.x) > ATC_HALF || p.z > ATC_HALF) return false
  if (Math.hypot(p.x - h.x, p.z - h.z) < h.r + margin) return true
  for (const q of CARNIVAL_PLOTS) if (Math.abs(p.x - q.x) < q.w / 2 + margin && Math.abs(p.z - q.z) < q.d / 2 + margin) return true
  for (const s of carnivalSpokes()) {
    const dx = s.to.x - s.from.x, dz = s.to.z - s.from.z, L2 = dx * dx + dz * dz
    const t = Math.max(0, Math.min(1, ((p.x - s.from.x) * dx + (p.z - s.from.z) * dz) / L2))
    if (Math.hypot(p.x - s.from.x - dx * t, p.z - s.from.z - dz * t) < SPOKE_W / 2 + margin) return true
  }
  return false
}

/** the tent whose door a keeper at world (wx, wz) stands at (E opens its contest), or null */
export const CARNIVAL_DOOR_R = 4.5
export function carnivalTentAt(wx: number, wz: number): Contest | null {
  const p = toLocal(wx, wz, ATC)
  for (const t of carnivalTentsLocal()) if (Math.hypot(p.x - t.door.x, p.z - t.door.z) < CARNIVAL_DOOR_R) return t.contest
  return null
}
/** M384 s2: THE ROVING FAIR RETIRES under the flag (Alex 12-08; Magii df89e8c: the Fair stops roving). The season's tents
 *  scattered across the Wilds (network.ts tentsOf: the bake's `tents` / the lone `fair`, the owner's pitched tents) are taken
 *  out of the network the page holds, so nothing draws, pins, clears ground for, greets at or opens a roving tent. The bake,
 *  pickTents / pitchOwnerTents and the BigTop view stay in the code (deleting them is Alex's call); the default URL keeps them. */
export const withoutRovingFair = (n: Network): Network => ({ ...n, fair: null, tents: [] })

/** a reserved plot's board: 4 m in from where its path enters, 2.5 m aside (ATC frame) and its yaw (faces the path) */
export function eventBoardSpot(p: CarnivalPlot) {
  const s = carnivalSpokes().find(k => k.plot === p.id)!, L = Math.hypot(p.x - s.to.x, p.z - s.to.z)
  return { x: s.to.x + (p.x - s.to.x) * (4 / L) + 2.5, z: s.to.z + (p.z - s.to.z) * (4 / L), yaw: Math.atan2(s.to.x - p.x, s.to.z - p.z) }
}
/** the reserved plot whose board a keeper at world (wx, wz) stands at (E reads it), or null */
export const EVENT_BOARD_R = 3.5
export function carnivalEventAt(wx: number, wz: number): string | null {
  const q = toLocal(wx, wz, ATC)
  for (const p of CARNIVAL_PLOTS) if (p.reserved) { const b = eventBoardSpot(p); if (Math.hypot(q.x - b.x, q.z - b.z) < EVENT_BOARD_R) return p.id }
  return null
}
/** the map's ONE Fair mark: the centre, in world */
export const carnivalCentre = () => atcWorld(CARNIVAL_HUB.x, CARNIVAL_HUB.z)

// ── the dressing as data (look B, Garden Fair): primitives in the ATC frame, y up from the ground under each part ────────────
export type CMat = 'earth' | 'path' | 'gold' | 'hedge' | 'wood' | 'canvas' | 'stone' | 'crop' | 'board' | 'picket' | 'crate' | 'tarp' | 'glow' | 'cell' | string
export interface CPart { shape: 'box' | 'cyl' | 'cone'; x: number; y: number; z: number; sx: number; sy: number; sz: number; ry?: number; rx?: number; rz?: number; mat: CMat }
const B = (x: number, y: number, z: number, sx: number, sy: number, sz: number, mat: CMat, ry = 0): CPart => ({ shape: 'box', x, y, z, sx, sy, sz, ry, mat })
const C = (x: number, y: number, z: number, r: number, h: number, mat: CMat, shape: 'cyl' | 'cone' = 'cyl'): CPart => ({ shape, x, y, z, sx: r * 2, sy: h, sz: r * 2, mat })
/** a lit lamp: a post and its glow */
const lamp = (x: number, z: number, h = 2.2): CPart[] => [C(x, h / 2, z, 0.1, h, 'wood'), B(x, h + 0.1, z, 0.36, 0.36, 0.36, 'glow')]
/** a straight run between two points (a kerb, a hedge, a path) */
function run(a: P, b: P, w: number, h: number, y: number, mat: CMat): CPart {
  const L = Math.hypot(b.x - a.x, b.z - a.z)
  return { shape: 'box', x: (a.x + b.x) / 2, y, z: (a.z + b.z) / 2, sx: w, sy: h, sz: L, ry: Math.atan2(b.x - a.x, b.z - a.z), mat }
}

/** one plot's edge: the gold kerb all round, lamps at the corners, and (hedge / picket) its fence, gapped where its path enters */
function plotEdge(p: CarnivalPlot, gate: P | null): CPart[] {
  const out: CPart[] = [], x0 = p.x - p.w / 2, x1 = p.x + p.w / 2, z0 = p.z - p.d / 2, z1 = p.z + p.d / 2
  const corners: P[] = [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }]
  const fence: CMat = p.reserved ? 'picket' : 'hedge', GAP = 3.5, IN = 1.2
  for (let k = 0; k < 4; k++) {
    const a = corners[k], b = corners[(k + 1) % 4]
    out.push(run(a, b, 0.35, 0.22, 0.11, 'gold'))
    out.push(...lamp(a.x, a.z))
    // the fence 1.2 m inside the kerb
    const ia = { x: a.x + Math.sign(p.x - a.x) * IN, z: a.z + Math.sign(p.z - a.z) * IN }, ib = { x: b.x + Math.sign(p.x - b.x) * IN, z: b.z + Math.sign(p.z - b.z) * IN }
    const L = Math.hypot(ib.x - ia.x, ib.z - ia.z), ux = (ib.x - ia.x) / L, uz = (ib.z - ia.z) / L
    // the entry point on this side (if the path meets it): split the fence round it
    const on = gate && Math.abs((gate.x - a.x) * uz - (gate.z - a.z) * ux) < 0.05 ? (gate.x - ia.x) * ux + (gate.z - ia.z) * uz : null
    const segs: [number, number][] = on === null ? [[0, L]] : [[0, on - GAP], [on + GAP, L]]
    for (const [s0, s1] of segs) {
      if (s1 - s0 < 0.5) continue
      const sa = { x: ia.x + ux * s0, z: ia.z + uz * s0 }, sb = { x: ia.x + ux * s1, z: ia.z + uz * s1 }
      if (fence === 'hedge') out.push(run(sa, sb, 0.9, 0.95, 0.475, 'hedge'))
      else { out.push(run(sa, sb, 0.08, 0.08, 0.7, 'picket')); for (let t = s0; t <= s1 + 1e-6; t += 2.5) out.push(B(ia.x + ux * t, 0.45, ia.z + uz * t, 0.12, 0.9, 0.12, 'picket')) }
    }
  }
  return out
}

/** the fixed ground + the still dressing (everything but the two turning rides) */
export function carnivalParts(week?: Pick<FairWeek, 'live'>): CPart[] {
  const out: CPart[] = [], h = CARNIVAL_HUB, spokes = carnivalSpokes()
  // the centre: floor, gold kerb (a ring of short runs), rim lamps, the heart's lamp
  out.push(C(h.x, 0.06, h.z, h.r, 0.12, 'earth'))
  const SEG = 48
  for (let k = 0; k < SEG; k++) {
    const a0 = (k / SEG) * Math.PI * 2, a1 = ((k + 1) / SEG) * Math.PI * 2
    out.push(run({ x: h.x + Math.cos(a0) * h.r, z: h.z + Math.sin(a0) * h.r }, { x: h.x + Math.cos(a1) * h.r, z: h.z + Math.sin(a1) * h.r }, 0.4, 0.24, 0.12, 'gold'))
  }
  for (let k = 0; k < h.lamps; k++) { const a = ((k + 0.5) / h.lamps) * Math.PI * 2; out.push(...lamp(h.x + Math.cos(a) * (h.r - 1.2), h.z + Math.sin(a) * (h.r - 1.2), 2.6)) }
  out.push(...lamp(h.x, h.z, 3.4))
  // the paths
  for (const s of spokes) out.push(run(s.from, s.to, SPOKE_W, 0.1, 0.05, 'path'))
  // the gate: two gold posts, a lintel, two lamps on top
  const g = CARNIVAL_GATE
  for (const sx of [-1, 1]) { out.push(B(g.x + (sx * g.w) / 2, 2.4, g.z, 0.5, 4.8, 0.5, 'gold')); out.push(B(g.x + (sx * g.w) / 2, 5.1, g.z, 0.4, 0.4, 0.4, 'glow')) }
  out.push(B(g.x, 4.6, g.z, g.w + 0.8, 0.5, 0.6, 'gold'), B(g.x, 4.0, g.z, g.w - 0.6, 0.9, 0.12, 'canvas'))
  // the three tents (wall + roof + pole + the mana-lit finial): their roofs in the contest's muted canvas
  for (const t of carnivalTentsLocal()) {
    out.push(C(t.x, 1.6, t.z, CARNIVAL_TENT_R, 3.2, 'canvas'), C(t.x, 3.2 + 2.3, t.z, CARNIVAL_TENT_R + 0.6, 4.6, `tint:${t.tint}`, 'cone'))
    out.push(C(t.x, 4.5, t.z, 0.18, 9, 'wood'), B(t.x, 9.2, t.z, 0.5, 0.5, 0.5, 'glow'))
    // the door: a dark flap on the side facing the heart, framed in wood
    const ux = Math.cos((t.deg * Math.PI) / 180), uz = Math.sin((t.deg * Math.PI) / 180)
    out.push(B(t.x - ux * (CARNIVAL_TENT_R - 0.05), 1.25, t.z - uz * (CARNIVAL_TENT_R - 0.05), 2.4, 2.5, 0.3, 'board', Math.atan2(ux, uz)))
  }
  // the plots: kerb, corner lamps, hedge or picket, and their own dressing
  for (const p of CARNIVAL_PLOTS) {
    const s = spokes.find(k => k.plot === p.id)!
    out.push(...plotEdge(p, s.to))
    if (p.kind === 'stalls' || p.kind === 'camp') out.push(B(p.x, 0.05, p.z, p.w - 3, 0.1, p.d - 3, 'earth'))
    if (p.kind === 'stalls') {   // 4 planter stalls (look B: stone beds with crops under a green and cream awning)
      for (const [dx, dz] of [[-8, -7], [8, -7], [-8, 7], [8, 7]]) {
        const x = p.x + dx, z = p.z + dz
        out.push(B(x, 0.35, z, 6, 0.7, 2, 'stone'))
        for (let k = -2; k <= 2; k++) out.push(B(x + k * 1.1, 0.85, z, 0.7, 0.4, 1.2, 'crop'))
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(C(x + sx * 2.8, 1.3, z + sz * 1.4, 0.08, 2.6, 'wood'))
        out.push({ ...B(x, 2.7, z, 6.4, 0.12, 3.6, (dx < 0) === (dz < 0) ? 'awning' : 'canvas'), rx: 0.12 })
      }
    }
    if (p.kind === 'camp') {   // the keeper camp: benches + three blank boards (the season tops; this week's event board)
      for (const dx of [-5, 0, 5]) { out.push(B(p.x + dx, 1.6, p.z + 4, 3.2, 2, 0.15, 'board'), B(p.x + dx - 1.4, 0.9, p.z + 4.1, 0.15, 1.8, 0.15, 'wood'), B(p.x + dx + 1.4, 0.9, p.z + 4.1, 0.15, 1.8, 0.15, 'wood')) }
      for (const dx of [-5, 5]) out.push(B(p.x + dx, 0.45, p.z - 3, 3, 0.15, 0.7, 'wood'), B(p.x + dx, 0.2, p.z - 3, 2.6, 0.4, 0.15, 'wood'))
    }
    if (p.kind === 'event') {   // the board at the entry; "coming" (s1) = covered crates; LIVE this week (s2) = a banner arch in the
      const b = eventBoardSpot(p)   // variant's canvas over the path's mouth + a pennant cord round the plot, no crates
      out.push(B(b.x, 1.5, b.z, 2.4, 1.6, 0.15, 'board', b.yaw), B(b.x, 0.6, b.z, 0.15, 1.2, 0.15, 'wood'))
      const live = week?.live.find(l => l.plot === p.id)
      if (!live) for (const [dx, dz, sz] of [[-3, 2, 1.4], [-1.2, 3.4, 1.1], [1.8, 2.6, 1.6]] as const) out.push(B(p.x + dx, sz / 2, p.z + dz, sz, sz, sz, 'crate'), B(p.x + dx, sz + 0.04, p.z + dz, sz + 0.2, 0.08, sz + 0.2, 'tarp'))
      else {
        const tint = `tint:${variantOf(live.variant).tint}`, ux = Math.sin(b.yaw), uz = Math.cos(b.yaw)   // across the path = (uz, -ux)
        for (const sd of [-1, 1]) { const x = s.to.x + uz * sd * 3.2, z = s.to.z - ux * sd * 3.2; out.push(B(x, 2.3, z, 0.4, 4.6, 0.4, 'gold'), B(x, 4.85, z, 0.36, 0.36, 0.36, 'glow')) }
        out.push(B(s.to.x, 4.4, s.to.z, 7.2, 0.45, 0.5, 'gold', b.yaw + Math.PI / 2), B(s.to.x, 3.75, s.to.z, 6.2, 0.9, 0.12, tint, b.yaw + Math.PI / 2))
        const x0 = p.x - p.w / 2 + 1.2, x1 = p.x + p.w / 2 - 1.2, z0 = p.z - p.d / 2 + 1.2, z1 = p.z + p.d / 2 - 1.2
        for (const [a, c] of [[{ x: x0, z: z0 }, { x: x1, z: z0 }], [{ x: x1, z: z0 }, { x: x1, z: z1 }], [{ x: x1, z: z1 }, { x: x0, z: z1 }], [{ x: x0, z: z1 }, { x: x0, z: z0 }]] as const) {
          const L = Math.hypot(c.x - a.x, c.z - a.z)
          for (let t = 1.5; t < L; t += 3) out.push(B(a.x + ((c.x - a.x) * t) / L, 1.3, a.z + ((c.z - a.z) * t) / L, 0.5, 0.4, 0.5, tint))   // pennants
        }
        out.push(C(p.x, 0.05, p.z, Math.min(p.w, p.d) / 2 - 4, 0.1, 'earth'))
      }
    }
    if (p.kind === 'ride') out.push(C(p.x, 0.05, p.z, 9, 0.1, 'earth'))
  }
  return out
}

/** a ride's pivot (ATC frame + height) and its turning parts in the pivot's frame; the still frame (legs) goes in carnivalParts' list */
export interface CarnivalRide { plot: string; ride: 'wheel' | 'carousel'; x: number; y: number; z: number; /** axis: 'z' = a wheel, 'y' = a carousel */ axis: 'y' | 'z'; spin: number; still: CPart[]; turning: CPart[] }
export function carnivalRides(): CarnivalRide[] {
  return CARNIVAL_PLOTS.filter(p => p.ride).map(p => {
    if (p.ride === 'wheel') {   // troupe wood + cord, a mana cell at the hub (Magii c4d30b9). r 9, 8 seats
      const R = 9, Y = 11.2, still: CPart[] = [], turning: CPart[] = []
      for (const sz of [-1.3, 1.3]) for (const sx of [-1, 1]) still.push({ ...B(p.x + sx * 1.6, Y / 2, p.z + sz, 0.4, Y + 0.8, 0.4, 'wood'), rz: sx * 0.3 })
      still.push(B(p.x, Y, p.z, 0.5, 0.5, 3.4, 'wood'))
      // the rim, in the wheel's own plane (x, y; z = depth), turned about z: 24 chords a side, each a y-long box turned to the tangent
      const chord = 2 * R * Math.sin(Math.PI / 24), Rc = R * Math.cos(Math.PI / 24)
      for (let k = 0; k < 24; k++) { const a = ((k + 0.5) / 24) * Math.PI * 2; for (const z of [-0.8, 0.8]) turning.push({ shape: 'box', x: Math.cos(a) * Rc, y: Math.sin(a) * Rc, z, sx: 0.3, sy: chord, sz: 0.3, rz: a, mat: 'wood' }) }
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2
        turning.push({ shape: 'box', x: (Math.cos(a) * R) / 2, y: (Math.sin(a) * R) / 2, z: 0, sx: 0.18, sy: R, sz: 0.18, rz: a - Math.PI / 2, mat: 'cord' })
        turning.push(B(Math.cos(a) * R, Math.sin(a) * R - 1, 0, 1.4, 1, 1.2, 'seat'))
      }
      turning.push(C(0, 0, 0, 0.7, 2.2, 'cell'))
      return { plot: p.id, ride: 'wheel' as const, x: p.x, y: Y, z: p.z, axis: 'z' as const, spin: 0.12, still, turning }
    }
    // the carousel: a platform, a centre post with a mana cell, a canopy, 6 seats on posts
    const turning: CPart[] = [C(0, 0.25, 0, 7, 0.5, 'wood'), C(0, 2.6, 0, 0.35, 4.6, 'wood'), C(0, 5.4, 0, 7.6, 1.6, 'canvas', 'cone'), C(0, 3.2, 0, 0.6, 1.1, 'cell')]
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2, x = Math.cos(a) * 5, z = Math.sin(a) * 5; turning.push(C(x, 2.5, z, 0.07, 4.4, 'cord'), B(x, 1.2, z, 1.1, 0.8, 1.4, 'seat')) }
    return { plot: p.id, ride: 'carousel' as const, x: p.x, y: 0, z: p.z, axis: 'y' as const, spin: 0.25, still: [], turning }
  })
}
