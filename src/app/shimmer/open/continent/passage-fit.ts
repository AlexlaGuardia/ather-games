// ── M448 THE PASSAGE UNDER ALEX'S SCULPT (Alex 12-05: "the passage need tlc its glitched under the map but still accesable") ──
// The Passage's bore (region.ts RegionTunnel: a centre line with the FLOOR height, exported 11-14) was cut for the exported
// hills: its floor met the road at both mouths. The World Builder sculpts the height grid (nyx v0075 raised the east mouth's
// ground from ~3.8 m to ~8.5 m), but the bore's floor stays where it was exported, so that mouth now opens ~4.7 m UNDER the
// ground: the road runs on at 8.5 m, the car drops into a pit at the portal, and the lining stops short with the terrain
// holed over it. Alex's terrain is never touched here; the bore meets it instead.
//
// fitBoreMouths: for each mouth, the ground the road reaches it on (heightAt a few metres out along the bore's axis); where
// the floor sits more than FIT_TOL off it, the floor is eased to it over a ramp (smoothstep, steepest added grade
// MAX_ADDED_GRADE, never more than MAX_RAMP_FRAC of the bore so the market's side door (cavern.ts, mid-bore) is not moved).
// Mutates the tunnel's pts' y IN PLACE, once, right after the published layer is applied and before anything reads the
// bore (tunnelAt / groundAt / boreAt read pts live; the cavern is built after). Idempotent: a fitted mouth is within tol.
// PURE (no three, no react).

import { TUNNEL_H, boreAt, type Region, type RegionTunnel } from '../region'

export const FIT_TOL = 0.5                 // metres: a mouth this close to its road is left alone (the exported fit)
export const MAX_ADDED_GRADE = 0.07        // the ramp's steepest added slope (smoothstep peaks at 1.5 x rise / length)
export const MIN_RAMP = 30, MAX_RAMP_FRAC = 0.3
const OUT = [4, 8, 12]                     // metres out past the mouth, along the axis: where the road meets it

export interface MouthFit { tunnel: string; end: 0 | 1; was: number; to: number; rise: number; ramp: number }

const cum = (t: RegionTunnel) => { const c = [0]; for (let k = 1; k < t.pts.length; k++) c.push(c[k - 1] + Math.hypot(t.pts[k][0] - t.pts[k - 1][0], t.pts[k][1] - t.pts[k - 1][1])); return c }

/** the ground the road meets a mouth on: the median of heightAt a few metres out along the bore's axis */
export function mouthGround(R: Pick<Region, 'heightAt'>, t: RegionTunnel, end: 0 | 1): number {
  const p = t.pts, a = end === 0 ? p[0] : p[p.length - 1], b = end === 0 ? p[1] : p[p.length - 2]
  const L = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, ux = (a[0] - b[0]) / L, uz = (a[1] - b[1]) / L   // outward
  const hs = OUT.map(m => R.heightAt(a[0] + ux * m, a[1] + uz * m)).sort((x, y) => x - y)
  return hs[1]
}

/** Fit every bore's mouths to the ground the road reaches them on (in place). Returns what moved. */
export function fitBoreMouths(R: Pick<Region, 'heightAt' | 'meta'>): MouthFit[] {
  const out: MouthFit[] = []
  for (const t of R.meta.network?.tunnels ?? []) {
    if (t.pts.length < 2) continue
    const c = cum(t), len = c[c.length - 1]
    for (const end of [0, 1] as const) {
      const k0 = end === 0 ? 0 : t.pts.length - 1, was = t.pts[k0][2], to = mouthGround(R, t, end), rise = to - was
      if (!Number.isFinite(to) || Math.abs(rise) <= FIT_TOL) continue
      const ramp = Math.min(len * MAX_RAMP_FRAC, Math.max(MIN_RAMP, (1.5 * Math.abs(rise)) / MAX_ADDED_GRADE))
      for (let k = 0; k < t.pts.length; k++) {
        const d = end === 0 ? c[k] : len - c[k]                  // metres in from this mouth
        if (d >= ramp) continue
        const f = 1 - d / ramp, w = f * f * (3 - 2 * f)          // 1 at the mouth, 0 at the ramp's foot
        t.pts[k][2] += rise * w
      }
      out.push({ tunnel: t.id, end, was, to, rise, ramp })
    }
  }
  if ('h' in R && 'vertex' in R) seatBoreMouths(R as Region)   // M461: then seat each portal face in the hill
  return out
}

