'use client'
// ── BETA M131 s1: a ROOTWALKER, GRAYBOX (?rootwalkers=1) ──────────────────────────────────────────────────────────────────────
// A body of earth, roots and broken garden stone (canon a357565), in plain primitives until the assets lane's models land: a heavy
// earth trunk, root legs, two long root arms, and on some a broken slab of garden stone (the piece of the garden it carries). The
// tells are the sim's: a SLAM raises both arms and lays a strip on the ground along its line (the 5 m it will land on); a SNATCH
// throws one arm out toward the keeper. Look only: the body hit is combat.ts's (a walker's spheres at ROOT.scale).
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Combat } from './combat'
import { ROOT } from './rootwalkers'

const EARTH = '#5b4a36', ROOTC = '#3f3122', STONE = '#8b8a80', TELL = '#c9a25a'
let geos: { trunk: THREE.BufferGeometry; leg: THREE.BufferGeometry; arm: THREE.BufferGeometry; slab: THREE.BufferGeometry; strip: THREE.BufferGeometry } | null = null
const G = () => geos ??= {
  trunk: new THREE.DodecahedronGeometry(0.62, 0),
  leg: new THREE.CylinderGeometry(0.13, 0.22, 0.8, 6),
  arm: new THREE.CylinderGeometry(0.07, 0.15, 1.25, 5),
  slab: new THREE.BoxGeometry(0.75, 0.12, 0.5),
  strip: (() => { const g = new THREE.PlaneGeometry(ROOT.slam.halfW * 2, ROOT.slam.reach); g.rotateX(-Math.PI / 2); g.translate(0, 0.05, ROOT.slam.reach / 2); return g })(),
}
let mats: { earth: THREE.MeshStandardMaterial; root: THREE.MeshStandardMaterial; stone: THREE.MeshStandardMaterial } | null = null
const M = () => mats ??= {
  earth: new THREE.MeshStandardMaterial({ color: EARTH, roughness: 0.95, flatShading: true }),
  root: new THREE.MeshStandardMaterial({ color: ROOTC, roughness: 0.9, flatShading: true }),
  stone: new THREE.MeshStandardMaterial({ color: STONE, roughness: 0.85, flatShading: true }),
}

export function RootwalkerBody({ c, id }: { c: React.MutableRefObject<Combat>; id: number }) {
  const g = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null), armL = useRef<THREE.Group>(null), armR = useRef<THREE.Group>(null)
  const strip = useRef<THREE.Mesh>(null), stripMat = useMemo(() => new THREE.MeshBasicMaterial({ color: TELL, transparent: true, opacity: 0, depthWrite: false }), [])
  const geo = G(), mat = M(), slab = id % 3 !== 0   // two in three carry a piece of their garden
  useFrame(({ clock }) => {
    const h = c.current.hollows.find(k => k.id === id); if (!h || !g.current || !body.current) return
    g.current.position.set(h.x, h.y, h.z)
    body.current.rotation.y = h.yaw
    const t = clock.elapsedTime + id * 0.7, walk = h.state === 'wander' || h.state === 'chase' ? 1 : 0
    body.current.position.y = Math.abs(Math.sin(t * 2.2)) * 0.06 * walk
    body.current.rotation.z = Math.sin(t * 1.1) * 0.08 * walk   // the shamble: a heavy side-to-side lurch
    const act = h.root?.act, p = h.state === 'windup' ? 1 - Math.max(0, h.t) / (act === 'snatch' ? ROOT.snatch.windup : ROOT.slam.windup) : 0
    const slamUp = act === 'slam' ? p : 0, reach = act === 'snatch' ? p : 0
    if (armL.current) armL.current.rotation.x = -0.25 - slamUp * 2.4
    if (armR.current) armR.current.rotation.x = -0.25 - slamUp * 2.4 - reach * 1.35
    if (armR.current) armR.current.scale.y = 1 + reach * 1.6
    if (h.state === 'recover' && armL.current && armR.current) { armL.current.rotation.x = -1.3; armR.current.rotation.x = -1.3 }   // after a slam, the arms are in the ground
    if (strip.current) { strip.current.visible = act === 'slam'; strip.current.rotation.y = Math.atan2(h.root?.ax ?? 0, h.root?.az ?? 1); stripMat.opacity = 0.15 + 0.45 * slamUp }
  })
  const s = ROOT.scale
  return (
    <group ref={g}>
      <mesh ref={strip} geometry={geo.strip} material={stripMat} visible={false} dispose={null} />
      <group ref={body} scale={s}>
        <mesh geometry={geo.trunk} material={mat.earth} position={[0, 1.05, 0]} scale={[1, 1.15, 0.85]} dispose={null} />
        <mesh geometry={geo.trunk} material={mat.earth} position={[0, 1.62, 0.08]} scale={0.48} dispose={null} />
        <mesh geometry={geo.leg} material={mat.root} position={[-0.26, 0.4, 0]} rotation={[0, 0, 0.12]} dispose={null} />
        <mesh geometry={geo.leg} material={mat.root} position={[0.26, 0.4, 0]} rotation={[0, 0, -0.12]} dispose={null} />
        <group ref={armL} position={[-0.6, 1.35, 0.05]}><mesh geometry={geo.arm} material={mat.root} position={[0, -0.6, 0]} dispose={null} /></group>
        <group ref={armR} position={[0.6, 1.35, 0.05]}><mesh geometry={geo.arm} material={mat.root} position={[0, -0.6, 0]} dispose={null} /></group>
        {slab && <mesh geometry={geo.slab} material={mat.stone} position={[0.05, 1.5, -0.42]} rotation={[0.5, 0.3, 0.1]} dispose={null} />}
      </group>
    </group>
  )
}
