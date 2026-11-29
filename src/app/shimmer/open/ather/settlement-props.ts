// THE SETTLEMENT BLOCKOUT PROPS AS DATA (BETA M293 s3, 2026-11-29): a settlement's knoll, doors + door lamps, well and signpost,
// a Burrfolk stall's stumps/plank/bundles/pack, the camp's heap of packs. The exact primitives, places and colours network-scene.tsx
// drew as one <mesh> each, now merged per material by shared/static-merge.ts (~24 calls a settlement -> 5, a stall 9 -> 2, the
// heap 4 -> 1). Pure (no React): settlement-props.test.ts rebuilds the old meshes and proves the merged ones identical.
import * as THREE from 'three'
import type { StaticKind, StaticPart } from '../shared/static-merge'

export const h01 = (s: string, k: number) => { let h = 2166136261 ^ k; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h >>> 0) % 10000) / 10000 }

// M293 s3: the same primitives as DATA (shared/static-merge.ts), merged per material: ~24 draw calls a settlement -> 5
const BOX = (w: number, h: number, d: number) => () => new THREE.BoxGeometry(w, h, d)
const SPH = (...a: ConstructorParameters<typeof THREE.SphereGeometry>) => () => new THREE.SphereGeometry(...a)
const CYL = (...a: ConstructorParameters<typeof THREE.CylinderGeometry>) => () => new THREE.CylinderGeometry(...a)
const LAMP_GLOW: StaticKind = { emissive: '#ffcf6a', ei: 0.9 }
export function settlementParts(id: string): StaticPart[] {
  const doors = 3 + Math.floor(h01(id, 1) * 3), turn = h01(id, 2) * Math.PI * 2
  const parts: StaticPart[] = [
    // the knoll the folk dug into
    { g: SPH(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), p: [0, -1.2, -6], s: [11, 5.2, 8], c: '#7fae5a', k: { flat: true } },
  ]
  for (let k = 0; k < doors; k++) {
    const a = -0.9 + (k / Math.max(1, doors - 1)) * 1.8, dx = Math.sin(a) * 10.4, dz = -6 + Math.cos(a) * 7.2
    const frames = [{ p: [dx, 0.05, dz] as const, r: [0, a, 0] as const }]
    parts.push(
      { g: () => new THREE.CircleGeometry(1.05, 16), p: [0, 1.05, 0.05], frames, c: '#5a3d26' },
      { g: () => new THREE.RingGeometry(1.05, 1.32, 16), p: [0, 1.05, 0.02], frames, c: '#a48a64' },
      { g: SPH(0.07, 6, 5), p: [0.55, 1.0, 0.12], frames, c: '#f4d58a', k: { basic: true } },
      { g: CYL(0.05, 0.05, 1.8, 5), p: [1.7, 0.9, 0.6], frames, c: '#6b4a30' },
      { g: SPH(0.2, 8, 6), p: [1.7, 1.9, 0.6], frames, c: '#ffe6a6', k: LAMP_GLOW },
    )
  }
  // the well in the green before the doors
  const well = [{ p: [0, 0, 5] as const }]
  parts.push(
    { g: CYL(1.1, 1.2, 0.9, 12, 1, true), p: [0, 0.45, 0], frames: well, c: '#9c9384', k: { flat: true, double: true } },
    { g: () => new THREE.CircleGeometry(1.05, 12), p: [0, 0.3, 0], frames: well, c: '#3d5a6e' },
    ...[-1, 1].map((side): StaticPart => ({ g: BOX(0.14, 1.8, 0.14), p: [side * 1.05, 1.3, 0], frames: well, c: '#6b4a30' })),
    { g: CYL(0.07, 0.07, 2.3, 6), p: [0, 2.25, 0], r: [0, 0, Math.PI / 2], frames: well, c: '#6b4a30' },
  )
  // the signpost: the place's name is spoken on the message line as you walk in
  const post = [{ p: [7, 0, 10] as const, r: [0, -turn, 0] as const }]
  parts.push(
    { g: CYL(0.08, 0.1, 2.2, 6), p: [0, 1.1, 0], frames: post, c: '#6b4a30' },
    { g: BOX(1.6, 0.45, 0.08), p: [0, 1.85, 0.1], frames: post, c: '#b89a6a' },
  )
  return parts
}
/** M293 s3: the stall's plank, stumps, bundles and pack as data (merged per material: 9 draw calls -> 2; the Moglin stays its own) */
export function stallParts(): StaticPart[] {
  const pack = [{ p: [0, 0, -0.1] as const }]
  return [
    ...[-0.75, 0.75].map((sx): StaticPart => ({ g: CYL(0.22, 0.26, 0.6, 8), p: [sx, 0.3, 0.9], c: '#7a5636' })),
    { g: BOX(2.1, 0.1, 0.6), p: [0, 0.65, 0.9], c: '#b89a6a' },
    ...([[-0.5, '#c9a46a'], [0.05, '#8a5aa8'], [0.55, '#6f8f5a']] as const).map(([bx, col]): StaticPart => ({ g: BOX(0.32, 0.24, 0.3), p: [bx, 0.82, 0.9], c: col })),
    // the pack: bundles tied to bundles, on its back
    { g: SPH(0.55, 10, 8), p: [0, 0.75, -0.5], frames: pack, c: '#9b7a4e', k: { flat: true } },
    { g: SPH(0.32, 8, 6), p: [0.25, 1.25, -0.55], frames: pack, c: '#7d6a8f', k: { flat: true } },
    { g: BOX(0.36, 0.3, 0.3), p: [-0.28, 1.15, -0.45], frames: pack, c: '#a6894f' },
  ]
}
/** M293 s3: the camp's heap of packs as data (4 draw calls -> 1) */
export const heapParts = (): StaticPart[] => ([[0, 0.5, 0, 0.9, '#9b7a4e'], [0.8, 0.4, 0.5, 0.6, '#7d6a8f'], [-0.7, 0.35, 0.6, 0.55, '#a6894f'], [0.2, 1.2, 0.1, 0.5, '#6f8f5a']] as const)
  .map(([x, yy, z, r, c]): StaticPart => ({ g: SPH(r, 10, 8), p: [x, yy, z], c, k: { flat: true } }))
