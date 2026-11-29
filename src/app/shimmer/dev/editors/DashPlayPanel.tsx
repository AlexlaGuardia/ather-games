'use client'
// BETA M260 s1: THE PLAY PANEL, the one extra panel the World Builder grows on the 'dash' map (Alex 11-28: "one more extra panel
// that has a play button in the center that can test run the course from the viewpoint the event would give a player").
//  - IDLE: a big Play button in the panel's centre (and what it will run: length, about how long).
//  - PLAYING: the test Vulnyx (her real model, SpiritFigure; dash-course TEST_VULNYX) runs the course at RACE speed (previewPlan =
//    fair-dash-race speedIn per section, wall clock, so a slow frame never slows her), on the DRAFT's floor (the sculpt as it stands,
//    the editor's own heightAt) with the race's section heights on top (dash-track trackY); the camera is the race's dash cam
//    (dash-view Follow's desktop numbers: 6.5 m back, 3.8 m up, looking 4 m ahead), riding over the hills, never inside one.
// Replaces M247 s1's separate course page (its preview lived here as DashCourseEditor; the course format is unchanged).
import { useCallback, useEffect, useMemo, useRef, useState, Suspense } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { ARENA, WALL, COURSE_UI as U, pointAt, previewPlan, previewAt, type DashCourse, type Pt } from '../../open/ather/dash-course'
import { raceTrack, trackY, swimPools } from '../../open/ather/dash-track'
import type { SectionKind } from '../../open/ather/fair-dash-race'
import { DASH_UI } from '../../open/ather/fair-dash-rules'
import { SpiritFigure } from '../../open/ather/spirit-model'
import { spiritModelFor } from '../../open/ather/spirit-models'
import type { useCourseShape, CourseRun } from './dash-spray'
import { SceneryView } from '../../open/ather/scenery-view'   // M260 s2: the placed scenery, the Glade's own draw
import { dashScenery, dodgeLane, offAt, pieceGround } from '../../open/ather/dash-scenery'
import type { Prop } from '../../world/builder-props'
import type { PlacedProp } from '../../open/ather/scenery'
import { DashWater } from '../../open/ather/dash-water-view'   // M260 s3
import { dashPondCells, dashDeltaAt } from '../../world/dash-builder'
import type { WaterMap } from '../../open/ather/wilds-edits'

const H = ARENA / 2
/** the race's dash cam (dash-view Follow, desktop) */
export const CAM = { back: 6.5, up: 3.8, ahead: 4 } as const
type Shape = ReturnType<typeof useCourseShape>
type Pose = { t: number; d: number; s: number; kind: SectionKind | null; x: number; y: number; z: number; heading: number; cam: [number, number, number]; look: [number, number, number] }

