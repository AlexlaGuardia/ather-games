// ── THE BIG TOP AS DATA (BETA M293 s4, 2026-11-29) ────────────────────────────────────────────────────────────────────────
// The fair's big top (network-scene.tsx BigTop, RULED 11-17 look: thistle purple + down-white) was one mesh per primitive: three
// tents x 4, the door + awning, 6 bunting stakes, 96 bunting pennants, two lanterns x 2, the sign's posts = ~125 draw calls a
// tent, on every loaded tile (M293 s4 breakdown: 119 calls of the worst 1280 view). Same primitives, same places, same colours
// as data, merged per material setup by shared/static-merge.ts: 4 draws (+ the sign's own textured board).
// Frame: the BigTop's root group at [fair.x, ground, fair.z], UNROTATED (the tent rides frames turned by fair.yaw; the
// lanterns stand in world-aligned offsets from it, as they did). ★ PURE: no React, so the test rebuilds the old JSX against it.
import * as THREE from 'three'
import type { StaticKind, StaticPart } from '../shared/static-merge'
import { fairDoor, type Fair } from './network'

const THISTLE = new THREE.Color('#8a5aa8'), DOWN = new THREE.Color('#f3ecdf')
/** striped by panel: a cone or a cylinder whose faces alternate thistle and down (moved from network-scene.tsx unchanged) */
export function striped(geo: THREE.BufferGeometry, panels: number): THREE.BufferGeometry {
  const g = geo.toNonIndexed(), p = g.attributes.position, col = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i += 3) {
    const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3
    const k = Math.floor(((Math.atan2(cz, cx) + Math.PI) / (Math.PI * 2)) * panels) % 2, c = k ? THISTLE : DOWN
    for (let v = 0; v < 3; v++) col.set([c.r, c.g, c.b], (i + v) * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals()
  return g
}
type V3 = [number, number, number]
type Frame = { p?: V3; r?: V3 }
const DOUBLE: StaticKind = { double: true }
const POLE = '#6b4a30'
/** one tent (wall, roof, pole, pennant flag) in its frame chain (innermost first) */
function tent(frames: Frame[], r: number, wall: number, peak: number, panels = 24): StaticPart[] {
  return [
    { g: () => striped(new THREE.CylinderGeometry(r, r, wall, panels * 2, 1, true), panels), p: [0, wall / 2, 0], frames, c: '#ffffff', k: DOUBLE, vc: true },
    { g: () => striped(new THREE.ConeGeometry(r * 1.08, peak - wall, panels * 2, 1, true), panels), p: [0, wall + (peak - wall) / 2, 0], frames, c: '#ffffff', k: DOUBLE, vc: true },
    { g: () => new THREE.CylinderGeometry(0.12, 0.12, 2.8, 6), p: [0, peak + 1.4, 0], frames, c: POLE },
    { g: () => new THREE.PlaneGeometry(1.6, 0.8), p: [0.8, peak + 2.3, 0], frames, c: '#c9a2e0', k: DOUBLE },
  ]
}
/** where the sign's board stands in the tent frame (the board itself keeps its canvas texture, drawn on its own) */
export const SIGN_AT: V3 = [6.2, 0, 16.5]
export const BUNTING = 16
/** every primitive of one big top (sign = the banner board's posts too) */
export function bigTopParts(fair: Fair, sign: boolean): StaticPart[] {
  const T: Frame = { r: [0, fair.yaw, 0] }
  const out: StaticPart[] = [
    ...tent([T], 13, 5.5, 15),
    { g: () => new THREE.PlaneGeometry(4.2, 4.4), p: [0, 2.2, 13.05], frames: [T], c: '#2a1f2e', k: { basic: true } },
    { g: () => new THREE.PlaneGeometry(5.4, 2.6), p: [0, 4.7, 14.2], r: [-0.5, 0, 0], frames: [T], c: '#8a5aa8', k: DOUBLE },
    ...tent([{ p: [-19, 0, 4] }, T], 4, 2.4, 6.5, 10),
    ...tent([{ p: [18, 0, -3] }, T], 4.5, 2.6, 7, 10),
  ]
  if (sign) for (const x of [-1.5, 1.5]) out.push({ g: () => new THREE.CylinderGeometry(0.08, 0.1, 2.8, 5), p: [x, 1.4, 0], frames: [{ p: SIGN_AT }, T], c: POLE })
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3, sx = Math.sin(a) * 24, sz = Math.cos(a) * 24
    out.push({ g: () => new THREE.CylinderGeometry(0.08, 0.1, 3, 5), p: [sx, 1.5, sz], frames: [T], c: POLE })
    for (let k = 0; k < BUNTING; k++) {
      const t = (k + 0.5) / BUNTING, px = sx * t, pz = sz * t, py = 15 + (3 - 15) * t - Math.sin(t * Math.PI) * 2.2
      out.push({ g: () => new THREE.ConeGeometry(0.32, 0.55, 3), p: [px, py - 0.25, pz], r: [0, a, 0], frames: [T], c: k % 3 === 0 ? '#e7c766' : k % 3 === 1 ? '#8a5aa8' : '#f3ecdf' })
    }
  }
  // lanterns either side of the door's walk (world-aligned offsets from the root, as before)
  const d = fairDoor(fair)
  for (const side of [-1, 1]) {
    const L: Frame = { p: [d.x + Math.cos(fair.yaw) * 3.2 * side - fair.x, 0, d.z - Math.sin(fair.yaw) * 3.2 * side - fair.z] }
    out.push({ g: () => new THREE.CylinderGeometry(0.06, 0.06, 2.4, 5), p: [0, 1.2, 0], frames: [L], c: POLE })
    out.push({ g: () => new THREE.SphereGeometry(0.24, 8, 6), p: [0, 2.5, 0], frames: [L], c: '#ffe6a6', k: { emissive: '#ffcf6a', ei: 1 } })
  }
  return out
}
