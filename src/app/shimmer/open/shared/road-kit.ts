// M325 ROAD SURFACE v2 (2026-11-30, play / play-M325). The audit (R1): Nyx roads were flat untextured ribbons, one colour per
// kind, and the junction pads overlapped them in jagged two-tone patches. Canon (Magii #20678 RULED-AFK, athernyx 8069306,
// CANON world/transportation.md "The roads in Year 1672"): Citadel territory carries an Earth-legible road kit in the mana-tech
// register (lines, kerbs, rumble strips, chevrons, signs; drive on the RIGHT, roundabouts counter-clockwise); the FRONTIER
// stays packed dirt, no paint.
//
// ★ HEARTLAND vs FRONTIER, the rule used: BY ROAD KIND. `paved` and `road` are the Citadel's paved network (the heartland);
//   `trail` (canon: "packed-dirt trails") and `pass` (the Valkara passes, "too narrow and too dangerous") are the frontier.
//   The kind already encodes the canon tier (the Atlas paints it), so no second map is needed and a re-tiered road follows.
//
// Pure: centre lines in, flat xz triangles out (road-ribbon.ts does the ribbons), so it is testable (road-kit.test.ts). The
// view (continent/road-kit-view.tsx) drapes them on the ground and merges each layer into ONE mesh (Intel UHD 630).
//
// ⚖ OPT-IN `?roads=v2` until Alex looks (BETA M325). Default unchanged.

import { ribbonXZ, type P2 } from './road-ribbon'

export type RoadKind = 'paved' | 'road' | 'trail' | 'pass'
/** Citadel territory (paint, kerbs, chevrons) or the frontier (bare dirt). */
export const heartland = (kind: RoadKind | string): boolean => kind === 'paved' || kind === 'road'

export function roadsV2On(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('roads') === 'v2'
}

// ── the kit's measurements (metres) ──
export const KIT = {
  step: 2.5,            // centre-line densify step
  edgeIn: 0.45,         // edge line centre, in from the surface edge
  edgeW: 0.22,          // edge line width
  centreW: 0.2,         // centre line width
  dashOn: 3, dashOff: 6,  // centre dashes (Earth: 3 m / 9 m; tighter reads faster at speed)
  kerb: 0.45,           // heartland kerb strip beyond the surface
  fringe: 0.8,          // frontier dirt fringe beyond the surface
  rumbleR: 75,          // bends tighter than this get a rumble strip on the OUTSIDE
  rumbleW: 0.8, rumbleLen: 1.5,
  solidR: 140,          // bends tighter than this: centre line goes solid (no overtaking on a bend)
  chevR: 40,            // bends tighter than this get chevron boards on the outside
  chevStep: 14,         // one board post every this many metres along the tight part
  chevOut: 1.6,         // post distance beyond the surface edge
  padGap: 0.6,          // paint stops this far outside a junction pad
} as const

/** Densify a polyline to ≤ step spacing (xz only). */
export function densify(pts: readonly P2[], step: number = KIT.step): [number, number][] {
  const line: [number, number][] = []
  for (let k = 0; k < pts.length - 1; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[k + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / step))
    for (let i = 0; i < n; i++) line.push([ax + (bx - ax) * i / n, az + (bz - az) * i / n])
  }
  if (pts.length) line.push([pts[pts.length - 1][0], pts[pts.length - 1][1]])
  return line.filter((p, i) => i === 0 || Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) > 1e-4)
}

/** Unit tangent at each point (central difference). */
export function tangents(line: readonly P2[]): [number, number][] {
  return line.map((_, k) => {
    const a = line[Math.max(0, k - 1)], b = line[Math.min(line.length - 1, k + 1)]
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1
    return [dx / L, dz / L]
  })
}

/** Right of travel in three.js (x right, z toward the viewer from above): n = (-tz, tx). Same side as road-ribbon's perp. */
export const rightOf = (t: readonly [number, number]): [number, number] => [-t[1], t[0]]

/** The line offset sideways by d (+ = right of travel). */
export function offsetLine(line: readonly P2[], d: number): [number, number][] {
  const T = tangents(line)
  return line.map((p, k) => { const n = rightOf(T[k]); return [p[0] + n[0] * d, p[1] + n[1] * d] })
}

