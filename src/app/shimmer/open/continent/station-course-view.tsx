'use client'
// ── ACT 1 OF THE SPINE: VEYRA'S COURSE, live (BETA M402 s1). Layout + run rules: station-course.ts; the act's rules: spine.ts.
// Drawn only for a keeper on the spine (?spine=1) in act 1. Stand in the start gate (after Veyra's T1) and the clock runs and the
// Repeater is in hand (click fires, hit-scan, the same sim as the gun shop: shared/gunplay.ts). M431 v2: follow the marked path
// to spots 1, 2, 3 in order (the lit gate is the next one; a spot's banner carries its number in pips), knock its plates (two
// standing + one MOBILE on its loop, the loop drawn on the ground), and the path brings you back to the start gate = the finish.
// The verdict waits at Veyra's desk (the page's talk). GRAYBOX look (plain colours): Jin's guess for Alex's call.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RANGE_GUNS, holdGun, stepGun, hitscan, stepPlates, PLATE, type GunState, type Round, type Target } from '../shared/gunplay'
import { Tracers, type TracerShot } from '../shared/tracers'
import { hudSay } from '../shared/game-hud'
import { touch } from '../shared/touch'   // BETA M433: the pad's trigger + sights (pad-bridge.tsx writes touch.fire / touch.aim)
import { stepSights, dropSights } from '../gun-range'   // BETA M433: the one ADS the page zooms the camera for
import { COURSE_PAR, courseOpen, finishRun, fmtPar, fmtTime, scoredTime } from '../shared/spine'   // labels SIGNED (athernyx 96224c1)
import { getSpine, putSpine, setSpineRunning, setSpineSpot, useSpine } from '../shared/spine-store'
import { T1_START } from '../shared/station-course-lines'
import { REPEATER_HUD_MOUSE, repeaterHudPad } from '../shared/station-open-lines'
import { padKindNow } from '../shared/pad-bridge'
import { VEYRA_NAME } from '../shared/veyra-lines'
import { startRun, stepRun, runFinished, hitPlate, missedPlates, plateAt, freshGate, stepGate, countShown, gameDt, stopsOf, type Course, type Run, type StartGate } from './station-course'
import { openingTalks, openingHandedRepeater } from './station-open-view'
import { COURSE_GATE_CARD, gateCardOn } from '../shared/course-gate-lines'   // BETA M521
import { play as sfx } from '../shared/sfx'

// ── M432 s5 F2 + F7: THE RUN HUD (outside the Canvas: CourseRunHud), fed by the course each frame. Up from the moment the gate arms:
// the time (0:00.0 until the clock runs), the par, the stops passed (n/3), the 3-2-1, and the Repeater hint for the whole first run.
// Words: only 'par' (signed build label) + numbers; the hint is the signed lark 12-05e line.
export interface RunHud { time: string; par: string; stops: string; count: number | null; hint: string | null; running: boolean
  /** M432 s6: the gate is armed (false = only the Repeater is handed over, in the opening: the hint alone shows) */ armed?: boolean
  /** M521: the signed start-gate card (lark 12-09b (a)), null = not now */ card?: string | null }
let runHud: RunHud | null = null, runHudKey = ''
const hudSubs = new Set<() => void>()
function putRunHud(h: RunHud | null) {
  const k = h ? `${h.time}|${h.stops}|${h.count}|${h.hint}|${h.running}|${h.armed}|${h.card ?? ''}` : ''
  if (k === runHudKey) return
  runHudKey = k; runHud = h; hudSubs.forEach(f => f())
}
const hudSub = (f: () => void) => { hudSubs.add(f); return () => { hudSubs.delete(f) } }
export function CourseRunHud() {
  const h = useSyncExternalStore(hudSub, () => runHud, () => null)
  if (!h) return null
  return (
    <div data-course-hud={h.running ? 'run' : h.count !== null ? 'count' : h.armed === false ? 'hand' : 'armed'} style={{ position: 'absolute', top: 86, left: '50%', transform: 'translateX(-50%)', display: 'grid', justifyItems: 'center', gap: 6, pointerEvents: 'none', zIndex: 29 }}>
      {h.armed !== false && <div style={{ display: 'flex', gap: 14, padding: '6px 16px', borderRadius: 10, background: 'rgba(20,22,26,.78)', color: '#f3e3c3', font: '600 18px system-ui', fontVariantNumeric: 'tabular-nums' }}>
        <span data-course-time>{h.time}</span><span data-course-par style={{ opacity: 0.8 }}>par {h.par}</span><span data-course-stops>{h.stops}</span>
      </div>}
      {h.count !== null && <div data-course-count style={{ font: '800 64px system-ui', color: '#f3e3c3', textShadow: '0 3px 14px rgba(0,0,0,.6)' }}>{h.count}</div>}
      {h.card && <div data-course-gate-card style={{ padding: '6px 14px', borderRadius: 10, background: 'rgba(20,22,26,.78)', color: '#f3e3c3', font: '600 15px system-ui', border: '1px solid rgba(243,227,195,.35)' }}>{h.card}</div>}
      {h.hint && <div data-course-hint style={{ padding: '4px 12px', borderRadius: 8, background: 'rgba(20,22,26,.6)', color: '#f3e3c3', font: '500 14px system-ui' }}>{h.hint}</div>}
    </div>
  )
}

