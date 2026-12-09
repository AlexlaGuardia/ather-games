// ── ACT 1 OF THE SPINE: VEYRA'S COURSE, the layout + the run (BETA M402 s1; rules of the act: shared/spine.ts) ──────────
// M431 v2 (Alex 12-05, the s1 slalom was "unplayable"): a PATH the keeper follows (a marked lane on the ground), THREE spots to
// run to in order, a few plates to shoot from each with the Repeater (two standing + one MOBILE on a small loop), and the path
// loops back to the start gate, which is the finish. Laid on the cut strip along the Station's left (station-cut.ts) or, off
// the cut, on the axis lane out of town with the fewest roads. Placement + par = Jin's guess for Alex's look
// (docs/looks/m431-2026-12-05/). PURE: the view is station-course-view.tsx.
import type { Box } from '../terrain-world'

export interface CourseGate { id: string; x: number; z: number; r: number; kind: 'start' | 'spot' | 'finish'
  /** M431: a spot's number on the path (1..3); 0 for the start / finish */ n: number }
/** M431: a MOBILE plate runs a closed loop: centre (cx, cz) + a cos + b sin of (2 pi t / period + phase) */
export interface PlateLoop { cx: number; cz: number; ax: number; az: number; bx: number; bz: number; period: number; phase: number }
export interface CoursePlate { id: number; x: number; z: number; yaw: number
  /** the spot (1..3) it is shot from */ spot: number; loop?: PlateLoop }
export interface CourseHurdle { x: number; z: number; w: number; d: number; h: number }
export interface Course {
  /** the lane: start point and its unit direction (axis-aligned) */
  x: number; z: number; fx: number; fz: number
  gates: CourseGate[]
  /** M431 v2: none (Alex 12-05: "nothing crazy"); kept for the walker-box plumbing */
  hurdles: CourseHurdle[]
  plates: CoursePlate[]
  /** M431: the path, a closed loop of world points (start -> spot 1 -> 2 -> 3 -> back to the start; last = first) */
  path: { x: number; z: number }[]
  /** M431: a clear spot just behind the start gate, facing down the course (M432's opening scene spawns here) */
  spawn: { x: number; z: number; yaw: number }
}

/** the strip's length (m) the course is laid on (station-cut.ts sizes its cut from this) */
export const COURSE_LEN = 66
const GATE_R = 3, SPOT_R = 2.5
/** (u along the lane, v to its right). M431 (Alex 12-05): a LOOP: out along v < 0 to spot 1, on to spot 2 at the far end,
 *  back along v > 0 to spot 3, then home to the start (the finish IS the start gate) */
const GATES: readonly { id: string; u: number; v: number; kind: CourseGate['kind']; n: number }[] = [
  { id: 'start', u: 0, v: 0, kind: 'start', n: 0 },
  { id: 'spot1', u: 18, v: -3.5, kind: 'spot', n: 1 },
  { id: 'spot2', u: 52, v: 0, kind: 'spot', n: 2 },
  { id: 'spot3', u: 30, v: 3.5, kind: 'spot', n: 3 },
  { id: 'finish', u: 0, v: 0, kind: 'finish', n: 0 },
]
/** the path's corners (u, v), start to start through the spots in order */
const PATH: readonly [number, number][] = [[0, 0], [6, -3.5], [18, -3.5], [44, -3.5], [52, 0], [44, 3.5], [30, 3.5], [6, 3.5], [0, 0]]
/** the plates: two standing + one MOBILE on a loop per spot, each turned to face its spot. Spot 1 shoots to the lane's
 *  left (v < 0), spot 2 down the lane, spot 3 to its right: no spot's fire crosses another spot's plates. Every piece keeps
 *  |v| <= 9.5 (the cut strip is level to 11.5 either side) */
const PLATES: readonly { u: number; v: number; spot: number; loop?: { ru: number; rv: number; period: number; phase: number } }[] = [
  { u: 13, v: -9.5, spot: 1 }, { u: 23, v: -9.5, spot: 1 }, { u: 18, v: -8, spot: 1, loop: { ru: 4, rv: 0.6, period: 6, phase: 0 } },
  { u: 66, v: -5, spot: 2 }, { u: 66, v: 5, spot: 2 }, { u: 62, v: 0, spot: 2, loop: { ru: 1, rv: 6, period: 7, phase: 1.3 } },
  { u: 25, v: 9.5, spot: 3 }, { u: 35, v: 9.5, spot: 3 }, { u: 30, v: 8, spot: 3, loop: { ru: 4, rv: 0.6, period: 5, phase: 2.6 } },
]
export const PLATE_COUNT = PLATES.length
/** BETA M521 s3 (Alex 12-09): the spawn stands 7 m behind the start gate (its post was 1 m off the camera at -4) and 1.5 m to the left,
 *  so Veyra (where the old spawn put her: 4 m behind the gate, on the lane) stands whole in frame. Facing unchanged (down the lane). */
