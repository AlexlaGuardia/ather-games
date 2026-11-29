// BETA M299 (2026-11-29): a flat roof over a non-rectangular room was one <mesh><boxGeometry/></mesh> PER CELL (roofMesh's
// slabs): ~60 draw calls for one roof, the Glade's top offender (its gardens' houses). Same boxes, same places, one material
// (lambert ROOF): merged into ONE geometry = one draw. Pure (no React) so the test rebuilds the old meshes and compares.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Slab = { x0: number; x1: number; z0: number; z1: number }
/** the slab's box exactly as the old JSX built it: boxGeometry [w, 0.22, d] at the slab's centre, y + 0.11 */
export function slabBox(r: Slab, y: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(r.x1 - r.x0, 0.22, r.z1 - r.z0)
  g.translate((r.x0 + r.x1) / 2, y + 0.11, (r.z0 + r.z1) / 2)
  return g
}
/** every slab as one geometry (null when there are none); groups dropped: one material, one draw */
export function slabsGeometry(slabs: readonly Slab[], y: number): THREE.BufferGeometry | null {
  if (!slabs.length) return null
  const parts = slabs.map(r => slabBox(r, y))
  const g = parts.length === 1 ? parts[0] : mergeGeometries(parts, false)
  if (parts.length > 1) parts.forEach(p => p.dispose())
  if (!g) return null
  g.clearGroups(); g.computeBoundingSphere()
  return g
}