export default function DashPlayPanel({ course, shape, ground, rev, props, pools }: { /** M260 s3: the draft's sculpt + Water brush pools */ pools?: { ground: Record<string, number> | null; water: WaterMap | null }; course: DashCourse; shape: Shape; /** the draft floor's height (m) at a world point */ ground: (x: number, z: number) => number; rev: number; /** M260 s2: the draft's placed scenery */ props: readonly Prop[] }) {
  const { line, cum, span } = shape
  const plan = useMemo(() => previewPlan(course, line, cum), [course, line, cum])
  const rt = useMemo(() => raceTrack(course), [course])
  const g = useCallback((x: number, z: number) => { const h = ground(x, z); return Number.isFinite(h) ? h : 0 }, [ground])
  // M260 s4: each swim stretch's own pool: its trough carved into the floor she runs on and filled (dash-track swimPools); `g` stays
  // the uncarved floor the race's heights stand on, so her swim (trackY -0.45) is in the water over the trough, not in the sand
  const swim = useMemo(() => swimPools(course, pools?.ground, null), [course, pools?.ground, rev])   // eslint-disable-line react-hooks/exhaustive-deps
  const floorAt = useCallback((x: number, z: number) => g(x, z) + dashDeltaAt(swim.ground, x, z) - dashDeltaAt(pools?.ground, x, z), [g, swim, pools?.ground])
  // ── the clock (wall time) ──
  const clock = useRef({ on: false, base: 0, t0: 0 })
  const tNow = useCallback(() => { const k = clock.current; return Math.min(plan.T, k.on ? k.base + (performance.now() - k.t0) / 1000 : k.base) }, [plan.T])
  const [playing, setPlaying] = useState(false), [shown, setShown] = useState(false), [scrubT, setScrubT] = useState(0)
  const play = () => { const k = clock.current; if (k.base >= plan.T - 1e-3) k.base = 0; k.t0 = performance.now(); k.on = true; setPlaying(true); setShown(true) }
  const pause = () => { const k = clock.current; k.base = tNow(); k.on = false; setPlaying(false) }
  const stop = () => { clock.current = { on: false, base: 0, t0: 0 }; setPlaying(false); setShown(false); setScrubT(0) }
  useEffect(() => { const i = setInterval(() => { const t = tNow(); setScrubT(t); if (clock.current.on && t >= plan.T) { clock.current = { on: false, base: plan.T, t0: 0 }; setPlaying(false) } }, 200); return () => clearInterval(i) }, [tNow, plan.T])
  // the course height d metres into the race (the race's own section heights) + the floor under her
  const yAt = useCallback((d: number, x: number, z: number) => (rt.published ? trackY(rt.track, Math.max(0, Math.min(rt.track.len, d))) : 0) + g(x, z), [rt, g])
  // M260 s2: the draft's pieces stand on the course (inside its width) or the floor; the solid ones block and she runs round them
  const scen = useMemo(() => { const L = { line, cum, s0: plan.s0, len: Math.max(0, plan.s1 - plan.s0), width: course.width }
    const s = dashScenery(props, pieceGround(L, (d, x, z) => yAt(d, x, z), g)); return { ...s, path: dodgeLane(L, s.boxes, 0) } }, [props, line, cum, plan, course.width, yAt, g, rev])   // eslint-disable-line react-hooks/exhaustive-deps
  const pose = useCallback((): Pose => {
    const t = tNow(), q = previewAt(plan, t), c = pointAt(line, cum, q.s), o = offAt(scen.path, q.d)
    const p = { x: c.x + Math.cos(c.heading) * o, z: c.z - Math.sin(c.heading) * o, heading: c.heading }, y = yAt(q.d, p.x, p.z)
    const b = pointAt(line, cum, q.s - CAM.back), bh = pointAt(line, cum, q.s - CAM.back / 2), a = pointAt(line, cum, q.s + CAM.ahead)
    const cx = p.x - Math.sin(p.heading) * CAM.back, cz = p.z - Math.cos(p.heading) * CAM.back
    const cy = Math.max(y, yAt(q.d - CAM.back, b.x, b.z), yAt(q.d - CAM.back / 2, bh.x, bh.z), g(cx, cz)) + CAM.up
    return { t, d: q.d, s: q.s, kind: q.kind, x: p.x, y, z: p.z, heading: p.heading, cam: [cx, cy, cz], look: [a.x, yAt(q.d + CAM.ahead, a.x, a.z) + 0.6, a.z] }
  }, [tNow, plan, line, cum, yAt, g, scen])
  // the check's probe (read only)
  useEffect(() => {
    const w = window as unknown as { __dashPlay?: unknown }
    w.__dashPlay = { pose: () => (line.length >= 2 ? pose() : null), T: plan.T, playing: () => clock.current.on, shown, play, stop, groundAt: g, /** M260 s4 */ floorAt, swimWater: dashPondCells(swim.ground, swim.pool).length,
      /** M260 s3 */ water: dashPondCells(pools?.ground, pools?.water).length,
      /** M260 s2 */ scenery: { drawn: scen.items.length, boxes: scen.boxes.map(b => [b.x0, b.x1, b.z0, b.z1]) } }
    return () => { delete (window as unknown as { __dashPlay?: unknown }).__dashPlay }
  })
  const btn = 'px-2.5 py-1 rounded text-xs font-mono border transition-colors bg-white/5 border-white/15 text-white/70 hover:text-white'
  const can = line.length >= 2 && plan.T > 0
  return (
    <div className="flex flex-col gap-1.5" data-testid="dash-play-panel">
      <div className="text-[10px] uppercase tracking-[0.18em] text-white/40">Test run · the race's dash cam</div>
      <div className="relative rounded border border-white/15 overflow-hidden bg-black/50" style={{ height: 320 }} data-testid="dash-preview">
        {shown && can && <Scene line={line} cum={cum} width={course.width} runs={shape.runs} span={span} yAt={yAt} ground={floorAt} rev={rev} pose={pose} playing={playing} items={scen.items} pools={pools} swim={swim} />}
        {!shown && <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
          <button onClick={play} disabled={!can} data-testid="dash-play"
            className="w-24 h-24 rounded-full border-2 border-amber-300 bg-amber-500/25 text-amber-100 text-4xl leading-none flex items-center justify-center hover:bg-amber-500/40 disabled:opacity-30 disabled:cursor-not-allowed"
            aria-label={U.play}>▶</button>
          <div className="text-xs font-mono text-white/55">{can ? U.length(span.s1 - span.s0, plan.T) : U.noLine}</div>
        </div>}
      </div>
      {shown && <div className="flex items-center gap-2 text-xs font-mono">
        <button className={btn} onClick={playing ? pause : play} data-testid="dash-pause">{playing ? U.pause : U.play}</button>
        <button className={btn} onClick={stop} data-testid="dash-stop">Stop</button>
        <input type="range" min={0} max={Math.max(0.01, plan.T)} step={0.05} value={Math.min(scrubT, plan.T)} className="flex-1" data-testid="dash-scrub"
          onChange={e => { const t = Number(e.target.value); clock.current = { on: clock.current.on, base: t, t0: performance.now() }; setScrubT(t) }} />
        <span className="tabular-nums w-28 text-right text-white/60" data-testid="dash-time">{scrubT.toFixed(1)} / {plan.T.toFixed(1)} s</span>
      </div>}
    </div>
  )
}

