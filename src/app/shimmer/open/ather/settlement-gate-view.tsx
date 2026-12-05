'use client'
// BETA M399 s2: the settlement gates in the Wilds, GRAYBOX (Alex 12-03: graybox is fine; the look goes to alex-look). Two posts and a
// lintel across the road at each gate (settlement-gates.ts); an OPEN gate glows in the gates' map colour, a SHUT one is grey stone
// with a bar across. Only gates within VIEW_R of the keeper are drawn (3 meshes each, shared geometry + materials).
import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Gate } from './settlement-gates'

const VIEW_R = 420, HALF_W = 4.2, POST_H = 6.2
let shared: { post: THREE.BoxGeometry; lintel: THREE.BoxGeometry; bar: THREE.BoxGeometry; open: THREE.MeshLambertMaterial; shut: THREE.MeshLambertMaterial } | null = null
const parts = () => (shared ??= {
  post: new THREE.BoxGeometry(0.9, POST_H, 0.9), lintel: new THREE.BoxGeometry(HALF_W * 2 + 1.4, 0.9, 1.1), bar: new THREE.BoxGeometry(HALF_W * 2, 0.5, 0.35),
  open: new THREE.MeshLambertMaterial({ color: '#c9a0ff', emissive: '#5d3f8a' }), shut: new THREE.MeshLambertMaterial({ color: '#6b6672' }),
})

export function SettlementGateView({ gates, heightAt, focus }: { gates: readonly Gate[]; heightAt: (x: number, z: number) => number; focus: React.MutableRefObject<{ x: number; z: number }> }) {
  const [near, setNear] = useState<string>('')
  const last = useRef(0)
  useFrame(({ clock }) => {
    if (clock.elapsedTime - last.current < 1) return
    last.current = clock.elapsedTime
    const f = focus.current, k = gates.filter(g => Math.hypot(g.x - f.x, g.z - f.z) < VIEW_R).map(g => `${g.id}:${g.open ? 1 : 0}`).join()
    if (k !== near) setNear(k)
  })
  const shown = useMemo(() => { const ids = new Set(near.split(',').map(s => s.split(':')[0])); return gates.filter(g => ids.has(g.id)) }, [near, gates])
  const P = parts()
  return (
    <>
      {shown.map(g => {
        const y = heightAt(g.x, g.z), m = g.open ? P.open : P.shut
        return (
          <group key={g.id} position={[g.x, Number.isFinite(y) ? y : 0, g.z]} rotation-y={Math.atan2(g.ox, g.oz)} userData={{ settlementGate: g.id, open: g.open }}>
            <mesh geometry={P.post} material={m} position={[-HALF_W, POST_H / 2, 0]} />
            <mesh geometry={P.post} material={m} position={[HALF_W, POST_H / 2, 0]} />
            <mesh geometry={P.lintel} material={m} position={[0, POST_H, 0]} />
            {!g.open && <mesh geometry={P.bar} material={m} position={[0, 1.6, 0]} />}
          </group>
        )
      })}
    </>
  )
}
