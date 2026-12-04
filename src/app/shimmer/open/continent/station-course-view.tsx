'use client'
// ── ACT 1 OF THE SPINE: VEYRA'S COURSE, live (BETA M402 s1). Layout + run rules: station-course.ts; the act's rules: spine.ts.
// Drawn only for a keeper on the spine (?spine=1) in act 1. Stand in the start gate (after Veyra's T1) and the clock runs and the
// Repeater is in hand (click fires, hit-scan, the same sim as the gun shop: shared/gunplay.ts); take the gates in order, jump
// the hurdle, knock the four plates from the firing line, cross the finish. The verdict waits at Veyra's desk (the page's talk).
// GRAYBOX look (posts + banners + plates in plain colours): Jin's guess for Alex's call.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RANGE_GUNS, holdGun, stepGun, hitscan, stepPlates, PLATE, type GunState, type Round, type Target } from '../shared/gunplay'
import { Tracers, type TracerShot } from '../shared/tracers'
import { hudSay } from '../shared/game-hud'
import { COURSE_PAR, courseOpen, finishRun, fmtPar, fmtTime, scoredTime } from '../shared/spine'   // labels SIGNED (athernyx 96224c1)
import { getSpine, putSpine, setSpineRunning, setSpineSpot, useSpine } from '../shared/spine-store'
import { T1_START } from '../shared/station-course-lines'
import { VEYRA_NAME } from '../shared/veyra-lines'
import { startRun, stepRun, runFinished, hitPlate, missedPlates, PLATE_COUNT, type Course, type Run } from './station-course'

const GATE_COL: Record<string, string> = { start: '#3fae6a', gate: '#e0b23c', fire: '#c8553d', finish: '#3f7fd0' }

function Gate({ x, z, r, y, col, lit }: { x: number; z: number; r: number; y: number; col: string; lit: boolean }) {
  return (
    <group position={[x, y, z]}>
      {[-1, 1].map(k => (
        <mesh key={k} position={[k * r, 1.4, 0]}><boxGeometry args={[0.22, 2.8, 0.22]} /><meshBasicMaterial color="#3b3530" /></mesh>
      ))}
      <mesh position={[0, 2.7, 0]}><boxGeometry args={[r * 2 + 0.2, 0.36, 0.08]} /><meshBasicMaterial color={col} toneMapped={false} transparent opacity={lit ? 1 : 0.45} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.06}><ringGeometry args={[r - 0.18, r, 32]} /><meshBasicMaterial color={col} toneMapped={false} transparent opacity={lit ? 0.9 : 0.35} /></mesh>
    </group>
  )
}