/** Per point: bend radius (Infinity on a straight) and which way it turns (+1 = toward the right of travel, -1 = left).
 *  Heading change between the chords either side of the point, over `win` points each way. */
export function bends(line: readonly P2[], win = 8): { r: number; turn: number }[] {
  return line.map((p, k) => {
    const a = line[Math.max(0, k - win)], b = line[Math.min(line.length - 1, k + win)]
    const ax = p[0] - a[0], az = p[1] - a[1], bx = b[0] - p[0], bz = b[1] - p[1]
    const L1 = Math.hypot(ax, az), L2 = Math.hypot(bx, bz)
    if (L1 < 1e-6 || L2 < 1e-6) return { r: Infinity, turn: 0 }
    const cross = ax * bz - az * bx, dot = ax * bx + az * bz, ang = Math.atan2(cross, dot)
    if (Math.abs(ang) < 1e-4) return { r: Infinity, turn: 0 }
    return { r: (L1 + L2) / 2 / Math.abs(ang), turn: Math.sign(ang) }
  })
}

export interface Pad { x: number; z: number; r: number }
/** Split a line into runs that stay outside every pad (r + gap). Paint stops at a junction; the pad is plain surface. */
export function runsOutside(line: readonly P2[], pads: readonly Pad[], gap: number = KIT.padGap): number[][] {
  const runs: number[][] = []
  let cur: number[] = []
  line.forEach((p, k) => {
    const inPad = pads.some(j => Math.hypot(p[0] - j.x, p[1] - j.z) < j.r + gap)
    if (inPad) { if (cur.length > 1) runs.push(cur); cur = [] } else cur.push(k)
  })
  if (cur.length > 1) runs.push(cur)
  return runs
}

/** Cut a line into pieces by arc length: `on` metres kept, `off` skipped (dashes, rumble blocks). `phase` = where the
 *  pattern starts. Returns the kept pieces with their index (even/odd alternate when off = 0: rumble colours). */
export function dashes(line: readonly P2[], on: number, off: number, phase = 0): { pts: [number, number][]; i: number }[] {
  const period = off > 0 ? on + off : on
  const at = (s: number) => { const b = Math.floor(s / period + 1e-9); return { i: b, on: off > 0 ? s - b * period < on : true } }
  const out: { pts: [number, number][]; i: number }[] = []
  let cur: { pts: [number, number][]; i: number } | null = null
  let s = phase
  for (let k = 0; k < line.length - 1; k++) {
    const [ax, az] = line[k], [bx, bz] = line[k + 1], L = Math.hypot(bx - ax, bz - az)
    if (L < 1e-9) continue
    // the pattern boundaries inside this segment
    const ss = [s]
    for (let b = Math.floor(s / period); b * period < s + L; b++) for (const c of off > 0 ? [b * period, b * period + on] : [b * period]) if (c > s + 1e-9 && c < s + L - 1e-9) ss.push(c)
    ss.push(s + L); ss.sort((x, y) => x - y)
    for (let q = 0; q < ss.length - 1; q++) {
      const st = at((ss[q] + ss[q + 1]) / 2)
      const P = (t: number): [number, number] => [ax + (bx - ax) * (t - s) / L, az + (bz - az) * (t - s) / L]
      if (!st.on) { if (cur) out.push(cur); cur = null; continue }
      if (!cur || cur.i !== st.i) { if (cur) out.push(cur); cur = { pts: [P(ss[q])], i: st.i } }
      cur.pts.push(P(ss[q + 1]))
    }
    s += L
  }
  if (cur) out.push(cur)
  return out.filter(d => d.pts.length > 1)
}

/** A thin painted strip along a line: flat xz triangles, square ends. */
export const strip = (line: readonly P2[], w: number): number[] => (line.length > 1 ? ribbonXZ(line, w / 2, false) : [])

