'use client'
// BETA M273 s3: THE WORKROOM IDLERS, DRAWN. Rules: workroom-idlers.ts (pure). Sporeling / Sporehound by the alchemy table (they
// dance on each craft at the set), Dustwhisker / Tuskroot in the Farm's back corners, while the keeper is home and owns them
// and their room stands. Each draws via CompanionBody (its model where one is built, owner preview unchanged; else its glow).
// Mount in the Canvas at the keeper's own plot.
// Probe (checks): window.__workroomIdlers = { list: [{ id, at, ax, az, x, z, frames, bad, dances, dancing }] } (read-only).
import { useMemo, useRef, useSyncExternalStore } from 'react'
import { useFrame } from '@react-three/fiber'
import type * as THREE from 'three'
import { CompanionBody } from '../shared/companion-follower'
import { metCompanions, subscribeCompanion, companionRev } from '../shared/companion'
import { workWalls } from './workshop'
import { slabLift, type Works } from './rooms'
import { floorAt } from './plot-found'
import { areaOf, idlersOf, startIdle, stepIdle, craftCount, IDLE, type Area, type IdlerId, type Idle, type IdleAt } from './workroom-idlers'

type Row = { id: IdlerId; at: IdleAt; ax: number; az: number; x: number; z: number; frames: number; bad: number; dances: number; dancing: boolean; clip?: string | null }
type Probe = { list: Row[] }
const probe = (): Probe | null => (typeof window === 'undefined' ? null : ((window as unknown as { __workroomIdlers?: Probe }).__workroomIdlers ??= { list: [] }))

export function WorkroomIdlers({ ground, works }: { ground: (x: number, z: number) => number; works: Works }) {
  useSyncExternalStore(subscribeCompanion, companionRev, () => 0)
  const met = metCompanions().map(c => c.id)
  // a room rising finishes on its own clock: look again every few seconds (cheap) so a Farm that finishes raising gets its pair
  const now = Math.floor(Date.now() / 5000) * 5000
  const solid = useMemo(() => workWalls(works), [works])
  const list = idlersOf(met, works, now)
  const pr = probe()
  if (pr) pr.list = pr.list.filter(r => list.some(l => l.id === r.id))
  return <>{list.map(l => { const a = areaOf(l.id, works, solid, now); return a ? <Idler key={`${l.id}:${a.anchor.id}`} id={l.id} area={a} ground={ground} works={works} /> : null })}</>
}

function Idler({ id, area, ground, works }: { id: IdlerId; area: Area; ground: (x: number, z: number) => number; works: Works }) {
  const g = useRef<THREE.Group>(null), d = useRef<THREE.Group>(null), m = useRef<Idle | null>(null), t = useRef(0), seen = useRef(craftCount())
  const areaRef = useRef(area); areaRef.current = area
  const worksRef = useRef(works); worksRef.current = works
  useFrame((_, dtRaw) => {
    const grp = g.current, dg = d.current; if (!grp || !dg) return
    const dt = Math.min(0.05, dtRaw), a = areaRef.current
    t.current += dt
    const c = craftCount(), danced = c !== seen.current; seen.current = c
    if (!m.current) { m.current = startIdle(id, a, Math.random); if (!m.current) { grp.visible = false; return } }
    const n = stepIdle(id, m.current, dt, Math.random, a, danced); if (!n) { grp.visible = false; return }
    m.current = n
    const gy = ground(n.x, n.z), base = Number.isFinite(gy) ? gy : 0, y = floorAt(worksRef.current, base, n.x, n.z) + slabLift(worksRef.current, n.x, n.z)
    grp.visible = true
    grp.position.set(n.x, y, n.z)
    let dy = n.yaw - grp.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); grp.rotation.y += dy * Math.min(1, dt * 5)
    // the dance: a model with a 'dance' clip plays it by name (Sporeling's glb, hub 41fac735: 2.4 s = IDLE.dance); the glow (or a
    // model without one) does little hops and a spin, easing out as it ends
    const u = dg.userData
    u.clip = n.dance > 0 ? 'dance' : undefined
    const byClip = n.dance > 0 && u.playing === 'dance'
    const k = n.dance > 0 && !byClip ? Math.min(1, n.dance / 0.4) : 0, ph = (IDLE.dance - n.dance) * 7
    dg.position.y = k * Math.abs(Math.sin(ph)) * 0.22
    dg.rotation.y = n.dance > 0 && !byClip ? (IDLE.dance - n.dance) * Math.PI * 1.6 : dg.rotation.y * Math.max(0, 1 - dt * 6)
    dg.rotation.z = k * Math.sin(ph * 0.5) * 0.25
    u.speed = n.dance > 0 ? 1.2 : n.speed; u.still = n.speed < 0.15 && n.dance <= 0 ? (Number(u.still) || 0) + dt : 0; u.nap = 0; u.t = t.current
    const pr = probe()
    if (pr) {
      let row = pr.list.find(r => r.id === id)
      if (!row) { row = { id, at: a.at, ax: a.anchor.x, az: a.anchor.z, x: n.x, z: n.z, frames: 0, bad: 0, dances: 0, dancing: false }; pr.list.push(row) }
      row.at = a.at; row.ax = a.anchor.x; row.az = a.anchor.z; row.x = n.x; row.z = n.z; row.frames++
      if (!a.clear(n.x, n.z)) row.bad++
      if (danced && n.dance > 0) row.dances++
      row.dancing = n.dance > 0
      row.clip = typeof u.playing === 'string' ? u.playing : null
    }
  })
  return <group ref={g} visible={false}><group ref={d}><CompanionBody id={id} /></group></group>
}
