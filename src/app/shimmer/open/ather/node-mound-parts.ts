// ── BETA M293 s5: an infected node's five drips, one geometry (were five cone meshes on the mound's material: 5 draws -> 1).
// Same cones, same places (combat-layer.tsx NodeMound); pure so node-mound-parts.test.ts can compare them triangle for triangle.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const DRIPS: readonly (readonly [number, number])[] = [[2.6, 0.4], [-2.2, 1.9], [0.6, -2.9], [-3.4, -1.2], [3.6, -2.4]]
/** the k-th drip as the old JSX placed it: a cone (0.32, 1.4 or 2.2 tall, 5 sides) at (x, 0.5 + (k % 3) * 0.2, z) */
export const dripCone = (k: number) => new THREE.ConeGeometry(0.32, 1.4 + (k % 2) * 0.8, 5)
export const dripAt = (k: number): [number, number, number] => [DRIPS[k][0], 0.5 + (k % 3) * 0.2, DRIPS[k][1]]
let shared: THREE.BufferGeometry | null = null
/** the five drips baked into one geometry in the mound group's frame (built once, shared by every mound, never disposed) */
export function dripsGeometry(): THREE.BufferGeometry {
  if (!shared) {
    const gs = DRIPS.map((_, k) => dripCone(k).translate(...dripAt(k)))
    shared = mergeGeometries(gs)!
    gs.forEach(g => g.dispose())
  }
  return shared
}