export interface Chevron { x: number; z: number; yaw: number; flip: 1 | -1 }
/** Chevron boards on the outside of tight bends: per post, two boards back to back, each turned toward one direction of
 *  travel with its arrow pointing the way the bend turns FOR THAT DRIVER. A board's local +z faces the driver (yaw =
 *  atan2(nx, nz)); its arrow is drawn pointing local +x (the viewer's right), so flip = -1 mirrors it to point left. */
export function chevrons(line: readonly P2[], hw: number, R = bends(line)): { posts: [number, number][]; boards: Chevron[] } {
  const T = tangents(line), posts: [number, number][] = [], boards: Chevron[] = []
  let s = 0, last = -Infinity
  for (let k = 0; k < line.length; k++) {
    if (k > 0) s += Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1])
    const b = R[k]
    if (!(b.r < KIT.chevR) || s - last < KIT.chevStep) continue
    last = s
    const n = rightOf(T[k]), out = -b.turn   // outside of the bend: away from the turn
    const px = line[k][0] + n[0] * out * (hw + KIT.chevOut), pz = line[k][1] + n[1] * out * (hw + KIT.chevOut)
    posts.push([px, pz])
    const inside: [number, number] = [-n[0] * out, -n[1] * out]
    for (const dir of [1, -1] as const) {
      const tx = T[k][0] * dir, tz = T[k][1] * dir
      // facing the oncoming driver (-t), turned a little toward the road
      let nx = -tx + inside[0] * 0.35, nz = -tz + inside[1] * 0.35
      const L = Math.hypot(nx, nz); nx /= L; nz /= L
      // this driver's bend turns right when turn * dir > 0 (a reversed traveller sees the same bend mirrored)
      boards.push({ x: px, z: pz, yaw: Math.atan2(nx, nz), flip: b.turn * dir > 0 ? 1 : -1 })
    }
  }
  return { posts, boards }
}

/** Counter-clockwise from above (drive on the right): the travel direction at angle a around a roundabout centre, for a
 *  point (cos a, sin a). In three.js from above (x right, -z up the screen) decreasing a is counter-clockwise. */
export const ccwTangent = (a: number): [number, number] => [Math.sin(a), -Math.cos(a)]

/** A painted arrow (flat xz triangles) at (x, z) pointing along unit d: shaft + head, `len` metres long. */
export function arrowXZ(x: number, z: number, d: readonly [number, number], len = 3, w = 0.35): number[] {
  const n = rightOf(d), head = len * 0.4, sx = x - d[0] * len / 2, sz = z - d[1] * len / 2
  const ex = sx + d[0] * (len - head), ez = sz + d[1] * (len - head), tx = x + d[0] * len / 2, tz = z + d[1] * len / 2
  const out = strip([[sx, sz], [ex, ez]], w)
  out.push(ex + n[0] * w * 1.6, ez + n[1] * w * 1.6, ex - n[0] * w * 1.6, ez - n[1] * w * 1.6, tx, tz)
  return out
}

/** A filled disc / annulus (xz), subdivided every ~2 m both ways so draping follows the ground. */
export function annulusXZ(x: number, z: number, r0: number, r1: number): number[] {
  const out: number[] = []
  const seg = Math.max(24, Math.ceil(2 * Math.PI * r1 / 2)), rings = Math.max(1, Math.ceil((r1 - r0) / 2))
  for (let i = 0; i < rings; i++) for (let k = 0; k < seg; k++) {
    const ra = r0 + (r1 - r0) * i / rings, rb = r0 + (r1 - r0) * (i + 1) / rings
    const a0 = 2 * Math.PI * k / seg, a1 = 2 * Math.PI * (k + 1) / seg
    const A = [x + Math.cos(a0) * ra, z + Math.sin(a0) * ra], B = [x + Math.cos(a0) * rb, z + Math.sin(a0) * rb]
    const C = [x + Math.cos(a1) * rb, z + Math.sin(a1) * rb], D = [x + Math.cos(a1) * ra, z + Math.sin(a1) * ra]
    // ccw from +y (same winding as ribbonXZ): A → C → B is clockwise in (x, z) for increasing a; keep both faces anyway
    if (ra > 1e-6) out.push(...A, ...C, ...B, ...A, ...D, ...C)
    else out.push(...A, ...C, ...B)
  }
  return out
}
