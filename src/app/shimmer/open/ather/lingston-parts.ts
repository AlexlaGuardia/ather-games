// ── BETA M293 s5: LINGSTON'S HALL + CLOCKTOWER AS DATA, merged per material (shared/static-merge.ts). The open hall's 16 columns,
// beam and roof halves, the dais, the tower's shaft, cap and face were one mesh + one draw each (23 lambert + 2 basic hands);
// same primitives, same place, same colour, now 2 draws. The counter (the attendants' sight probe names it) and the textured
// sign stay their own meshes. Pure: lingston-parts.test.ts checks every triangle against the old JSX.
import * as THREE from 'three'
import type { StaticPart } from '../shared/static-merge'
import { HALL, COUNTER, DAIS, CLOCKTOWER } from './lingston'

export const STONE = '#b9ad97', STONE_DK = '#8f846f', ROOF = '#7b4a35'
export type HallSpots = { cols: readonly { x: number; z: number; b: number }[]; roofY: number; daisY: number; ty: number; /** M383: false = leave the clock hands out (the hall draws them RUNNING, lingston-hall.tsx) */ hands?: boolean }

/** the hall + tower parts in the square's frame (the old JSX's meshes, in order) */
export function hallParts({ cols, roofY, daisY, ty, hands = true }: HallSpots): StaticPart[] {
  const out: StaticPart[] = []
  for (const { x, z, b } of cols) out.push({ g: () => new THREE.CylinderGeometry(0.32, 0.4, roofY - b + 0.3, 10), p: [x, (b + roofY) / 2, z], c: STONE })
  out.push({ g: () => new THREE.BoxGeometry(HALL.w + 0.8, 0.5, HALL.d + 0.8), p: [HALL.x, roofY + 0.25, HALL.z], c: STONE_DK })
  for (const s of [-1, 1]) out.push({ g: () => new THREE.BoxGeometry(HALL.w + 1.6, 0.25, HALL.d / 2 + 1.4), p: [HALL.x, roofY + 1.55, HALL.z + s * (HALL.d / 4 + 0.2)], r: [s * 0.48, 0, 0], c: ROOF })
  out.push({ g: () => new THREE.BoxGeometry(COUNTER.half * 2, DAIS.h + 0.6, DAIS.z0 - DAIS.z1), p: [0, daisY - (DAIS.h + 0.6) / 2, (DAIS.z0 + DAIS.z1) / 2], c: STONE_DK })
  const tower = { p: [CLOCKTOWER.x, ty, CLOCKTOWER.z] as const }, face = { p: [0, CLOCKTOWER.h - 2, CLOCKTOWER.w / 2 + 0.03] as const }
  out.push({ g: () => new THREE.BoxGeometry(CLOCKTOWER.w, CLOCKTOWER.h + 1, CLOCKTOWER.w), p: [0, CLOCKTOWER.h / 2 - 0.5, 0], frames: [tower], c: STONE_DK })
  out.push({ g: () => new THREE.ConeGeometry(CLOCKTOWER.w * 0.82, 3.4, 4), p: [0, CLOCKTOWER.h + 1.6, 0], frames: [tower], c: ROOF })
  out.push({ g: () => new THREE.CircleGeometry(1.25, 28), frames: [face, tower], c: '#efe6cf' })
  if (!hands) return out
  out.push({ g: () => new THREE.PlaneGeometry(0.1, 0.75), p: [0, 0.3, 0.02], r: [0, 0, 0.35], frames: [face, tower], c: '#2a2320', k: { basic: true } })
  out.push({ g: () => new THREE.PlaneGeometry(0.08, 0.95), p: [0.22, -0.3, 0.03], r: [0, 0, 2.6], frames: [face, tower], c: '#2a2320', k: { basic: true } })
  return out
}
