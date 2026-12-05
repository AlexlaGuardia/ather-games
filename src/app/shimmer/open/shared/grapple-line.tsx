'use client'
// BETA M440: Tidal Arms' line while it reels (shared/grapple.ts): a water ribbon from the keeper's hand to the latch point, a
// bright core inside a soft sleeve, rippling along its length. The page writes GRAPPLE_LINE each walker frame; this only draws it.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

export const GRAPPLE_LINE = { on: false, from: { x: 0, y: 0, z: 0 }, to: { x: 0, y: 0, z: 0 }, colour: '#7fd4ff' }
const SEG = 16

export function GrappleLine() {
  const core = useRef<THREE.Mesh>(null), sleeve = useRef<THREE.Mesh>(null)
  const geo = useMemo(() => {   // a unit cylinder along +y (0..1), segmented so it can ripple
    const g = new THREE.CylinderGeometry(1, 1, 1, 6, SEG, true); g.translate(0, 0.5, 0); return g
  }, [])
  const base = useMemo(() => Float32Array.from(geo.attributes.position.array as Float32Array), [geo])
  const mats = useMemo(() => [
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false }),
    new THREE.MeshBasicMaterial({ color: '#7fd4ff', transparent: true, opacity: 0.4, depthWrite: false }),
  ], [])
  const a = useMemo(() => new THREE.Vector3(), []), b = useMemo(() => new THREE.Vector3(), []), up = useMemo(() => new THREE.Vector3(0, 1, 0), [])
  useFrame(({ clock }) => {
    const L = GRAPPLE_LINE, on = L.on
    for (const m of [core.current, sleeve.current]) if (m) m.visible = on
    if (!on || !core.current || !sleeve.current) return
    a.set(L.from.x, L.from.y, L.from.z); b.set(L.to.x, L.to.y, L.to.z)
    const len = a.distanceTo(b); if (len < 1e-3) return
    // ripple: each ring of the tube swells and sways a little, travelling toward the latch
    const pos = geo.attributes.position as THREE.BufferAttribute, t = clock.elapsedTime
    for (let i = 0; i < pos.count; i++) {
      const y = base[i * 3 + 1], w = 1 + 0.35 * Math.sin(y * 18 - t * 22)
      pos.setXYZ(i, base[i * 3] * w + Math.sin(y * 9 - t * 14) * 0.6, y, base[i * 3 + 2] * w)
    }
    pos.needsUpdate = true
    mats[1].color.set(L.colour)
    for (const [m, r] of [[core.current, 0.035], [sleeve.current, 0.09]] as const) {
      m.position.copy(a); m.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize()); m.scale.set(r, len, r)
    }
  })
  return <group>
    <mesh ref={core} geometry={geo} material={mats[0]} visible={false} frustumCulled={false} renderOrder={5} />
    <mesh ref={sleeve} geometry={geo} material={mats[1]} visible={false} frustumCulled={false} renderOrder={4} />
  </group>
}
