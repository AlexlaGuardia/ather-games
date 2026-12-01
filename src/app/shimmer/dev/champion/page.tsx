'use client'
// THE CHAMPION BENCH (BETA M357 model slice 1): the reworked Hollow champion (open/ather/champion-body.ts, NOT wired into the
// game yet) beside a keeper for scale, in the surface the Wilds draw Hollows with (hollow-goop.ts), so Alex can pick A / B / C.
// ?v=A|B|C · ?pose=rooted|free · ?time=day|night · ?turn=<deg> (the champion's yaw) · ?cam=wide|eye (eye = a keeper's stance,
// looking up: the sky-blot read) · ?ground=9cc46a. window.__champBench = { calls(), tris }.
import { useEffect, useMemo, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { championGeometry, championTris, CHAMP_VARIANTS, type ChampPose, type ChampVariant } from '../../open/ather/champion-body'
import { sharedGoop } from '../../open/ather/hollow-goop'
import { buildKeeper, poseKeeper } from '../../open/shared/keeper-figure'
import { DEFAULT_LOOK } from '../../open/shared/keeper-look'
import { EYE_STAND } from '../../open/shared/locomotion'

type Q = { v: ChampVariant; pose: ChampPose; night: boolean; turn: number; eye: boolean; ground: string }

function Champion({ q, size }: { q: Q; size: number }) {
  const geo = useMemo(() => championGeometry(q.v, q.pose), [q.v, q.pose])
  const mat = useMemo(() => { const m = sharedGoop(q.ground).clone(); if (q.night) m.envMapIntensity = 0.3; return m }, [q.ground, q.night])
  useEffect(() => () => mat.dispose(), [mat])
  useEffect(() => { (window as unknown as { __champTris?: number }).__champTris = championTris(geo) }, [geo])
  return <group rotation-y={q.turn * Math.PI / 180} scale={size}><mesh geometry={geo} material={mat} dispose={null} /></group>
}
/** the leak it stands in: the ground drained grey in a ring round the column (no glow, only absence) */
function Leak({ size, pose, night }: { size: number; pose: ChampPose; night: boolean }) {
  const z = pose === 'free' ? -0.2 * size : 0
  return <group position-z={z}>
    <mesh position-y={0.012} rotation-x={-Math.PI / 2}><circleGeometry args={[size * 0.75, 40]} /><meshBasicMaterial color={night ? '#1a1c20' : '#77797c'} transparent opacity={0.55} depthWrite={false} /></mesh>
    <mesh position-y={0.016} rotation-x={-Math.PI / 2}><circleGeometry args={[size * 0.38, 40]} /><meshBasicMaterial color="#202124" transparent opacity={0.8} depthWrite={false} /></mesh>
  </group>
}
function Keeper({ x, z }: { x: number; z: number }) {
  const k = useMemo(() => { const b = buildKeeper(DEFAULT_LOOK); poseKeeper(b, 0.4, 0); return b }, [])
  return <primitive object={k.group} position={[x, 0, z]} rotation-y={-Math.PI / 2 - 0.5} />
}
/** night: a skyglow band at the horizon, stars, and a settlement's lamps far behind, so the body reads as the hole in them */
function NightSky() {
  const stars = useMemo(() => { const p: number[] = []; let s = 7
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 900; i++) { const a = r() * Math.PI - Math.PI, e = 0.05 + r() * 1.3, R = 120; p.push(Math.cos(e) * Math.sin(a) * R, Math.sin(e) * R, Math.cos(e) * Math.cos(a) * R) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g }, [])
  const glow = useMemo(() => { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d')!
    const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#0a0f24'); gr.addColorStop(0.55, '#1d2a52'); gr.addColorStop(0.8, '#4a5c8a'); gr.addColorStop(1, '#7d86a8')
    x.fillStyle = gr; x.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }, [])
  return <>
    <mesh position={[0, 30, -110]}><planeGeometry args={[400, 70]} /><meshBasicMaterial map={glow} depthWrite={false} /></mesh>
    <points geometry={stars}><pointsMaterial color="#dfe6ff" size={0.45} sizeAttenuation /></points>
    {[[-14, 1.6, -60], [-6, 2.4, -70], [3, 1.8, -55], [11, 2.2, -65], [19, 1.5, -58], [-22, 2, -62], [0, 9, -90], [7, 13, -95]].map(([x, y, z], i) =>
      <mesh key={i} position={[x, y, z]}><sphereGeometry args={[i > 5 ? 1.6 : 0.5, 10, 8]} /><meshBasicMaterial color={i > 5 ? '#c9d2ff' : '#ffc77a'} /></mesh>)}
  </>
}
function Rig({ q, size, keeperX }: { q: Q; size: number; keeperX: number }) {
  const { gl, camera } = useThree()
  useEffect(() => {
    if (q.eye) { camera.position.set(keeperX * 0.5, EYE_STAND, size * 2.1); camera.lookAt(0, size * 0.5, 0) }
    else { const free = q.pose === 'free', far = free ? 3.3 : 2.5, lx = free ? -0.28 : 0.12; camera.position.set(size * (lx + 0.48), size * 0.28, size * far); camera.lookAt(size * lx, size * 0.4, 0) }
    ;(window as unknown as { __champBench?: unknown }).__champBench = { calls: () => gl.info.render.calls, tris: () => (window as unknown as { __champTris?: number }).__champTris ?? 0 }
  }, [gl, camera, q.eye, q.pose, size, keeperX])
  return null
}
export default function ChampionBench() {
  const [q, setQ] = useState<Q | null>(null)
  useEffect(() => { const s = new URLSearchParams(window.location.search), v = (s.get('v') ?? 'A').toUpperCase() as ChampVariant
    setQ({ v: v in CHAMP_VARIANTS ? v : 'A', pose: s.get('pose') === 'free' ? 'free' : 'rooted', night: s.get('time') === 'night', turn: Number(s.get('turn') ?? 0), eye: s.get('cam') === 'eye', ground: '#' + (s.get('ground') ?? '9cc46a') }) }, [])
  const kh = useMemo(() => buildKeeper(DEFAULT_LOOK).height, [])
  if (!q) return null
  const S = CHAMP_VARIANTS[q.v], size = S.keepers * kh, keeperX = size * 0.62
  const sky = q.night ? '#0a0f24' : '#cfe3ef'
  return (
    <div style={{ height: '100dvh', position: 'relative' }} data-bench="champion">
      <Canvas camera={{ fov: 38, near: 0.1, far: 400 }}>
        <color attach="background" args={[sky]} />
        {q.night ? <><hemisphereLight args={['#33406a', '#10131c', 0.5]} /><directionalLight position={[-4, 9, -6]} intensity={0.35} color="#b8c4ff" /></>
          : <><hemisphereLight args={['#cfe3ef', '#7d9455', 0.9]} /><directionalLight position={[3, 6, 4]} intensity={1.15} /></>}
        {q.night && <NightSky />}
        <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[300, 300]} /><meshStandardMaterial color={q.night ? '#26331f' : q.ground} roughness={1} /></mesh>
        <Leak size={size} pose={q.pose} night={q.night} />
        <Champion q={q} size={size} />
        <Keeper x={keeperX} z={size * 0.35} />
        <Rig q={q} size={size} keeperX={keeperX} />
      </Canvas>
      <div style={{ position: 'absolute', left: 12, top: 10, font: '600 15px system-ui', color: q.night ? '#dfe6ff' : '#1c2430' }}>
        {S.label} · {q.pose === 'rooted' ? 'rooted in its column' : 'torn free'} · {S.keepers}x keeper · {q.night ? 'night' : 'day'}
      </div>
    </div>
  )
}
