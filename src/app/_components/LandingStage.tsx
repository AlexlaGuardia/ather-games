'use client'
// M411 fix (Alex 12-06): THE LOBBY STAGE. "instead of cards lets just leave it as a stage they stand in together with a
// spotlight effect on the avatar selected, so if the whole chord is here they would all be seen standing as a team with
// their equipt spirit trio's standing behind them". One small scene: four places on a dark floor (a chord holds four),
// each keeper present in their own body (KeeperFigure, the Character tab's), their following spirits in a row at their
// back (SpiritFigure, the clash ring's / the Wilds' remote copy, idle on the spot), an open place is a faint ring on the
// floor, and one spotlight on the picked keeper. Placing is landing-lobby-model.ts (pure, tested); this file only draws.
//
// Loaded on demand (next/dynamic from LandingLobby) so the landing page's bundle is unchanged for everyone else.
import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { KeeperFigure } from '@/app/shimmer/open/shared/keeper-figure-view'
import type { Look } from '@/app/shimmer/open/shared/keeper-look'
import { SpiritFigure, useSpiritRig } from '@/app/shimmer/open/ather/spirit-model'
import { rigLook } from '@/app/shimmer/open/ather/spirit-models'
import { remoteLook, type TrioEntry } from '@/app/shimmer/open/ather/spirit-share'
import { STAGE_FIT, STAGE_FLOOR, STAGE_FOV, YOU_FORWARD, fitDistance, spotSlot, spotX, trioPlace, trioScale, type StageSeat } from './landing-lobby-model'
import { LANDING_DRESSING, type LobbyDressing, type StageLook } from './lobby-dressing'

export type Seat = StageSeat<Look, TrioEntry>

/** what the checks read (window.__landingStage.info()): the places, the spotlit one, and the scene's cost */
const INFO = { seats: [] as { slot: number; id: string | null; you: boolean; spirits: number }[], spot: 0, calls: 0, tris: 0, spirits: 0,
  /** what the SCENE holds (not the DOM): each drawn keeper body's height and x, each drawn spirit's keeper */
  bodies: [] as { id: string; h: number; x: number }[], drawnSpirits: 0,
  /** M411 s3: the spotlight's target x, and every drawn figure's screen box in NDC (-1..1 = inside the canvas) */
  spotX: 0, ndc: null as null | { x0: number; x1: number; y0: number; y1: number } }
if (typeof window !== 'undefined') (window as unknown as { __landingStage?: unknown }).__landingStage = { info: () => JSON.parse(JSON.stringify(INFO)) }

// four places + the names under them + a trio's height above, with a margin (half-extents, metres): the model's layout set
const LOOK_Y = STAGE_FIT.lookY
function CameraFit() {
  const { camera, size } = useThree()
  const last = useRef('')
  useFrame(() => {
    const key = `${size.width}x${size.height}`
    if (key === last.current) return
    last.current = key
    const cam = camera as THREE.PerspectiveCamera, aspect = size.width / Math.max(1, size.height)
    const d = fitDistance(aspect, cam.fov)   // the model's (its trio-clear test reads the same distance)
    cam.position.set(0, LOOK_Y + d * 0.17, d)
    cam.lookAt(0, LOOK_Y, 0)
    cam.updateProjectionMatrix()
  })
  return null
}

