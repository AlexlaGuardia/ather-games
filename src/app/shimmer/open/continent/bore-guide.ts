// ── M461 FIX (Alex 12-06: "i want to be able to see the tunnel entrance in creative so i can sculpt around it") ──
// The World Builder's Fly view draws bare terrain, so the Passage's bore (region.ts RegionTunnel) was invisible there: Alex
// sculpted the hill over its mouths blind. boreGuide lays the bore out the way the GAME will, on the DRAFT's ground: the
// tunnel cloned, its mouths fitted to the sculpted road (passage-fit fitBoreMouths, the game's own fit), then per mouth
//   - the lining's first GUIDE_REACH metres (the game's bore profile), as triangles: a see-through guide
//   - edges: the mouth ring, the portal face (where seatBoreMouths will seat it: the hill first stands SEAT_TOP over the floor)
//     with the stone's outline (SEAT_TOP + 1 m tall, hw + 6.5 m either side, the page's portal), and the guide's far ring.
// Recomputed on each brush tick (rev): cheap (a few hundred heightAt reads). The tunnels passed in are never mutated.
// PURE (no three, no react).

import { TUNNEL_H, TUNNEL_WALK, boreAt, type RegionTunnel } from '../region'
import { fitBoreMouths, SEAT_TOP, SEAT_REACH } from './passage-fit'

export const GUIDE_REACH = 40, GUIDE_STEP = 2.5, PORTAL_WING = 6.5

/** (offset, height) round the lining, left wall foot -> crown -> right wall foot: the page's Tunnels profile */
export function boreProfile(hw: number): [number, number][] {
  const spring = 4.2, rise = TUNNEL_H - spring, out: [number, number][] = [[-hw, -0.2], [-hw, spring]]
  for (let k = 1; k < 8; k++) { const a = Math.PI * k / 8; out.push([-Math.cos(a) * hw, spring + Math.sin(a) * rise]) }
  out.push([hw, spring], [hw, -0.2])
  return out
}

export interface GuideMouth { tunnel: string; end: 0 | 1; x: number; y: number; z: number; face: number | null; faceX: number; faceY: number; faceZ: number }
export interface BoreGuide { tris: number[]; edges: number[]; mouths: GuideMouth[] }

export function boreGuide(tunnels: readonly RegionTunnel[], heightAt: (x: number, z: number) => number): BoreGuide {
  const ts: RegionTunnel[] = tunnels.map(t => ({ ...t, pts: t.pts.map(p => [...p] as typeof p) }))
  fitBoreMouths({ heightAt, meta: { network: { tunnels: ts } } } as never)
  const tris: number[] = [], edges: number[] = [], mouths: GuideMouth[] = []
  for (const t of ts) {
    if (t.pts.length < 2) continue
    let len = 0; for (let k = 1; k < t.pts.length; k++) len += Math.hypot(t.pts[k][0] - t.pts[k - 1][0], t.pts[k][1] - t.pts[k - 1][1])
    const hw = t.width / 2 + TUNNEL_WALK, prof = boreProfile(hw)
    for (const end of [0, 1] as const) {
      const sOf = (d: number) => (end === 0 ? Math.min(len, d) : Math.max(0, len - d))
      // a station d metres in from this mouth: centre, floor, and the inward axis
      const st = (d: number) => {
        const q = boreAt(t, sOf(d)), q2 = boreAt(t, sOf(d + 0.5))
        const L = Math.hypot(q2.x - q.x, q2.z - q.z) || 1
        return { x: q.x, y: q.y, z: q.z, ux: (q2.x - q.x) / L, uz: (q2.z - q.z) / L }
      }
      type St = ReturnType<typeof st>
      // offset o to the LEFT of the inward axis, height h over the floor
      const at = (q: St, o: number, h: number) => [q.x - q.uz * o, q.y + h, q.z + q.ux * o]
      const ring = (q: St) => { for (let m = 0; m < prof.length - 1; m++) edges.push(...at(q, prof[m][0], prof[m][1]), ...at(q, prof[m + 1][0], prof[m + 1][1])) }
      const reach = Math.min(GUIDE_REACH, len / 2)
      let A = st(0)
      ring(A)
      for (let d = GUIDE_STEP; d <= reach + 1e-6; d += GUIDE_STEP) {
        const B = st(d)
        for (let m = 0; m < prof.length - 1; m++) {
          const [o0, h0] = prof[m], [o1, h1] = prof[m + 1]
          tris.push(...at(A, o0, h0), ...at(B, o0, h0), ...at(B, o1, h1), ...at(A, o0, h0), ...at(B, o1, h1), ...at(A, o1, h1))
        }
        tris.push(...at(A, -hw, 0.05), ...at(B, -hw, 0.05), ...at(B, hw, 0.05), ...at(A, -hw, 0.05), ...at(B, hw, 0.05), ...at(A, hw, 0.05))   // the floor
        A = B
      }
      ring(A)
      // the face, by seatBoreMouths' own rule: where the hill first stands SEAT_TOP over the floor along the axis
      let face: number | null = null
      for (let d = 0; d <= SEAT_REACH; d += 0.5) { const q = st(d), g = heightAt(q.x, q.z); if (Number.isFinite(g) && g - q.y >= SEAT_TOP) { face = d; break } }
      const F = st(face ?? 0), wide = hw + PORTAL_WING, top = SEAT_TOP + 1
      if (face !== null) {
        ring(F)
        const c = [at(F, -wide, -1.5), at(F, -wide, top), at(F, wide, top), at(F, wide, -1.5)]
        for (let k = 0; k < 4; k++) edges.push(...c[k], ...c[(k + 1) % 4])
      }
      const m0 = st(0)
      mouths.push({ tunnel: t.id, end, x: m0.x, y: m0.y, z: m0.z, face, faceX: F.x, faceY: F.y, faceZ: F.z })
    }
  }
  return { tris, edges, mouths }
}