/** the dash cam view: the draft floor (sculpt and all), the tent wall, the lane in its section colours, the test Vulnyx */
function Scene({ line, cum, width, runs, span, yAt, ground, rev, pose, playing, items, pools, swim }: { /** M260 s4 */ swim: { ground: Record<string, number> | null; pool: WaterMap | null }; pools?: { ground: Record<string, number> | null; water: WaterMap | null }; line: Pt[]; cum: number[]; width: number; runs: CourseRun[]; span: { s0: number }; yAt: (d: number, x: number, z: number) => number; ground: (x: number, z: number) => number; rev: number; pose: () => Pose; playing: boolean; items: readonly PlacedProp[] }) {
  const look = useMemo(() => spiritModelFor('fox'), [])
  const floor = useMemo(() => {
    const geo = new THREE.PlaneGeometry(ARENA, ARENA, ARENA, ARENA); geo.rotateX(-Math.PI / 2)
    const P = geo.attributes.position as THREE.BufferAttribute
    for (let k = 0; k < P.count; k++) P.setY(k, ground(P.getX(k), P.getZ(k)))
    geo.computeVertexNormals(); return geo
  }, [ground, rev])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => floor.dispose(), [floor])
  const dOf = useCallback((p: Pt) => { let best = 0, bd = Infinity; line.forEach((q, i) => { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (d < bd) { bd = d; best = cum[i] } }); return best - span.s0 }, [line, cum, span.s0])
  return (
    <Canvas dpr={[1, 1.5]} camera={{ position: [0, 4, -6], fov: 55, near: 0.1, far: 400 }} gl={{ antialias: true }}>
      <color attach="background" args={['#2a2018']} />
      <ambientLight intensity={0.9} />
      <directionalLight position={[20, 40, 10]} intensity={1.2} />
      <mesh geometry={floor}><meshLambertMaterial color="#cdb382" /></mesh>
      {[[0, -H], [0, H], [-H, 0], [H, 0]].map(([x, z], i) => (
        <mesh key={i} position={[x, 2, z]} rotation-y={i < 2 ? 0 : Math.PI / 2}><boxGeometry args={[ARENA, 8, WALL]} /><meshLambertMaterial color="#7a5a3a" /></mesh>
      ))}
      {runs.map((r, i) => <Ribbon key={`${i}:${rev}`} pts={r.pts} width={width} col={r.col} y={p => yAt(dOf(p), p[0], p[1]) + 0.04} />)}
      <SceneryView items={items} />
      {pools && <DashWater ground={pools.ground} water={pools.water} rev={rev} />}
      <DashWater ground={swim.ground} water={swim.pool} rev={rev} tag="dashSwim" />{/* M260 s4: each swim stretch's own pool */}{/* M260 s3: the Water brush's pools */}
      <Runner pose={pose} playing={playing} look={look} />
      <DashCam pose={pose} />
    </Canvas>
  )
}
function Ribbon({ pts, width, col, y }: { pts: Pt[]; width: number; col: string; y: (p: Pt) => number }) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry(), v: number[] = [], idx: number[] = []
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1
      const nx = -dz / L * width / 2, nz = dx / L * width / 2, yy = y(p)
      v.push(p[0] + nx, yy, p[1] + nz, p[0] - nx, yy, p[1] - nz)
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k) }
    })
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
  }, [pts, width])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => geo.dispose(), [geo])
  return <mesh geometry={geo}><meshBasicMaterial color={col} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} /></mesh>
}
function Runner({ pose, playing, look }: { pose: () => Pose; playing: boolean; look: ReturnType<typeof spiritModelFor> }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => { const p = pose(); if (g.current) { g.current.position.set(p.x, p.y + 0.03, p.z); g.current.rotation.y = p.heading } })
  return (
    <group ref={g} data-testid="dash-vulnyx">
      <group scale={1.6}>
        {look ? <Suspense fallback={null}><SpiritFigure sp="fox" look={look} clip={playing ? 'run' : 'idle'} /></Suspense>
          : <mesh position-y={0.3}><sphereGeometry args={[0.2, 12, 10]} /><meshBasicMaterial color="#ffd86a" /></mesh>}
      </group>
    </group>
  )
}
function DashCam({ pose }: { pose: () => Pose }) {
  const cam = useThree(s => s.camera), at = useRef(new THREE.Vector3()), first = useRef(true)
  useFrame((_, dt) => {
    const p = pose(), want = new THREE.Vector3(...p.cam), look = new THREE.Vector3(...p.look)
    const k = first.current ? 1 : 1 - Math.exp(-dt * 3); first.current = false   // the race's own easing (no dt cap: at 3 fps a capped cam falls metres behind her)
    cam.position.lerp(want, k); at.current.lerp(look, k); cam.lookAt(at.current)
  })
  return null
}
export const sectionName = (k: SectionKind | null) => (k ? DASH_UI.sections[k] : '')