export const SPAWN_U = -7, SPAWN_V = -1.5, SPAWN_OLD_U = -4

const AXES: readonly [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]]

/** the lane out of town: from the town centre (cx, cz, radius r), the axis whose lane keeps furthest from every road point */
export function layCourse(cx: number, cz: number, r: number, roads: readonly (readonly [number, number])[][] = []): Course {
  const off = r + 10
  let best: { fx: number; fz: number; score: number } | null = null
  for (const [fx, fz] of AXES) {
    const sx = cx + fx * off, sz = cz + fz * off
    let near = Infinity
    for (const pts of roads) for (const [px, pz] of pts) {
      const u = (px - sx) * fx + (pz - sz) * fz
      if (u < -4 || u > COURSE_LEN + 4) continue
      const v = Math.abs((px - sx) * -fz + (pz - sz) * fx)
      near = Math.min(near, v)
    }
    if (!best || near > best.score) best = { fx, fz, score: near }
  }
  return courseAt(cx + best!.fx * off, cz + best!.fz * off, best!.fx, best!.fz)
}

/** the course on a lane starting at (x, z) along (fx, fz) */
export function courseAt(x: number, z: number, fx: number, fz: number): Course {
  const rx = -fz, rz = fx   // the lane's right
  const at = (u: number, v: number) => ({ x: x + fx * u + rx * v, z: z + fz * u + rz * v })
  const spotAt = (n: number) => { const g = GATES.find(q => q.n === n)!; return at(g.u, g.v) }
  const face = (q: { x: number; z: number }, s: { x: number; z: number }) => Math.atan2(s.x - q.x, s.z - q.z)
  const sp = at(SPAWN_U, SPAWN_V)
  return {
    x, z, fx, fz,
    gates: GATES.map(g => ({ id: g.id, kind: g.kind, n: g.n, r: g.kind === 'spot' ? SPOT_R : GATE_R, ...at(g.u, g.v) })),
    hurdles: [],
    plates: PLATES.map((p, i) => {
      const q = at(p.u, p.v), s = spotAt(p.spot)
      const loop = p.loop && { cx: q.x, cz: q.z, ax: fx * p.loop.ru, az: fz * p.loop.ru, bx: rx * p.loop.rv, bz: rz * p.loop.rv, period: p.loop.period, phase: p.loop.phase }
      return { id: i, ...q, yaw: face(q, s), spot: p.spot, ...(loop ? { loop } : {}) }
    }),
    path: PATH.map(([u, v]) => at(u, v)),
    spawn: { ...sp, yaw: Math.atan2(-fx, -fz) },   // the walker's yaw convention (the checks' footTp): facing +f
  }
}

/** M431: where a plate stands at time `secs` (a standing plate never moves; a mobile one runs its loop) */
export function plateAt(p: CoursePlate, secs: number): { x: number; z: number } {
  const L = p.loop
  if (!L) return { x: p.x, z: p.z }
  const a = (2 * Math.PI * secs) / L.period + L.phase, c = Math.cos(a), s = Math.sin(a)
  return { x: L.cx + L.ax * c + L.bx * s, z: L.cz + L.az * c + L.bz * s }
}

/** the hurdles as walker Boxes (axis-aligned: the lane runs on an axis, so the hurdle's width runs across it) */
export function courseBoxes(c: Course, ground: (x: number, z: number) => number): Box[] {
  // M423: a lane off an axis (the Station's cut strip runs along the hall's left) has no axis-aligned hurdle: courseOBoxes
  if (Math.abs(c.fx) > 1e-6 && Math.abs(c.fz) > 1e-6) return []
  return c.hurdles.map(h => {
    const ax = Math.abs(c.fx) > 0.5   // lane along x: the hurdle is thin in x, wide in z
    const hx = ax ? h.d / 2 : h.w / 2, hz = ax ? h.w / 2 : h.d / 2, y = ground(h.x, h.z)
    return { x0: h.x - hx, x1: h.x + hx, z0: h.z - hz, z1: h.z + hz, y0: y - 0.5, y1: y + h.h }
  })
}

