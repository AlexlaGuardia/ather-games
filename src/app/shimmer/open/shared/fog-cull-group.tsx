'use client'
// ── BETA M293 s5: <FogCull> applies shared/fog-cull.ts to a GROUP of props (settlements, tents, the hall, lots, figures) ──────
// Each DIRECT child object (a settlement, a tent, a house, a Moglin's group) is judged on its own world bounding sphere, a few
// times a second (or at once after a long camera step), never per mesh per frame. A child that holds a material with fog off
// (a ShaderMaterial, a fog:false glow) is never hidden: the fog does not paint it out, so hiding it would be a visible change.
// Only `visible` is flipped, and only on children this group hid; nothing is unmounted, so state, rigs and picks are untouched.
import { useEffect, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { DAY } from './sky-palette'
import { LEVERS, qualityTier } from './quality'   // M310 s2
import { dueCheck, fogCullDistance } from './fog-cull'
import { applyFogCull } from './fog-cull-apply'

/** what the fog cull is doing now, summed over every <FogCull> (the checks read window.__fogCull) */
const tally = new Map<object, { kids: number; hidden: number }>()
const publish = () => {
  if (typeof window === 'undefined') return
  let kids = 0, hidden = 0
  for (const t of tally.values()) { kids += t.kids; hidden += t.hidden }
  ;(window as unknown as { __fogCull?: unknown }).__fogCull = { groups: tally.size, kids, hidden }
}

const eye = new THREE.Vector3()

export function FogCull({ children }: { children: ReactNode }) {
  const g = useRef<THREE.Group>(null)
  const hid = useRef(new WeakSet<THREE.Object3D>())
  const last = useRef({ t: Infinity, x: 0, y: 0, z: 0 })
  const key = useRef({})
  useFrame(({ camera, scene }, dt) => {
    const grp = g.current, L = last.current
    if (!grp) return
    const p = camera.getWorldPosition(eye), dx = p.x - L.x, dy = p.y - L.y, dz = p.z - L.z
    L.t += dt
    if (!dueCheck(L.t, dx * dx + dy * dy + dz * dz)) return
    L.t = 0; L.x = p.x; L.y = p.y; L.z = p.z
    const fog = scene.fog instanceof THREE.Fog ? Math.max(scene.fog.far, DAY.fogFar * LEVERS[qualityTier()].drawMul) : null   // the Wilds fog never reaches past DAY.fogFar (x the tier's drawMul, M310 s2)
    const cam = camera as THREE.PerspectiveCamera
    const cull = cam.isPerspectiveCamera && cam.zoom >= 1 ? fogCullDistance(fog, cam.fov, cam.aspect) : Infinity   // zoom >= 1 only narrows the view
    const hidden = applyFogCull(grp, p, cull, hid.current)
    tally.set(key.current, { kids: grp.children.length, hidden }); publish()
  })
  useEffect(() => { const k = key.current; return () => { tally.delete(k); publish() } }, [])
  return <group ref={g}>{children}</group>
}