const GATE_COL: Record<string, string> = { start: '#3fae6a', spot: '#e0b23c', finish: '#3fae6a' }
const PATH_W = 2.2, PATH_COL = '#d9c79a', ARROW_COL = '#8a5a2b', LOOP_COL = '#c8553d'

/** M431: the path, a flat lane on the (level) cut, with an arrow every few metres pointing the way round */
function CoursePath({ path, ground }: { path: Course['path']; ground: (x: number, z: number) => number }) {
  const segs = useMemo(() => {
    const out: { x: number; z: number; y: number; len: number; yaw: number; arrows: number[] }[] = []
    for (let i = 0; i + 1 < path.length; i++) {
      const a = path[i], b = path[i + 1], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz)
      if (len < 0.01) continue
      const n = Math.max(1, Math.floor(len / 4)), arrows: number[] = []
      for (let k = 0; k < n; k++) arrows.push(-len / 2 + (k + 0.5) * (len / n))
      const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2
      out.push({ x, z, y: ground(x, z), len, yaw: Math.atan2(dx, dz), arrows })
    }
    return out
  }, [path, ground])
  return (
    <group>
      {segs.map((g, i) => (
        <group key={i} position={[g.x, g.y, g.z]} rotation-y={g.yaw}>
          {/* local +z runs along the segment; the lane overlaps the next one a little so the corners close */}
          <mesh rotation-x={-Math.PI / 2} position-y={0.04}><planeGeometry args={[PATH_W, g.len + PATH_W * 0.6]} /><meshBasicMaterial color={PATH_COL} /></mesh>
          {g.arrows.map((u, k) => (
            <mesh key={k} rotation-x={-Math.PI / 2} position={[0, 0.06, u]}><circleGeometry args={[0.55, 3, -Math.PI / 2]} /><meshBasicMaterial color={ARROW_COL} /></mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

/** M431: a mobile plate's loop, traced on the ground */
function PlateLoopLine({ loop, y }: { loop: NonNullable<Course['plates'][number]['loop']>; y: number }) {
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = []
    for (let k = 0; k <= 48; k++) { const a = (k / 48) * Math.PI * 2; pts.push(new THREE.Vector3(loop.cx + loop.ax * Math.cos(a) + loop.bx * Math.sin(a), y + 0.07, loop.cz + loop.az * Math.cos(a) + loop.bz * Math.sin(a))) }
    return new THREE.BufferGeometry().setFromPoints(pts)
  }, [loop, y])
  useEffect(() => () => geo.dispose(), [geo])
  return <lineLoop geometry={geo}><lineBasicMaterial color={LOOP_COL} /></lineLoop>
}

function Gate({ x, z, r, y, col, lit, n = 0 }: { x: number; z: number; r: number; y: number; col: string; lit: boolean; /** M431: a spot's number, as pips on its banner */ n?: number }) {
  return (
    <group position={[x, y, z]}>
      {[-1, 1].map(k => (
        <mesh key={k} position={[k * r, 1.4, 0]}><boxGeometry args={[0.22, 2.8, 0.22]} /><meshBasicMaterial color="#3b3530" /></mesh>
      ))}
      <mesh position={[0, 2.7, 0]}><boxGeometry args={[r * 2 + 0.2, 0.36, 0.08]} /><meshBasicMaterial color={col} toneMapped={false} transparent opacity={lit ? 1 : 0.45} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.06}><ringGeometry args={[r - 0.18, r, 32]} /><meshBasicMaterial color={col} toneMapped={false} transparent opacity={lit ? 0.9 : 0.35} /></mesh>
      {lit && <mesh rotation-x={-Math.PI / 2} position-y={0.05}><circleGeometry args={[r - 0.18, 32]} /><meshBasicMaterial color={col} toneMapped={false} transparent opacity={0.22} /></mesh>}
      {Array.from({ length: n }, (_, k) => (
        <mesh key={k} position={[(k - (n - 1) / 2) * 0.5, 3.15, 0]}><sphereGeometry args={[0.16, 10, 8]} /><meshBasicMaterial color={col} toneMapped={false} /></mesh>
      ))}
    </group>
  )
}

/** M432 s7 (hub 12-09, K-d3 shot: the hint said Repeater over empty hands): the course's gun in the keeper's hands, read by the
 *  page's fp rig every frame (stepFpRig -> fpRigView's `course` -> FpGun draws it). null = no course gun in hand. */
export interface CourseHand { id: string; aiming: boolean; firedAt: number; reloading: boolean }
let courseHandNow: CourseHand | null = null
export const courseHand = (): CourseHand | null => courseHandNow

export function StationCourse({ course, ground, focus }: { course: Course; ground: (x: number, z: number) => number; focus: React.MutableRefObject<THREE.Vector3> }) {
  const spine = useSpine()
  const on = !!spine && spine.act === 1
  const { camera, gl } = useThree()
  const run = useRef<Run | null>(null)
  const armedS = useRef(0)   // M521: game s the gate has stood armed with no run
  const clock = useRef(0)   // M432 s5 F15: GAME seconds (each frame capped as the walker's), the run's clock: par is fair on a slow box
  const gate = useRef<StartGate>(freshGate()), lastP = useRef<{ x: number; z: number } | null>(null)
  const [next, setNext] = useState(1)
  const gun = useRef<GunState | null>(null)
  const trigger = useRef(false)
  const aimHeld = useRef(false), adsNow = useRef(0)   // M433: right mouse held (the pad's LT is touch.aim)
  const rounds = useRef<Round[]>([])
  const shots = useMemo<TracerShot[]>(() => [], [])
  const seed = useRef(11)
  const rand = () => { seed.current = (seed.current * 16807) % 2147483647; return seed.current / 2147483647 }
  const targets = useRef<Target[]>([])
  const groups = useRef<(THREE.Group | null)[]>([])
  useEffect(() => {
    targets.current = course.plates.map(p => ({ id: p.id, x: p.x, y: ground(p.x, p.z), z: p.z, yaw: p.yaw, swing: 0, swingV: 0, hits: 0, flash: 0, lastZone: null }))
  }, [course, ground])
  /** M431: the mobile plates run their loops (from page load, run or not, so the keeper sees them moving) */
  const movePlates = () => {
    const secs = performance.now() / 1000
    course.plates.forEach((p, i) => {
      const t = targets.current[i]; if (!t || !p.loop) return
      const q = plateAt(p, secs); t.x = q.x; t.z = q.z
    })
  }
  const eye = useMemo(() => new THREE.Vector3(), []), aim = useMemo(() => new THREE.Vector3(), [])

  // the start gate is the marker's spot for 'course-start'; 'course' follows the next gate during a run
  useEffect(() => {
    const st = course.gates[0]
    setSpineSpot('course-start', { zone: 'continent', x: st.x, z: st.z })
    return () => { setSpineSpot('course-start', null); setSpineSpot('course', null); setSpineRunning(false) }
  }, [course])

  const shootAlong = (dx: number, dy: number, dz: number) => {
    const l = Math.hypot(dx, dy, dz) || 1
    const g = gun.current?.gun
    const res = hitscan(eye, { x: dx / l, y: dy / l, z: dz / l }, targets.current, () => false, { dmg: g?.damage ?? 18, crit: g?.crit ?? 27, shove: 1 }, eye)
    if (res.hit && run.current) run.current = hitPlate(run.current, res.hit.target)
    shots.push({ sx: eye.x, sy: eye.y - 0.25, sz: eye.z, tx: res.x, ty: res.y, tz: res.z, nx: res.nx, ny: res.ny, nz: res.nz, target: !!res.hit, age: 0 })
    return !!res.hit
  }
  const finish = (now: number) => {
    const r = run.current; if (!r) return
    const raw = now - r.t0, N = course.plates.length, missed = missedPlates(r, N), scored = scoredTime(raw, missed)   // M431 s1: his course counts its own plates
    const s = getSpine(); if (s) putSpine(finishRun(s, scored))
    hudSay(`Finish · ${fmtTime(scored)} · par ${fmtPar(COURSE_PAR)} · plates ${N - missed}/${N}`, 'info', 8)
    run.current = null; trigger.current = false; aimHeld.current = false; adsNow.current = 0; dropSights(); setSpineRunning(false); setSpineSpot('course', null); setNext(1)
    last.current = { raw, scored, missed }
  }
  const last = useRef<{ raw: number; scored: number; missed: number } | null>(null)

  useEffect(() => {
    const locked = () => document.pointerLockElement === gl.domElement
    const down = (e: MouseEvent) => { if (e.button === 0 && gun.current && locked()) trigger.current = true; if (e.button === 2 && gun.current && locked()) aimHeld.current = true }
    const up = (e: MouseEvent) => { if (e.button === 0) trigger.current = false; if (e.button === 2) aimHeld.current = false }
    window.addEventListener('mousedown', down); window.addEventListener('mouseup', up)
    // probe for the scripted prod check (scripts/m402-s1-course-check.mts): read the run; shoot(id) fires ONE round from the
    // eye at a plate (the same hit-scan a click takes; the script stands in for the aim)
    ;(window as unknown as { __course?: unknown }).__course = {
      ads: () => adsNow.current, held: () => gun.current && { id: gun.current.gun.id, ammo: gun.current.ammo },   // M433: the sights (0..1) + the gun in hand (m433-pad-guns-check)
      course: () => course, run: () => run.current && { ...run.current, secs: clock.current - run.current.t0 }, last: () => last.current,
      gate: () => ({ ...gate.current, shown: countShown(gate.current), talking: openingTalks() }), clock: () => clock.current,   // M432 s5
      plates: () => targets.current.map(t => ({ id: t.id, x: t.x, z: t.z, down: t.hits > 0 })),   // M431: where each plate is now
      shoot: (id: number) => {
        movePlates()
        const t = targets.current[id]; if (!t || !run.current) return false
        camera.getWorldPosition(eye)
        return shootAlong(t.x - eye.x, t.y + PLATE.cy - eye.y, t.z - eye.z)
      },
    }
    return () => { window.removeEventListener('mousedown', down); window.removeEventListener('mouseup', up); if (adsNow.current > 0) dropSights(); putRunHud(null); courseHandNow = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, course])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20)
    movePlates()
    stepPlates(targets.current, dt)
    targets.current.forEach((t, i) => { const g = groups.current[i]; if (g) { g.position.x = t.x; g.position.z = t.z; g.rotation.x = -(t.hits > 0 ? 1.35 : t.swing) } })   // a plate hit lies down for the run
    const s = getSpine()
    if (!s || s.act !== 1) { putRunHud(null); return }
    clock.current += gameDt(rawDt)
    const now = clock.current, p = focus.current
    const lp = lastP.current, moved = lp ? Math.hypot(p.x - lp.x, p.z - lp.z) : 0
    lastP.current = { x: p.x, z: p.z }
    const open = courseOpen(s), talks = openingTalks(), armed = open && !talks
    armedS.current = armed && !run.current ? armedS.current + gameDt(rawDt) : 0   // M521: the gate card waits GATE_CARD_DELAY_S
    // F7 + s6 (12-09a (c)): the Repeater is in hand from Veyra's open-repeater beat (or the gate arming, a keeper who skipped the
    // opening), and stays through the act
    const handed = openingHandedRepeater()
    if ((armed || handed) && !gun.current) { const row = RANGE_GUNS.find(q => q.id === 'repeater'); if (row) gun.current = holdGun(row) }
    if (!run.current) {
      const st = course.gates[0]
      // F1: the gate arms only after the opening; walk into it, a 3-2-1, then the clock
      const r = stepGate(gate.current, { open, talking: talks, inGate: Math.hypot(p.x - st.x, p.z - st.z) <= st.r, moved, dt: gameDt(rawDt) })
      gate.current = r.g
      if (r.go) {
        run.current = startRun(now); setSpineRunning(true)
        for (const t of targets.current) { t.hits = 0; t.swing = 0; t.swingV = 0 }
        hudSay(`${VEYRA_NAME}: ${T1_START}`, 'caption', 4)
        sfx('course-buzzer')   // s6: the buzzer Veyra's briefing names (12-09a: "The clock starts at the buzzer."); sounds.json gates it
      }
    }
    if (run.current) {
      const before = run.current.next
      run.current = stepRun(course, run.current, p.x, p.z)
      if (run.current.next !== before) setNext(run.current.next)
      const g = course.gates[run.current.next]
      if (g) setSpineSpot('course', { zone: 'continent', x: g.x, z: g.z })
      if (runFinished(course, run.current)) { finish(now); putRunHud(null); return }
    }
    // F2: the run HUD, from the gate arming; F7: the Repeater hint for the whole first run (lark 12-05e, by device)
    // s6: from the hand-over the hint alone shows (data-course-hud 'hand'); the time / par / stops join it when the gate arms
    if (armed || run.current || (handed && s.runs === 0)) {
      const st = stopsOf(course, run.current)
      putRunHud({ time: fmtTime(run.current ? now - run.current.t0 : 0), par: fmtPar(COURSE_PAR), stops: `${st.done}/${st.of}`, count: countShown(gate.current),
        hint: s.runs === 0 ? (padKindNow() ? repeaterHudPad(padKindNow()) : REPEATER_HUD_MOUSE) : null, running: !!run.current, armed: armed || !!run.current,
        card: gateCardOn({ armedS: armedS.current, counting: countShown(gate.current) !== null, running: !!run.current }) ? COURSE_GATE_CARD : null })
    } else putRunHud(null)
    const G = gun.current
    if (G) {
      camera.getWorldPosition(eye); camera.getWorldDirection(aim)
      // M433: the pad plays the course too: RT = touch.fire, LT = touch.aim (the Ather side's map), right mouse aims
      adsNow.current = stepSights((aimHeld.current || touch.aim) && G.reloading <= 0, G.gun.slot, dt)
      stepGun(G, dt, trigger.current || touch.fire, eye, aim, rand, rounds.current, adsNow.current > 0.6)
      const fired = rounds.current.length > 0
      for (const r of rounds.current) shootAlong(r.vx, r.vy, r.vz)
      rounds.current.length = 0
      // s7: the same gun, drawn: FpGun poses it (aim = these sights, a round = its kick)
      courseHandNow = { id: G.gun.id, aiming: (aimHeld.current || touch.aim) && G.reloading <= 0, firedAt: fired ? performance.now() : courseHandNow?.firedAt ?? -Infinity, reloading: G.reloading > 0 }
    }
  })

  if (!on) return null
  return (
    <group>
      <CoursePath path={course.path} ground={ground} />
      {/* the finish IS the start gate (the path loops back): one gate drawn, lit before a run and on the way home */}
      {course.gates.map((g, i) => (g.kind === 'finish' ? null : <Gate key={g.id} x={g.x} z={g.z} r={g.r} y={ground(g.x, g.z)} col={GATE_COL[g.kind]} n={g.n}
        lit={i === 0 ? next === 1 || next === course.gates.length - 1 : i === next} />))}
      {course.plates.map(p => (p.loop ? <PlateLoopLine key={`l${p.id}`} loop={p.loop} y={ground(p.x, p.z)} /> : null))}
      {course.plates.map((p, i) => (
        <group key={p.id} ref={el => { groups.current[i] = el }} position={[p.x, ground(p.x, p.z), p.z]} rotation-y={p.yaw}>   {/* a mobile plate's x/z follow its loop (useFrame) */}
          <mesh position-y={PLATE.cy}><boxGeometry args={[PLATE.w, PLATE.h, 0.05]} /><meshBasicMaterial color="#e8dcc2" /></mesh>
          <mesh position={[0, PLATE.cy, 0.03]}><ringGeometry args={[0.12, 0.16, 20]} /><meshBasicMaterial color="#8c2f24" /></mesh>
          <mesh position-y={PLATE.cy / 2 - 0.2}><boxGeometry args={[0.08, PLATE.cy - 0.4, 0.08]} /><meshBasicMaterial color="#3b3530" /></mesh>
        </group>
      ))}
      <Tracers shots={shots} />
    </group>
  )
}