// ── a run ──────────────────────────────────────────────────────────────────────────────────────────────────────────
export interface Run { t0: number; next: number; hit: number[] }
/** the run starts when the walker stands in the start gate */
export const startRun = (now: number): Run => ({ t0: now, next: 1, hit: [] })
/** the walker at (x, z): the next gate in order ticks when they are inside it (gates must be taken in order) */
export function stepRun(c: Course, run: Run, x: number, z: number): Run {
  const g = c.gates[run.next]
  if (!g || Math.hypot(x - g.x, z - g.z) > g.r) return run
  return { ...run, next: run.next + 1 }
}
export const runFinished = (c: Course, run: Run) => run.next >= c.gates.length
export const hitPlate = (run: Run, id: number): Run => (run.hit.includes(id) ? run : { ...run, hit: [...run.hit, id] })
export const missedPlates = (run: Run, of = PLATE_COUNT) => of - run.hit.length
/** M423: the hurdles as turned boxes (foot-solids OBox: u along the lane, v across it), for a lane at any bearing */
export function courseOBoxes(c: Course, ground: (x: number, z: number) => number): { cx: number; cz: number; ux: number; uz: number; vx: number; vz: number; hu: number; hv: number; y0: number; y1: number }[] {
  return c.hurdles.map(h => { const y = ground(h.x, h.z); return { cx: h.x, cz: h.z, ux: c.fx, uz: c.fz, vx: -c.fz, vz: c.fx, hu: h.d / 2, hv: h.w / 2, y0: y - 0.5, y1: y + h.h } })
}

// ── M431 s1 (Alex 12-07 "set up the obstacle course myself in creative"): THE COURSE FROM HIS PIECES. The World Builder's Nyx kit has
//    four course pieces (open/ather/scenery.ts 'filler:course-*'); the published ones build the course. Each kind left unplaced keeps
//    today's (`base`): no start piece = the base start gate, no spot = the base spots, no target = the base plates. Nothing placed = base.
//    Spots are run nearest-first from the start (then nearest to the last); a target is shot from its nearest spot and faces it; a
//    moving target runs side to side along its own track (the piece's x axis) MOVER_RU m each way.
export const COURSE_KIND = { start: 'filler:course-start', spot: 'filler:course-spot', target: 'filler:course-target', mover: 'filler:course-mover' } as const
const KINDS = new Set<string>(Object.values(COURSE_KIND))
export const isCoursePiece = (p: { k: string }) => KINDS.has(p.k)
export const MOVER_RU = 3, MOVER_PERIOD = 6
export interface CoursePiece { id: string; k: string; x: number; z: number; q: number }
export function coursePieces(base: Course, all: readonly CoursePiece[]): Course {
  const ps = all.filter(isCoursePiece)
  if (!ps.length) return base
  const of = (k: string) => ps.filter(p => p.k === k)
  const st0 = of(COURSE_KIND.start)[0], baseStart = base.gates[0]
  const start = st0 ? { x: st0.x, z: st0.z } : { x: baseStart.x, z: baseStart.z }
  // the spots, nearest-first
  let spots: { x: number; z: number }[] = base.gates.filter(g => g.kind === 'spot').sort((a, b) => a.n - b.n).map(g => ({ x: g.x, z: g.z }))
  const placed = of(COURSE_KIND.spot)
  if (placed.length) {
    const left = placed.map(p => ({ x: p.x, z: p.z })); spots = []
    let at = start
    while (left.length) {
      let bi = 0
      left.forEach((q, i) => { if (Math.hypot(q.x - at.x, q.z - at.z) < Math.hypot(left[bi].x - at.x, left[bi].z - at.z)) bi = i })
      at = left.splice(bi, 1)[0]; spots.push(at)
    }
  }
  const spotR = base.gates.find(g => g.kind === 'spot')?.r ?? SPOT_R, startR = baseStart.r
  const gates: CourseGate[] = [
    { id: 'start', kind: 'start', n: 0, r: startR, ...start },
    ...spots.map((s, i) => ({ id: `spot${i + 1}`, kind: 'spot' as const, n: i + 1, r: spotR, ...s })),
    { id: 'finish', kind: 'finish', n: 0, r: startR, ...start },
  ]
  const nearest = (q: { x: number; z: number }) => { let b = 0; spots.forEach((s, i) => { if (Math.hypot(s.x - q.x, s.z - q.z) < Math.hypot(spots[b].x - q.x, spots[b].z - q.z)) b = i }); return b }
  const face = (q: { x: number; z: number }, s: { x: number; z: number }) => Math.atan2(s.x - q.x, s.z - q.z)
  const targets = ps.filter(p => p.k === COURSE_KIND.target || p.k === COURSE_KIND.mover)
  const plates: CoursePlate[] = targets.length
    ? targets.map((p, i) => {
      const si = spots.length ? nearest(p) : 0, s = spots[si] ?? start
      const yaw = -p.q * Math.PI / 2, ax = Math.cos(yaw) * MOVER_RU, az = -Math.sin(yaw) * MOVER_RU   // the piece's local +x, turned
      const loop = p.k === COURSE_KIND.mover ? { cx: p.x, cz: p.z, ax, az, bx: 0, bz: 0, period: MOVER_PERIOD, phase: i * 1.3 } : undefined
      return { id: i, x: p.x, z: p.z, yaw: face(p, s), spot: si + 1, ...(loop ? { loop } : {}) }
    })
    : base.plates.map(p => ({ ...p, spot: spots.length ? nearest(p) + 1 : p.spot }))
  const path = [start, ...spots, start]
  const first = spots[0], spawn = st0 && first
    ? (() => { const dx = first.x - start.x, dz = first.z - start.z, l = Math.hypot(dx, dz) || 1, fx = dx / l, fz = dz / l
        return { x: start.x + fx * SPAWN_U - fz * SPAWN_V, z: start.z + fz * SPAWN_U + fx * SPAWN_V, yaw: Math.atan2(-fx, -fz) } })()
    : base.spawn
  return { ...base, gates, plates, path, spawn }
}