/** the scene's draw cost, sampled after each frame (gl.info resets per frame) */
function Meter({ seats, spot, sx }: { seats: Seat[]; spot: number; sx: number }) {
  const gl = useThree(s => s.gl), scene = useThree(s => s.scene), camera = useThree(s => s.camera)
  useEffect(() => {
    INFO.seats = seats.map(s => ({ slot: s.slot, id: s.member?.id ?? null, you: !!s.member?.you, spirits: s.member?.trio.length ?? 0 }))
    INFO.spot = spot; INFO.spotX = sx
    INFO.spirits = seats.reduce((n, s) => n + (s.member?.trio.length ?? 0), 0)
  }, [seats, spot, sx])
  // priority 0 (a positive one would take the render over): read before this frame draws = the LAST frame's totals
  const box = useMemo(() => new THREE.Box3(), []), tick = useRef(0), v = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    INFO.calls = gl.info.render.calls; INFO.tris = gl.info.render.triangles
    if (tick.current++ % 20) return   // the scene walk is for the checks: a few times a second is plenty
    const bodies: typeof INFO.bodies = []; let sp = 0
    let n: typeof INFO.ndc = null
    const onScreen = () => {   // the box's 8 corners through the camera, folded into one NDC box
      for (let c = 0; c < 8; c++) {
        v.set(c & 1 ? box.max.x : box.min.x, c & 2 ? box.max.y : box.min.y, c & 4 ? box.max.z : box.min.z).project(camera)
        n = n ? { x0: Math.min(n.x0, v.x), x1: Math.max(n.x1, v.x), y0: Math.min(n.y0, v.y), y1: Math.max(n.y1, v.y) } : { x0: v.x, x1: v.x, y0: v.y, y1: v.y }
      }
    }
    scene.traverse(o => {
      if (o.name === 'lobby-body') { box.setFromObject(o); if (!box.isEmpty()) { bodies.push({ id: String(o.userData.id), h: +(box.max.y - box.min.y).toFixed(2), x: +((box.max.x + box.min.x) / 2).toFixed(2) }); onScreen() } }
      else if (o.name === 'lobby-spirit') { box.setFromObject(o); if (!box.isEmpty()) { sp++; onScreen() } }
    })
    INFO.bodies = bodies; INFO.drawnSpirits = sp; INFO.ndc = n
  })
  return null
}

/** One spotlight, easing to the picked place: a light, a soft beam and a pool on the floor. */
function Spotlight({ x, look }: { x: number; look: StageLook }) {
  const g = useRef<THREE.Group>(null), light = useRef<THREE.SpotLight>(null), target = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, dt) => {
    const o = g.current; if (!o) return
    o.position.x += (x - o.position.x) * Math.min(1, dt * 9)
    target.position.set(o.position.x, 0, 0)
    target.updateMatrixWorld()
  })
  return (
    <>
      <primitive object={target} />
      <group ref={g} position={[x, 0, 0]}>
        <spotLight ref={light} position={[0, 4.2, 1.2]} angle={0.3} penumbra={0.65} intensity={3.2} decay={0} distance={0} color={look.spot} target={target} />
        {/* the beam: an open cone, faint and additive, from above the keeper to the floor */}
        <mesh position={[0, 2.1, 0.3]} rotation={[-0.27, 0, 0]}>
          <cylinderGeometry args={[0.06, 0.78, 4.2, 28, 1, true]} />
          <meshBasicMaterial color={look.beam} transparent opacity={0.09} side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
          <circleGeometry args={[0.8, 40]} />
          <meshBasicMaterial color={look.pool} transparent opacity={0.3} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      </group>
    </>
  )
}

function TrioSpirit({ e, i, n }: { e: TrioEntry; i: number; n: number }) {
  const look = useMemo(() => remoteLook(e), [e]), rigOn = useSpiritRig()
  const L = look ? rigLook(e.sp, look, rigOn) : null
  if (!look || !L) return null
  const p = trioPlace(i, n), k = trioScale(L.h)
  return (
    <group position={[p.x, (L.rig?.hover?.low ?? 0) * L.h * k, p.z]} rotation={[0, -p.x * 0.35, 0]} scale={k} name="lobby-spirit">
      <SpiritFigure sp={e.sp} look={look} clip="idle" />
    </group>
  )
}

const plate: React.CSSProperties = { width: 120, textAlign: 'center', textShadow: '0 1px 6px rgba(0,0,0,.9)' }
function Member({ seat, lit, onPick, tag }: { seat: Seat; lit: boolean; onPick: () => void; tag?: string }) {
  const m = seat.member!
  return (
    <group position={[seat.x, 0, m.you ? YOU_FORWARD : 0]}>
      {/* the keeper turns a little toward the middle of the team */}
      <group name="lobby-body" userData={{ id: m.id }} onClick={(ev) => { ev.stopPropagation(); onPick() }}>
        {m.look && <KeeperFigure look={m.look} yaw={-seat.x * 0.12} />}
      </group>
      {m.trio.map((e, i) => <TrioSpirit key={`${i}:${e.sp}:${e.el ?? ''}:${e.aw ?? ''}`} e={e} i={i} n={m.trio.length} />)}
      <Html position={[0, -0.1, 0.55]} center zIndexRange={[20, 10]}>
        <button type="button" onClick={onPick} data-testid={m.you ? 'lobby-keeper' : 'lobby-member'} data-keeper={m.id} data-selected={lit ? '1' : '0'}
          className="font-display cursor-pointer truncate bg-transparent transition" style={{ ...plate, color: lit ? '#fff4d6' : 'rgba(235,228,210,.6)', fontSize: lit ? 22 : 17 }}>
          <span data-testid="lobby-keeper-label">{m.name}</span>
          {tag && <span data-testid="lobby-tag" className="block text-[11px] tracking-[0.18em] uppercase underline decoration-dotted" style={{ color: 'rgba(235,228,210,.7)' }}>{tag}</span>}
        </button>
      </Html>
    </group>
  )
}