// ── M461 THE PORTAL FACE, SEATED (Alex 12-05 eve at the Station, facing the Passage's east mouth: "bring the portal face DOWN
// and the mountain side FLUSH with it"). The portal is sized to cover every terrain quad holed at the mouth (boreHole); on
// v0076 the hill's 5 m quads crossed the opening from the road to 45 m up, so the stone stood 46 m tall: a grey spire in front
// of the arch, the holed hill round it hanging as shards. Here the hill is seated on the face instead, in the height grid
// before anything reads it: the FACE is where the hill first stands SEAT_TOP over the floor along the bore's axis; in front of
// it, across the opening and a cell either side, back to the bore's end, the ground comes down to the road (a forecourt); the first cell behind it is
// set to SEAT_TOP over the floor (the portal's top edge meets the hill), and the roof behind that is at least SEAT_TOP. So the
// only quads holed are the ones across the face, none over SEAT_TOP, and the portal stands SEAT_TOP + 1 m: the mouth reads
// cut into the rock. Only ever within SEAT_REACH of a mouth, so the market's side door (mid-bore) is never near it. Once per
// height grid. PURE (no three, no react).
export const SEAT_TOP = TUNNEL_H + 2, SEAT_REACH = 40, SEAT_WING = 6.5
const seated = new WeakSet<Float32Array>()
export interface MouthSeat { tunnel: string; end: 0 | 1; face: number; lowered: number; raised: number }
export function seatBoreMouths(R: Region): MouthSeat[] {
  const out: MouthSeat[] = []
  if (seated.has(R.h)) return out
  seated.add(R.h)
  const { cell, sizeX, sizeZ, nx, nz } = R.meta
  for (const t of R.meta.network?.tunnels ?? []) {
    if (t.pts.length < 2) continue
    const c = cum(t), len = c[c.length - 1], hw = t.width / 2 + 1.2   // the bore's half width (TUNNEL_WALK)
    for (const end of [0, 1] as const) {
      const p = t.pts, a = end === 0 ? p[0] : p[p.length - 1], b = end === 0 ? p[1] : p[p.length - 2]
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L   // inward
      const floor = (d: number) => boreAt(t, end === 0 ? Math.max(0, Math.min(len, d)) : Math.max(0, Math.min(len, len - d))).y
      const centre = (d: number): [number, number] => { const q = boreAt(t, end === 0 ? Math.min(len, d) : Math.max(0, len - d)); return [q.x, q.z] }
      let face = -1
      for (let d = 0; d <= SEAT_REACH; d += 0.5) { const [x, z] = centre(d); if (R.heightAt(x, z) - floor(d) >= SEAT_TOP) { face = d; break } }
      if (face < 0) continue
      const [fx, fz] = centre(face), reach = 3 * cell + hw + SEAT_WING
      const i0 = Math.max(0, Math.floor((fx - reach + sizeX / 2) / cell)), i1 = Math.min(nx - 1, Math.ceil((fx + reach + sizeX / 2) / cell))
      const j0 = Math.max(0, Math.floor((fz - reach + sizeZ / 2) / cell)), j1 = Math.min(nz - 1, Math.ceil((fz + reach + sizeZ / 2) / cell))
      let lowered = 0, raised = 0
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = i * cell - sizeX / 2, z = j * cell - sizeZ / 2
        const d = face + (x - fx) * ux + (z - fz) * uz, o = Math.abs((x - fx) * uz - (z - fz) * ux)
        const k = j * nx + i, h0 = R.h[k]
        if (d < face) {
          // the forecourt: across the opening and a cell either side, down to the road, from a cell past the bore's end to the
          // face (only ever lowered): a quad there straddling the opening's edge would be holed up to the hill beside it
          if (d >= Math.min(0, face - 2 * cell) - cell && o <= hw + cell) R.h[k] = Math.min(h0, floor(d) + 0.3)
        } else if (d < face + cell) {
          if (o <= hw + SEAT_WING) R.h[k] = floor(d) + SEAT_TOP          // the hill meets the portal's top edge
        } else if (d < face + 3 * cell && o <= hw + cell) R.h[k] = Math.max(h0, floor(d) + SEAT_TOP)   // a roof, no hole behind
        if (R.h[k] < h0) lowered++; else if (R.h[k] > h0) raised++
      }
      out.push({ tunnel: t.id, end, face, lowered, raised })
    }
  }
  return out
}

