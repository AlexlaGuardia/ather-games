'use client'
// ── THE RINSTICK IN THE MITT (BETA M82 s2) ────────────────────────────────────────────────────────────────────────────────
// One rod, drawn as a child of the right mitt (open-hands portals `held` into it), so it moves with every pose and every
// authored action (fp-actions.ts). The hands tuner draws the SAME prop, so what Alex tunes there is what the game shows.
// Hand-local numbers: at rest the mitt's +y points ahead of the eye; the rig scales the hand x2, so 0.46 here is ~0.9 m.
//
// The line (rinning-fx.tsx) leaves from the rod's TIP: `heldRodTip` gives its world position this frame, or false when no
// rod is in a visible mitt (third person, a world without first-person hands like the continent), and the line falls back to
// its old camera-fixed rod.
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { ORDER } from './open-hands'
import { FP, FP_DEFAULTS, fpGrip, loadFpTune, setFpTune, ROD_LEGACY_KEY, type FpTune } from './fp-hands-pose'

/** THE GRIP (Alex 11-22: "the rinnstick and the hand can be moved independently.. which makes it hard to get it right"): where the
 *  rod sits IN the mitt, set in the hands tuner (Rinnstick, and Actions › Grip), so every pose after only moves the hand and the rod
 *  rides it. Hand-local metres / radians. ★ M562 s2 (Alex 12-11 eve): these live in the ONE hands tune now (FP ROD_*, the
 *  open:hands-tune.v1 JSON), so Copy values carries them; ROD is a view onto FP, and the old open:rod-grip.v1 is read as a fallback. */
export interface RodGrip { x: number; y: number; z: number; tilt: number; turn: number; roll: number; len: number }
const ROD_FP: Record<keyof RodGrip, keyof FpTune> = { x: 'ROD_X', y: 'ROD_Y', z: 'ROD_Z', tilt: 'ROD_TILT', turn: 'ROD_TURN', roll: 'ROD_ROLL', len: 'ROD_LEN' }
export const ROD_KEYS = Object.keys(ROD_FP) as (keyof RodGrip)[]
export const ROD_DEFAULTS: Readonly<RodGrip> = Object.fromEntries(ROD_KEYS.map(k => [k, FP_DEFAULTS[ROD_FP[k]]])) as unknown as RodGrip
export const ROD = {} as RodGrip
for (const k of ROD_KEYS) Object.defineProperty(ROD, k, { enumerable: true, get: () => FP[ROD_FP[k]], set: (v: number) => { FP[ROD_FP[k]] = v } })
export function loadRodGrip(): void { loadFpTune() }
export function setRodGrip(patch: Partial<RodGrip>): void {
  setFpTune(Object.fromEntries(ROD_KEYS.filter(k => typeof patch[k] === 'number' && Number.isFinite(patch[k])).map(k => [ROD_FP[k], patch[k]])) as Partial<FpTune>)
}
export function resetRodGrip(): void {
  try { localStorage.removeItem(ROD_LEGACY_KEY) } catch { /* */ }
  setRodGrip({ ...ROD_DEFAULTS })
  // M562 s4: and the fingers round it (GRIP_CURL_*), which live with the grip in the tuner
  setFpTune({ GRIP_CURL_INDEX: FP_DEFAULTS.GRIP_CURL_INDEX, GRIP_CURL_MIDDLE: FP_DEFAULTS.GRIP_CURL_MIDDLE, GRIP_CURL_FLIPPER: FP_DEFAULTS.GRIP_CURL_FLIPPER, GRIP_CURL_THUMB: FP_DEFAULTS.GRIP_CURL_THUMB })
}
const live = { tip: null as THREE.Object3D | null }

/** the rod tip's world position into `out`, from the transforms as they stand NOW (the hands were posed this frame) */
export function heldRodTip(out: THREE.Vector3): boolean {
  const t = live.tip
  if (!t) return false
  for (let o: THREE.Object3D | null = t; o; o = o.parent) if (!o.visible) return false
  t.updateWorldMatrix(true, false)
  t.getWorldPosition(out)
  return true
}

export function HeldRod() {
  const tip = useRef<THREE.Object3D>(null), grip = useRef<THREE.Group>(null), shaft = useRef<THREE.Mesh>(null)
  // the grip is read every frame, so a tuner slider moves the rod in the mitt at once
  useFrame(() => {
    const g = grip.current, m = shaft.current, t = tip.current; if (!g || !m || !t) return
    g.position.set(ROD.x, ROD.y, ROD.z); g.rotation.set(ROD.tilt, ROD.turn, ROD.roll)
    m.position.set(0, ROD.len / 2, 0); m.scale.set(1, ROD.len / ROD_DEFAULTS.len, 1); t.position.set(0, ROD.len, 0)
  })
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#9a8160', roughness: 0.8, transparent: true, opacity: 1 }), [])
  useEffect(() => {
    loadRodGrip()
    fpGrip.rod++   // M562 s4: the right mitt closes round the rod (GRIP_CURL_*) while it is drawn
    const t = tip.current; live.tip = t
    // probe for checks (reading only): the tip's world position, or null when no rod is in a visible mitt
    ;(window as unknown as { __heldRod?: unknown }).__heldRod = { tip: () => { const v = new THREE.Vector3(); return heldRodTip(v) ? { x: v.x, y: v.y, z: v.z } : null } }
    return () => { fpGrip.rod = Math.max(0, fpGrip.rod - 1); if (live.tip === t) live.tip = null; mat.dispose() }
  }, [mat])
  return (
    <group ref={grip} position={[ROD.x, ROD.y, ROD.z]} rotation={[ROD.tilt, ROD.turn, ROD.roll]}>
      <mesh ref={shaft} material={mat} position={[0, ROD.len / 2, 0]} renderOrder={ORDER} frustumCulled={false}><cylinderGeometry args={[0.0035, 0.007, ROD_DEFAULTS.len, 6]} /></mesh>
      <object3D ref={tip} position={[0, ROD.len, 0]} />
    </group>
  )
}
