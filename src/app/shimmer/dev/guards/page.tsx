'use client'
/**
 * THE GUARD BENCH (BETA M493): the Puppet Guards for the Crucible Throne, beside a keeper for scale.
 * Seren, Cade and Wren in colour, each in their canon stance; the grey manalic suit on its stand, which can wake and step off.
 * Brief /root/athernyx/CANON/design-briefs/puppet-guards.md. Glbs public/open/guards/, loader open/shared/puppet-guards.ts.
 * Query (the look sheet's shots, scripts/m493-guards-check.mts): ?only=<seren|cade|wren|suit>&yaw=<rad> one figure, frozen;
 * ?flake=<0..1> the hit tell (colour flaked to the construct grey); ?wake=<0..1> the suit's clip at that point; ?guns=0 empty hands.
 * ?hits=<n> (s3): n rounds landed on the FRONT of each of the Three through addHit(worldPoint): wounds round each hit, merging.
 */
import { useEffect, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { KeeperDoll } from '../../open/shared/keeper-doll'
import { EYE_STAND } from '../../open/shared/locomotion'
import { GUARD_IDS, SUIT_ID, guardUrl, GUARD_SOCKET, GUARD_GUN, WAKE_CLIP, dressGuard, armGuard, surfaceSamples, spreadSites, type DressedGuard } from '../../open/shared/puppet-guards'

type Fig = typeof GUARD_IDS[number] | typeof SUIT_ID
const FIGS: Fig[] = [...GUARD_IDS, SUIT_ID]
const chip: React.CSSProperties = { background: '#211f2b', border: '1px solid #38344a', color: '#ddd6ea', padding: '5px 10px', borderRadius: 4, fontSize: 11, cursor: 'pointer' }
interface Loaded { id: Fig; d: DressedGuard; clip?: THREE.AnimationClip; mixer?: THREE.AnimationMixer }

function useGuards(guns: boolean) {
  const [list, setList] = useState<Loaded[]>([])
  useEffect(() => {
    let dead = false
    const loader = new GLTFLoader()
    Promise.all(FIGS.map(id => loader.loadAsync(guardUrl(id)).then(g => {
      const d = dressGuard(g.scene)
      if (guns) armGuard(d.root, GUARD_GUN[id])
      const clip = g.animations.find(a => a.name === WAKE_CLIP)
      return { id, d, clip, mixer: clip ? new THREE.AnimationMixer(d.root) : undefined } as Loaded
    }))).then(l => { if (!dead) setList(l) })
    return () => { dead = true }
  }, [guns])
  return list
}

function Probe({ list }: { list: Loaded[] }) {
  const gl = useThree(s => s.gl)
  useEffect(() => {
    (window as unknown as { __guardsBench?: unknown }).__guardsBench = {
      loaded: list.length, calls: () => gl.info.render.calls,
      figs: list.map(l => ({ id: l.id, tris: l.d.tris, socket: !!l.d.root.getObjectByName(GUARD_SOCKET), gun: l.d.root.getObjectByName(GUARD_SOCKET)?.children.find(c => c.name.startsWith('gun:'))?.name ?? null, flake: l.d.flake.value, hits: l.d.hits().length, coverage: +l.d.coverage().toFixed(3), clip: l.clip?.name ?? null,
        height: (() => { const b = new THREE.Box3().setFromObject(l.d.root); return +(b.max.y - b.min.y).toFixed(3) })() })),
    }
  }, [list, gl])
  return null
}

/** A KEEPER'S EYE (dev-eye.test): level at EYE_STAND, `dist` m back from the line */
function EyeCam({ dist }: { dist: number }) {
  const cam = useThree(s => s.camera)
  useEffect(() => { cam.position.set(0, EYE_STAND, dist); cam.lookAt(0, EYE_STAND, 0) }, [cam, dist])
  return null
}
function LookAt({ y }: { y: number }) {
  const cam = useThree(s => s.camera)
  useEffect(() => { cam.lookAt(cam.position.x, y, 0) }, [cam, y])
  return null
}

/** ?face=1 (with ?only): a close-up on the head (head centres, tools/render/puppet_guards.py; the suit's helm) */
const FACE_Y: Record<Fig, number> = { seren: 1.66, cade: 1.66, wren: 1.55, suit: 1.9 }

export default function GuardBench() {
  const [q, setQ] = useState<{ only: Fig | null; yaw: number; flake: number; hits: number; wake: number; guns: boolean; face: boolean } | null>(null)
  const [eye, setEye] = useState(false)
  useEffect(() => {
    const s = new URLSearchParams(location.search), o = s.get('only') as Fig | null
    setQ({ only: o && FIGS.includes(o) ? o : null, yaw: Number(s.get('yaw') ?? 0), flake: Number(s.get('flake') ?? 0), hits: Math.max(0, Math.min(40, Number(s.get('hits') ?? 0) | 0)), wake: Number(s.get('wake') ?? 0), guns: s.get('guns') !== '0', face: s.get('face') === '1' })
  }, [])
  const list = useGuards(q?.guns ?? true)
  useEffect(() => { for (const l of list) if (l.id !== SUIT_ID) l.d.setFlake(q?.flake ?? 0) }, [list, q?.flake])
  const [hitsLanded, setHitsLanded] = useState(0)
  useEffect(() => {   // ?hits: rounds on the figure's front (it faces +z), spread out, landed through the WORLD-point API the Throne uses
    if (!list.length) return
    const t = setTimeout(() => {   // after the first frame, so the figures hang in their yawed groups
      for (const l of list) {
        if (l.id === SUIT_ID) continue
        l.d.clearHits()
        const front = surfaceSamples(l.d.root).filter(p => p.z > 0.04)
        l.d.root.updateWorldMatrix(true, false)
        for (const p of spreadSites(front, q?.hits ?? 0)) l.d.addHit(l.d.root.localToWorld(p.clone()), 1)
      }
      setHitsLanded(n => n + 1)
    }, 50)
    return () => clearTimeout(t)
  }, [list, q?.hits])
  useEffect(() => {   // the suit's wake clip, frozen at ?wake (0 = still on the stand)
    for (const l of list) if (l.mixer && l.clip) { const a = l.mixer.clipAction(l.clip); a.play(); l.mixer.setTime(l.clip.duration * Math.min(0.999, Math.max(0, q?.wake ?? 0))) }
  }, [list, q?.wake])
  if (!q) return null
  const shown = q.only ? list.filter(l => l.id === q.only) : list
  const X: Record<Fig, number> = q.only ? { seren: 0, cade: 0, wren: 0, suit: 0 } : { seren: -1.35, cade: -0.25, wren: 0.85, suit: 2.05 }
  return (
    <div style={{ height: '100dvh', display: 'flex', flexDirection: 'column', background: '#14131a' }}>
      {!q.only && <header style={{ padding: '10px 14px', borderBottom: '1px solid #2c2a38' }}>
        <h1 className="gx-title" style={{ margin: 0, fontSize: 15, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#e8e3d8' }}>The Guard Bench</h1>
        <p style={{ margin: '4px 0 0', fontSize: 12, color: '#9a94a8', maxWidth: 780, lineHeight: 1.5 }}>
          The Crucible Throne&apos;s Puppet Guards beside a keeper: Seren, Cade, Wren and one manalic suit on its stand. Colours are placeholders.
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
          <button data-eye onClick={() => setEye(e => !e)} style={{ ...chip, opacity: eye ? 1 : 0.45 }}>{eye ? 'keeper eye' : 'orbit'}</button>
        </div>
      </header>}
      <div style={{ flex: 1, minHeight: 0 }} data-bench="guards">
        <Canvas camera={{ position: q.only ? (q.face ? [0, FACE_Y[q.only], 0.85] : [0, 1.0, 3.6]) : [0.3, 1.2, 5.6], fov: 38 }} gl={{ preserveDrawingBuffer: true }}>
          <color attach="background" args={['#cfd6df']} />
          <hemisphereLight args={['#e6e2d8', '#6a6258', 0.95]} />
          <directionalLight position={[3, 6, 4]} intensity={1.2} />
          <directionalLight position={[-2, 2, 5]} intensity={0.4} />
          <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[40, 40]} /><meshStandardMaterial color="#8a8274" roughness={1} /></mesh>
          {shown.map(l => <group key={l.id} position={[X[l.id], 0, 0]} rotation={[0, q.yaw, 0]}><primitive object={l.d.root} /></group>)}
          {!q.only && <group position={[-2.35, 0, 0.1]} rotation={[0, 0.3, 0]}><KeeperDoll action="idle" limbs fps={0} speed={1} /></group>}
          {q.only ? <LookAt y={q.face ? FACE_Y[q.only] : 0.95} /> : eye ? <EyeCam dist={5.6} /> : <OrbitControls target={[0.2, 0.95, 0]} maxPolarAngle={Math.PI / 2 - 0.02} />}
          <Probe list={list} key={hitsLanded} />
        </Canvas>
      </div>
    </div>
  )
}