/** an open place: a faint ring on the floor, nothing else (no card frame). M520: a dressing may name it (the Crucible's 'Bot'). */
function OpenPlace({ x, look, label }: { x: number; look: StageLook; label: string | null }) {
  return (
    <group position={[x, 0, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
        <ringGeometry args={[0.38, 0.44, 40]} />
        <meshBasicMaterial color={look.openRing} transparent opacity={look.openOpacity} depthWrite={false} />
      </mesh>
      <Html position={[0, 0, 0]} center zIndexRange={[5, 0]}><div data-testid="lobby-slot" aria-hidden style={{ width: 1, height: 1 }} /></Html>
      {label && <Html position={[0, -0.1, 0.55]} center zIndexRange={[5, 0]}>
        <div data-testid="lobby-open-label" className="font-[family-name:var(--font-game)] text-[12px] tracking-[0.25em] uppercase underline decoration-dotted" style={{ ...plate, color: 'rgba(235,228,210,.45)' }}>{label}</div>
      </Html>}
    </group>
  )
}

/** M520: a tall seat frame behind a place (a dressing's seatFrames: the Crucible's four seats, mock B) */
function SeatFrame({ x, edge }: { x: number; edge: string }) {
  return (
    <group position={[x, 1.5, -2.35]} name="lobby-seat-frame">
      <mesh><planeGeometry args={[1.62, 3.0]} /><meshBasicMaterial color="#000000" transparent opacity={0.35} depthWrite={false} /></mesh>
      <lineSegments>
        <edgesGeometry args={[new THREE.PlaneGeometry(1.62, 3.0)]} />
        <lineBasicMaterial color={edge} transparent opacity={0.5} />
      </lineSegments>
    </group>
  )
}

/** M520 s1: the stage is the universal chord lobby's: `dressing` gives its look (default = the landing lobby, unchanged), `tags` a
 *  second line under a member's name (an event's per-keeper state: Host / Coming ...). */
export default function LandingStage({ seats, selected, onPick, dressing = LANDING_DRESSING, tags }: {
  seats: Seat[]; selected: string | null; onPick: (id: string) => void; dressing?: LobbyDressing; tags?: Record<string, string> }) {
  const spot = spotSlot(seats, selected), sx = spotX(seats, selected), look = dressing.stage
  return (
    <Canvas data-testid="lobby-stage" dpr={[1, 1.5]} camera={{ position: [0, 1.4, 6], fov: STAGE_FOV }} gl={{ antialias: true, alpha: true }} style={{ background: 'transparent' }}>
      <CameraFit />
      <Meter seats={seats} spot={spot} sx={sx} />
      {/* a dim house light so the whole team reads; the spotlight carries the pick */}
      <hemisphereLight args={[look.sky, look.ground, look.house]} />
      <directionalLight position={[-3, 4, 3]} intensity={look.key} />
      <Spotlight x={sx} look={look} />
      {dressing.seatFrames && seats.map(s => <SeatFrame key={`frame-${s.slot}`} x={s.x} edge={look.edge} />)}
      {/* the stage floor: a dark disc with a thin gold edge */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, STAGE_FLOOR.z]}>
        <circleGeometry args={[STAGE_FLOOR.r, 64]} />
        <meshStandardMaterial color={look.floor} roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, STAGE_FLOOR.z]}>
        <ringGeometry args={[STAGE_FLOOR.r - 0.07, STAGE_FLOOR.r, 96]} />
        <meshBasicMaterial color={look.edge} transparent opacity={look.edgeOpacity} />
      </mesh>
      {seats.map(s => s.member
        ? <Member key={s.member.id} seat={s} lit={s.slot === spot} onPick={() => onPick(s.member!.id)} tag={tags?.[s.member.id]} />
        : <OpenPlace key={`open-${s.slot}`} x={s.x} look={look} label={dressing.openLabel} />)}
    </Canvas>
  )
}
