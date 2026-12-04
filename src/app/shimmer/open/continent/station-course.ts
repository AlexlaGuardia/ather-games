// ── ACT 1 OF THE SPINE: VEYRA'S COURSE, the layout + the run (BETA M402 s1; rules of the act: shared/spine.ts) ──────────
// A GRAYBOX course just outside Rune Hold (the Travelers Station's town): start, a slalom of gates, a hurdle to jump, a firing
// line with four plates to shoot with the Repeater, then the finish. Laid on one axis-aligned lane (the hurdle is a walker Box,
// and Boxes are axis-aligned) pointing out of town along the side with the fewest roads. Placement + par = Jin's guess for
// Alex's look (docs/looks/m402-s1-2026-12-03/). PURE: the view is station-course.tsx.
import type { Box } from '../terrain-world'

export interface CourseGate { id: string; x: number; z: number; r: number; kind: 'start' | 'gate' | 'fire' | 'finish' }
export interface CoursePlate { id: number; x: number; z: number; yaw: number }
export interface CourseHurdle { x: number; z: number; w: number; d: number; h: number }
export interface Course {
  /** the lane: start point and its unit direction (axis-aligned) */
  x: number; z: number; fx: number; fz: number
  gates: CourseGate[]
  hurdles: CourseHurdle[]
  plates: CoursePlate[]
}

/** lane length (m) from start to finish */
export const COURSE_LEN = 66
const GATE_R = 3
/** (u along the lane, v to its right) */
const GATES: readonly { id: string; u: number; v: number; kind: CourseGate['kind'] }[] = [
  { id: 'start', u: 0, v: 0, kind: 'start' },
  { id: 'g1', u: 12, v: 5, kind: 'gate' },
  { id: 'g2', u: 24, v: -5, kind: 'gate' },
  { id: 'g3', u: 38, v: 0, kind: 'gate' },
  { id: 'fire', u: 44, v: 0, kind: 'fire' },
  { id: 'finish', u: COURSE_LEN, v: 0, kind: 'finish' },
]
const HURDLES: readonly { u: number; v: number }[] = [{ u: 31, v: 0 }]
const PLATES: readonly { u: number; v: number }[] = [{ u: 55, v: -9 }, { u: 59, v: -3 }, { u: 59, v: 3 }, { u: 55, v: 9 }]
export const PLATE_COUNT = PLATES.length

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
  const fire = at(44, 0)
  return {
    x, z, fx, fz,
    gates: GATES.map(g => ({ id: g.id, kind: g.kind, r: GATE_R, ...at(g.u, g.v) })),
    hurdles: HURDLES.map(h => ({ ...at(h.u, h.v), w: 6, d: 0.4, h: 0.55 })),
    plates: PLATES.map((p, i) => { const q = at(p.u, p.v); return { id: i, ...q, yaw: Math.atan2(fire.x - q.x, fire.z - q.z) } }),
  }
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
export const missedPlates = (run: Run) => PLATE_COUNT - run.hit.length
/** M423: the hurdles as turned boxes (foot-solids OBox: u along the lane, v across it), for a lane at any bearing */
export function courseOBoxes(c: Course, ground: (x: number, z: number) => number): { cx: number; cz: number; ux: number; uz: number; vx: number; vz: number; hu: number; hv: number; y0: number; y1: number }[] {
  return c.hurdles.map(h => { const y = ground(h.x, h.z); return { cx: h.x, cz: h.z, ux: c.fx, uz: c.fz, vx: -c.fz, vz: c.fx, hu: h.d / 2, hv: h.w / 2, y0: y - 0.5, y1: y + h.h } })
}
