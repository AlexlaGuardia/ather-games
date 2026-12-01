'use client'
// BETA M357 s3 (?champ2=1): where the reworked champion's lobbed globs will land, drawn on the ground with the tells' own primitives
// (the warm warning ring + a fill that grows, as the slam's tell does): faint along the line while it winds the volley up, then one
// mark per glob in the air, filling as it falls. A guest draws its ghost copies of the host's volley the same way.
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Combat } from './combat'
import { allChamps } from './champion'
import { VOLLEY2, volleyMarks } from './champ-moves'

const MAX = 27   // three volleys in the air at once
export function VolleyMarks({ c, heightAt }: { c: React.MutableRefObject<Combat>; heightAt: (x: number, z: number) => number }) {
  const rings = useRef<(THREE.Mesh | null)[]>([]), fills = useRef<(THREE.Mesh | null)[]>([])
  useFrame(() => {
    const C = c.current, at: { x: number; z: number; p: number; pre: boolean }[] = []
    for (const ch of allChamps(C)) if (ch.root !== undefined && ch.state === 'windup' && ch.attack === 'volley') {
      for (const m of volleyMarks(ch.x, ch.z, ch.ax, ch.az)) at.push({ ...m, p: 0, pre: true })
    }
    for (const s of C.spits) if (s.lob) at.push({ x: s.lob.tx, z: s.lob.tz, p: Math.max(0, Math.min(1, 1 - (s.life - 1.5) / s.lob.t0)), pre: false })
    for (let i = 0; i < MAX; i++) {
      const r = rings.current[i], f = fills.current[i], m = at[i]
      if (r) r.visible = !!m
      if (f) f.visible = !!m && !m.pre
      if (!m || !r) continue
      const y = heightAt(m.x, m.z) + 0.13
      r.position.set(m.x, y, m.z); (r.material as THREE.MeshBasicMaterial).opacity = m.pre ? 0.3 : 0.85
      if (f) { f.position.set(m.x, y + 0.01, m.z); f.scale.setScalar(Math.max(0.01, m.p)) }
    }
  })
  const warm = { color: '#ffb36b', transparent: true, depthWrite: false, side: THREE.DoubleSide }
  const R = VOLLEY2.splashR
  return (
    <>
      {Array.from({ length: MAX }, (_, i) => (
        <group key={i}>
          <mesh ref={el => { rings.current[i] = el }} rotation-x={-Math.PI / 2} visible={false}><ringGeometry args={[R - 0.18, R, 28]} /><meshBasicMaterial {...warm} opacity={0.85} /></mesh>
          <mesh ref={el => { fills.current[i] = el }} rotation-x={-Math.PI / 2} visible={false}><circleGeometry args={[R, 28]} /><meshBasicMaterial {...warm} opacity={0.3} /></mesh>
        </group>
      ))}
    </>
  )
}