export function StationCourse({ course, ground, focus }: { course: Course; ground: (x: number, z: number) => number; focus: React.MutableRefObject<THREE.Vector3> }) {
  const spine = useSpine()
  const on = !!spine && spine.act === 1
  const { camera, gl } = useThree()
  const run = useRef<Run | null>(null)
  const [next, setNext] = useState(1)
  const gun = useRef<GunState | null>(null)
  const trigger = useRef(false)
  const rounds = useRef<Round[]>([])
  const shots = useMemo<TracerShot[]>(() => [], [])
  const seed = useRef(11)
  const rand = () => { seed.current = (seed.current * 16807) % 2147483647; return seed.current / 2147483647 }
  const targets = useRef<Target[]>([])
  const groups = useRef<(THREE.Group | null)[]>([])
  useEffect(() => {
    targets.current = course.plates.map(p => ({ id: p.id, x: p.x, y: ground(p.x, p.z), z: p.z, yaw: p.yaw, swing: 0, swingV: 0, hits: 0, flash: 0, lastZone: null }))
  }, [course, ground])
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
    const raw = (now - r.t0) / 1000, missed = missedPlates(r), scored = scoredTime(raw, missed)
    const s = getSpine(); if (s) putSpine(finishRun(s, scored))
    hudSay(`Finish · ${fmtTime(scored)} · par ${fmtPar(COURSE_PAR)} · plates ${PLATE_COUNT - missed}/${PLATE_COUNT}`, 'info', 8)
    run.current = null; gun.current = null; trigger.current = false; setSpineRunning(false); setSpineSpot('course', null); setNext(1)
    last.current = { raw, scored, missed }
  }
  const last = useRef<{ raw: number; scored: number; missed: number } | null>(null)

  useEffect(() => {
    const locked = () => document.pointerLockElement === gl.domElement
    const down = (e: MouseEvent) => { if (e.button === 0 && gun.current && locked()) trigger.current = true }
    const up = (e: MouseEvent) => { if (e.button === 0) trigger.current = false }
    window.addEventListener('mousedown', down); window.addEventListener('mouseup', up)
    // probe for the scripted prod check (scripts/m402-s1-course-check.mts): read the run; shoot(id) fires ONE round from the
    // eye at a plate (the same hit-scan a click takes; the script stands in for the aim)
    ;(window as unknown as { __course?: unknown }).__course = {
      course: () => course, run: () => run.current && { ...run.current, secs: (performance.now() - run.current.t0) / 1000 }, last: () => last.current,
      shoot: (id: number) => {
        const t = targets.current[id]; if (!t || !run.current) return false
        camera.getWorldPosition(eye)
        return shootAlong(t.x - eye.x, t.y + PLATE.cy - eye.y, t.z - eye.z)
      },
    }
    return () => { window.removeEventListener('mousedown', down); window.removeEventListener('mouseup', up) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, course])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20)
    stepPlates(targets.current, dt)
    targets.current.forEach((t, i) => { const g = groups.current[i]; if (g) g.rotation.x = -(t.hits > 0 ? 1.35 : t.swing) })   // a plate hit lies down for the run
    const s = getSpine()
    if (!s || s.act !== 1) return
    const now = performance.now(), p = focus.current
    if (!run.current) {
      const st = course.gates[0]
      if (courseOpen(s) && Math.hypot(p.x - st.x, p.z - st.z) <= st.r) {
        run.current = startRun(now); setSpineRunning(true)
        for (const t of targets.current) { t.hits = 0; t.swing = 0; t.swingV = 0 }
        const row = RANGE_GUNS.find(q => q.id === 'repeater')
        if (row) gun.current = holdGun(row)
        hudSay(`${VEYRA_NAME}: ${T1_START}`, 'caption', 4)
        hudSay('Repeater · click fires', 'item')
      }
      return
    }
    const before = run.current.next
    run.current = stepRun(course, run.current, p.x, p.z)
    if (run.current.next !== before) setNext(run.current.next)
    const g = course.gates[run.current.next]
    if (g) setSpineSpot('course', { zone: 'continent', x: g.x, z: g.z })
    if (runFinished(course, run.current)) { finish(now); return }
    const G = gun.current
    if (G) {
      camera.getWorldPosition(eye); camera.getWorldDirection(aim)
      stepGun(G, dt, trigger.current, eye, aim, rand, rounds.current)
      for (const r of rounds.current) shootAlong(r.vx, r.vy, r.vz)
      rounds.current.length = 0
    }
  })

  if (!on) return null
  return (
    <group>
      {course.gates.map((g, i) => <Gate key={g.id} x={g.x} z={g.z} r={g.r} y={ground(g.x, g.z)} col={GATE_COL[g.kind]} lit={i === 0 || i === next} />)}
      {course.hurdles.map((h, i) => (   // M423: turned to the lane (local x runs along it), so a lane at any bearing works
        <mesh key={i} position={[h.x, ground(h.x, h.z) + h.h / 2, h.z]} rotation-y={Math.atan2(-course.fz, course.fx)}><boxGeometry args={[h.d, h.h, h.w]} /><meshBasicMaterial color="#8a6a46" /></mesh>
      ))}
      {course.plates.map((p, i) => (
        <group key={p.id} ref={el => { groups.current[i] = el }} position={[p.x, ground(p.x, p.z), p.z]} rotation-y={p.yaw}>
          <mesh position-y={PLATE.cy}><boxGeometry args={[PLATE.w, PLATE.h, 0.05]} /><meshBasicMaterial color="#e8dcc2" /></mesh>
          <mesh position={[0, PLATE.cy, 0.03]}><ringGeometry args={[0.12, 0.16, 20]} /><meshBasicMaterial color="#8c2f24" /></mesh>
          <mesh position-y={PLATE.cy / 2 - 0.2}><boxGeometry args={[0.08, PLATE.cy - 0.4, 0.08]} /><meshBasicMaterial color="#3b3530" /></mesh>
        </group>
      ))}
      <Tracers shots={shots} />
    </group>
  )
}
