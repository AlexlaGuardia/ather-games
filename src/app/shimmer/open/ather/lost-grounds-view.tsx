'use client'
// BETA M384 s1: the lost grounds drawn (lost-grounds.ts builds them; ?lostgrounds=1). The Lingston carnival kit left to rot: rag
// canvas, grey troupe wood, dead grey cells; no gold kerb, no lamps. Each ground = two instanced meshes per shape (box / cylinder)
// for the still parts, and one turning group (the ride) about the hub, whose angle follows its wake (wakeAngle). The cell glows
// while the ride is awake.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { awake, wakeAngle, type LostMat, type LostPart, type LostRuin, type Wake } from './lost-grounds'

const TINT: Record<LostMat, string> = {
  wood: '#7a756c', rag: '#a9a39a', rose: '#a88a86', metal: '#6f7175', cell: '#8d9096', seat: '#857e78', clock: '#b5b0a4',
}
const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 14)

function Parts({ parts, at }: { parts: readonly LostPart[]; at: { x: number; y: number; z: number } }) {
  const boxes = useMemo(() => parts.filter(p => !p.round && p.mat !== 'cell'), [parts])
  const cyls = useMemo(() => parts.filter(p => p.round && p.mat !== 'cell'), [parts])
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ flatShading: true }), [])
  useEffect(() => () => mat.dispose(), [mat])
  const rb = useRef<THREE.InstancedMesh>(null), rc = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color()
    for (const [m, list] of [[rb.current, boxes], [rc.current, cyls]] as const) {
      if (!m) continue
      list.forEach((p, i) => {
        o.position.set(p.x - at.x, p.y - at.y, p.z - at.z); o.rotation.set(p.rx, p.ry, p.rz); o.scale.set(p.sx, p.sy, p.sz); o.updateMatrix()
        m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(TINT[p.mat]))
      })
      m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.computeBoundingSphere()
    }
  }, [boxes, cyls, at])
  return <>
    {boxes.length > 0 && <instancedMesh ref={rb} args={[box, mat, boxes.length]} castShadow receiveShadow />}
    {cyls.length > 0 && <instancedMesh ref={rc} args={[cyl, mat, cyls.length]} castShadow receiveShadow />}
  </>
}

function Ground({ ruin, wake, now }: { ruin: LostRuin; wake: Wake | undefined; now: () => number }) {
  const still = useMemo(() => ruin.parts.filter(p => !p.turns), [ruin])
  const turns = useMemo(() => ruin.parts.filter(p => p.turns), [ruin])
  const cell = useMemo(() => ruin.parts.find(p => p.mat === 'cell')!, [ruin])
  const spin = useRef<THREE.Group>(null), cellMat = useRef<THREE.MeshLambertMaterial>(null)
  const wakeRef = useRef(wake); wakeRef.current = wake
  useFrame(() => {
    const w = wakeRef.current, t = now()
    if (spin.current) spin.current.rotation.y = w ? wakeAngle(w, t) : 0
    const m = cellMat.current
    if (m) { const on = awake(w, t); m.emissive.set(on ? '#7fe8ff' : '#000000'); m.emissiveIntensity = on ? 1.4 : 0; m.color.set(on ? '#bff4ff' : TINT.cell) }
  })
  const h = ruin.hub
  return (
    <group position={[h.x, h.y, h.z]} name={`m384-${ruin.site.id}`}>
      <Parts parts={still} at={h} />
      <group ref={spin}><Parts parts={turns} at={h} /></group>
      <mesh position={[cell.x - h.x, cell.y - h.y, cell.z - h.z]} scale={[cell.sx, cell.sy, cell.sz]} geometry={cyl}>
        <meshLambertMaterial ref={cellMat} color={TINT.cell} />
      </mesh>
    </group>
  )
}

/** every ruin, always (5 grounds x 3 draw calls; they are landmarks, read from a distance) */
export function LostGroundsView({ ruins, wakes, now }: { ruins: readonly LostRuin[]; wakes: Readonly<Record<string, Wake>>; now: () => number }) {
  useEffect(() => {
    const w = window as unknown as { __lostGrounds?: unknown }
    // read-only probe (scripts/m384-lost-grounds-check.mts)
    w.__lostGrounds = () => ruins.map(r => ({ id: r.site.id, n: r.site.n, ride: r.site.ride, nest: r.site.nest, x: r.hub.x, y: r.hub.y, z: r.hub.z, parts: r.parts.length, solids: r.solids.length }))
    return () => { delete w.__lostGrounds }
  }, [ruins])
  return <>{ruins.map(r => <Ground key={r.site.id} ruin={r} wake={wakes[r.site.id]} now={now} />)}</>
}
