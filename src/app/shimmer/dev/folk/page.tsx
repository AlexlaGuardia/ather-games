'use client'
/**
 * THE FOLK BENCH: the human NPC rig (open/shared/folk-model.tsx), Alex 11-18 "we should start working on the npcs models".
 * Gregory (his old blockout's colours carried onto the rig) and four unnamed folk whose looks are drawn from their ids,
 * beside a keeper for height and a Moglin for scale. ⚠ PLACEHOLDER CRAFT: no canon look exists for any human NPC yet.
 */
import { useEffect, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { FolkModel, folkLook, type FolkAction } from '../../open/shared/folk-model'
import { MoglinModel } from '../../open/shared/moglin-model'
import { KeeperDoll } from '../../open/shared/keeper-doll'
import { EYE_STAND } from '../../open/shared/locomotion'
import { veyraOption } from '../../open/shared/veyra-looks'   // BETA M421: ?veyra=<id>&yaw=<rad> = one candidate beside a keeper (the sheet's shots)

const chip: React.CSSProperties = { background: '#211f2b', border: '1px solid #38344a', color: '#ddd6ea', padding: '5px 10px', borderRadius: 4, fontSize: 11, cursor: 'pointer' }
const IDS = ['gregory', 'co-clerk-rune-hold', 'runesmith-rune-hold', 'smithy-citadel', 'cafe-veradyn']
const ACTIONS: FolkAction[] = ['idle', 'talk', 'wave']

// checks' hook (m25-folk-perf-check): the renderer's per-frame draw calls with the whole crowd on screen
function BenchProbe() {
  const gl = useThree(s => s.gl)
  if (typeof window !== 'undefined') (window as unknown as { __folkBench?: unknown }).__folkBench = { calls: () => gl.info.render.calls, rigs: IDS.length }
  return null
}


/** A KEEPER'S EYE (dev-eye.test): the camera at EYE_STAND, looking level at the line-up from `dist` m back, where a keeper
 *  standing in front of them would see them. The orbit lifts you off the ground; this is the view the scale question needs. */
function EyeCam({ dist }: { dist: number }) {
  const cam = useThree(s => s.camera)
  useEffect(() => { cam.position.set(0, EYE_STAND, dist); cam.lookAt(0, EYE_STAND, 0) }, [cam, dist])
  return null
}

/** M421: the shot's camera, level at chest height between the keeper and the candidate */
function VeyraCam() {
  const cam = useThree(s => s.camera)
  useEffect(() => { cam.lookAt(-0.35, 0.92, 0) }, [cam])
  return null
}

/** M535 s5: the Hollis sheet's camera (full body beside a keeper, or his head and chest) */
function HollisCam({ zoom }: { zoom: boolean }) {
  const cam = useThree(s => s.camera)
  useEffect(() => { if (zoom) cam.lookAt(0, 1.3, 0); else cam.lookAt(-0.35, 0.92, 0) }, [cam, zoom])
  return null
}

export default function FolkBench() {
  const [action, setAction] = useState<FolkAction>('idle'), [eye, setEye] = useState(false)
  const [vq, setVq] = useState<{ id: string; yaw: number } | null>(null)
  useEffect(() => { const q = new URLSearchParams(location.search), id = q.get('veyra'); if (id) setVq({ id, yaw: Number(q.get('yaw') ?? 0) }) }, [])
  const vo = vq ? veyraOption(vq.id) : null
  // M535 s5: ?hollis=<action>&yaw=<rad>&zoom=1 = Hollis on his ruled look beside a keeper (frozen pose), the look sheet's shots
  const [hq, setHq] = useState<{ action: FolkAction; yaw: number; zoom: boolean } | null>(null)
  useEffect(() => { const q = new URLSearchParams(location.search), a = q.get('hollis'); if (a) setHq({ action: (a === '1' ? 'work' : a) as FolkAction, yaw: Number(q.get('yaw') ?? 0), zoom: q.get('zoom') === '1' }) }, [])
  if (hq) return (
    <div style={{ height: '100dvh', background: '#cfe3ef' }} data-bench="hollis">
      <Canvas camera={{ position: hq.zoom ? [0, 1.45, 1.25] : [-0.35, 1.05, 3.4], fov: hq.zoom ? 34 : 38 }} gl={{ preserveDrawingBuffer: true }}>
        <color attach="background" args={['#cfe3ef']} />
        <hemisphereLight args={['#cfe3ef', '#7d9455', 0.9]} />
        <directionalLight position={[3, 6, 4]} intensity={1.15} />
        <directionalLight position={[-2, 2, 5]} intensity={0.35} />
        <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[40, 40]} /><meshStandardMaterial color="#7d9455" roughness={1} /></mesh>
        <group rotation={[0, hq.yaw, 0]}><FolkModel look={folkLook('hollis')} action={hq.action} seed={0} speed={0.0001} /></group>
        {!hq.zoom && <group position={[-0.85, 0, 0]} rotation={[0, 0.25, 0]}><KeeperDoll action="idle" limbs fps={0} speed={1} /></group>}
        <HollisCam zoom={hq.zoom} />
        <BenchProbe />
      </Canvas>
    </div>
  )
  if (vq && vo) return (   // M421: the Veyra sheet's shot, one candidate (idle, frozen pose) beside a keeper at true scale
    <div style={{ height: '100dvh', background: '#cfe3ef' }} data-bench="veyra">
      <Canvas camera={{ position: [-0.35, 1.05, 3.4], fov: 38 }} gl={{ preserveDrawingBuffer: true }}>
        <color attach="background" args={['#cfe3ef']} />
        <hemisphereLight args={['#cfe3ef', '#7d9455', 0.9]} />
        <directionalLight position={[3, 6, 4]} intensity={1.15} />
        <directionalLight position={[-2, 2, 5]} intensity={0.35} />
        <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[40, 40]} /><meshStandardMaterial color="#7d9455" roughness={1} /></mesh>
        <group position={[0, 0, 0]} rotation={[0, vq.yaw, 0]}><FolkModel look={vo.look} action="idle" seed={0} speed={0.0001} /></group>
        <group position={[-0.85, 0, 0]} rotation={[0, 0.25, 0]}><KeeperDoll action="idle" limbs fps={0} speed={1} /></group>
        <VeyraCam />
        <BenchProbe />
      </Canvas>
    </div>
  )
  return (
    <div style={{ height: '100dvh', display: 'flex', flexDirection: 'column', background: '#14131a' }}>
      <header style={{ padding: '10px 14px', borderBottom: '1px solid #2c2a38' }}>
        <h1 className="gx-title" style={{ margin: 0, fontSize: 15, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#e8e3d8' }}>The Folk Bench</h1>
        <p style={{ margin: '4px 0 0', fontSize: 12, color: '#9a94a8', maxWidth: 780, lineHeight: 1.5 }}>
          One human rig, posed by code. Gregory first, then four shop folk whose colours come from their ids (fixed for life,
          the same on every device). Alex's pick 11-18: the CARTOON look (docs/looks/alkin-looks.html). Colours are placeholders until Magii rules briefs.
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
          {ACTIONS.map(a => <button key={a} data-action={a} onClick={() => setAction(a)} style={{ ...chip, opacity: action === a ? 1 : 0.45, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{a}</button>)}
          <button data-eye onClick={() => setEye(e => !e)} style={{ ...chip, opacity: eye ? 1 : 0.45 }}>{eye ? 'keeper eye' : 'orbit'}</button>
        </div>
      </header>
      <div style={{ flex: 1, minHeight: 0 }} data-bench="folk">
        <Canvas shadows camera={{ position: [0, 1.4, 5.2], fov: 40 }}>
          <color attach="background" args={['#cfe3ef']} />
          <hemisphereLight args={['#cfe3ef', '#7d9455', 0.9]} />
          <directionalLight position={[3, 6, 4]} intensity={1.15} castShadow shadow-mapSize={[1024, 1024]} />
          <directionalLight position={[-2, 2, 5]} intensity={0.35} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[40, 40]} /><meshStandardMaterial color="#7d9455" roughness={1} /></mesh>
          {IDS.map((id, i) => (
            <group key={id} position={[(i - 2) * 1.05, 0, i === 0 ? 0.3 : 0]} rotation={[0, (2 - i) * 0.12, 0]}>
              <FolkModel look={folkLook(id)} action={action} seed={i} />
            </group>
          ))}
          <group position={[-3.1, 0, -0.4]} rotation={[0, 0.5, 0]}><KeeperDoll action="idle" limbs fps={0} speed={1} /></group>
          <group position={[3.0, 0, -0.2]} rotation={[0, -0.4, 0]}><MoglinModel action="idle" /></group>
          {eye ? <EyeCam dist={5.2} /> : <OrbitControls target={[0, 0.9, 0]} maxPolarAngle={Math.PI / 2 - 0.02} />}
          <BenchProbe />
        </Canvas>
      </div>
    </div>
  )
}