// ── M432 s5 (Alex 12-08 + the M510 newborn walk): THE START GATE ARMS AFTER THE OPENING, THEN A 3-2-1 ─────────────────────────
// F1: the clock never starts by itself (it used to start the frame Veyra turned for the door: the spawn is a step from the gate
// and the move card walks a keeper into it). The gate arms once the course is open AND the opening has nothing left to say; the
// keeper then WALKS INTO it (seen outside since it armed, or walked a few steps inside it: a keeper left standing in it still
// gets it by moving), a 3-2-1 counts down, and the clock starts at its end. All of it counts GAME time (F15).
/** the count before the clock (game s): shows 3, 2, 1 */
export const COUNT_S = 3
/** a keeper already inside the gate when it arms starts it by walking this far inside it (m) */
export const ENTER_M = 1
/** a frame step longer than this is a teleport, not a walk (station-open STEP_CAP_M) */
const GATE_STEP_CAP = 1.5
export interface StartGate { out: boolean; moved: number; count: number | null }
export const freshGate = (): StartGate => ({ out: false, moved: 0, count: null })
export interface GateInput { /** courseOpen(spine) */ open: boolean; /** the opening still has a line to say */ talking: boolean
  inGate: boolean; /** metres moved this frame */ moved: number; /** game seconds this frame */ dt: number }
/** one frame at the start gate: `go` = the count ran out, start the clock now */
export function stepGate(g: StartGate, i: GateInput): { g: StartGate; go: boolean } {
  if (!i.open || i.talking) return { g: freshGate(), go: false }
  if (g.count !== null) { const count = g.count - i.dt; return count <= 0 ? { g: freshGate(), go: true } : { g: { ...g, count }, go: false } }
  const out = g.out || !i.inGate
  const moved = i.inGate ? g.moved + (i.moved <= GATE_STEP_CAP ? i.moved : 0) : 0
  if (i.inGate && (g.out || moved >= ENTER_M)) return { g: { out, moved: 0, count: COUNT_S }, go: false }
  return { g: { out, moved, count: null }, go: false }
}
/** the number the count shows (3, 2, 1), null when no count runs */
export const countShown = (g: StartGate) => (g.count === null ? null : Math.max(1, Math.ceil(g.count)))
/** F15: the per-frame cap of GAME time (the walker's own: a slow frame moves the keeper at most this much), so par is fair on a slow box */
export const GAME_DT_CAP = 0.1
export const gameDt = (rawS: number) => (Number.isFinite(rawS) && rawS > 0 ? Math.min(rawS, GAME_DT_CAP) : 0)
/** F2: the stops passed in a run (spots ticked), of how many */
export function stopsOf(c: Course, run: Run | null): { done: number; of: number } {
  const of = c.gates.filter(g => g.kind === 'spot').length
  if (!run) return { done: 0, of }
  return { done: c.gates.slice(1, run.next).filter(g => g.kind === 'spot').length, of }
}