// ── M448 s2: THE BLUE PATCH LEFT OF THE EAST PORTAL (d-passage-mouth.jpg) was a SEAM: terrain quads left out at the mouth
// (boreHole) standing in FRONT of the portal, so the sky showed through. The portal stands at the outermost holed quad, found
// by its distance along the bore; the page turned that distance into a station index as s / 2.5, but the bore's points are
// not all 2.5 m apart (2.2 to 2.5 m: 522 m in 215 steps), so the index fell short: ~4.6 m inside the outermost hole on the
// export, ~10 m after v0076 raised the hill round the east mouth (holes out to the bore's end). nearestStation reads the real
// distances. Moved here from continent/page.tsx so a test can see it; the page calls both.

/** A terrain quad (grid corners ia..ib, ja..jb) left out at a bore's mouth: its centre is in the bore's footprint and
 *  its corners straddle floor..crown, i.e. the hill's face crosses the portal opening. The Tunnels' portal faces are
 *  sized from exactly these quads (5 m ones), so the stone always covers the hole. */
export function boreHole(R: Pick<Region, 'meta' | 'tunnelAt' | 'vertex'>, ia: number, ja: number, ib: number, jb: number) {
  const { cell, sizeX, sizeZ } = R.meta
  const cx = (ia + ib) / 2 * cell - sizeX / 2, cz = (ja + jb) / 2 * cell - sizeZ / 2
  const t = R.tunnelAt(cx, cz)
  if (!t) return null
  // M448 s2 (the blue patch, for real): tunnelAt clamps each inner segment to its end point, so its footprint bulges in a
  // half-disc PAST the square mouth; a quad centred out there (up to 5.8 m past the east end on v0076) was holed with no portal
  // or lining in front of it, and the sky showed through. A quad whose centre lies past either mouth is never holed.
  const q = t.tunnel.pts, past = (a: number[], b: number[]) => (cx - a[0]) * (a[0] - b[0]) + (cz - a[1]) * (a[1] - b[1]) > 0
  if (q.length >= 2 && (past(q[q.length - 1], q[q.length - 2]) || past(q[0], q[1]))) return null
  const ys = [R.vertex(ia, ja), R.vertex(ib, ja), R.vertex(ia, jb), R.vertex(ib, jb)]
  const hi = Math.max(...ys)
  return hi > t.y + 0.4 && Math.min(...ys) < t.y + TUNNEL_H + 1.5 ? { s: t.s, len: t.len, top: hi - t.y, tunnel: t.tunnel } : null
}

/** the index of the station (any list of points carrying `s`, metres along the bore, rising) nearest the distance s */
export function nearestStation(st: readonly { s: number }[], s: number): number {
  let best = 0
  for (let k = 1; k < st.length; k++) if (Math.abs(st[k].s - s) < Math.abs(st[best].s - s)) best = k
  return best
}
