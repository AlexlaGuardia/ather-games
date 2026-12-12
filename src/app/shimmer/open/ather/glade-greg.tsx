'use client'
// GREGORY AT MOONWELL GLADE (BETA M30 part 2; canon 44bc0c1 + his look dd2f922). He left the keeper's plot: he sits just
// outside his home at the Wilds' front door, in his LOCKED look (shared/folk-model.tsx NAMED_LOOKS.gregory: round, short,
// spectacles, crinkly eyes, waistcoat over shirtsleeves, a pencil behind one ear), on a bench by the pool. E at him is the
// conversation (greg-talk.ts) and, from it, the plot-ground screen. M166: he is shared/greg-model.tsx (the look Alex locked
// 11-25) and Blue lies at the bench's end (glade-blue.tsx). Mount in the Wilds only; `loaded(x, z)` is the ground height or null while his tile is not streamed in.
//
// BETA M32 (11-19) GREG WALKS: on his tour (greg-tour.ts) he gets up and walks to each stop (shared/folk-path.ts), waits there
// for the keeper (turning to them and waving if they lag), then calls `onArrive(i)` once they are near: page.tsx shows that
// stop's bubble. Off the tour he walks back to his bench and sits. `hold` (a talk is open) keeps him where he stands, facing
// the keeper. `live` publishes where he is NOW (the talk bubble, the camera and E read it), not his bench.
import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import type * as THREE from 'three'
import type { FolkAction } from '../shared/folk-model'
import { GregModel } from '../shared/greg-model'
import { Blue } from './glade-blue'
import { YoungDewbears } from './glade-dewbears-view'
import { BLUE_AT } from './blue-look'
import { stepWalk, startWalk, faceYaw, turnToward, TURN_RATE, type Walk, type Pt } from '../shared/folk-path'
import { gregSpot } from './moonwell-glade'
import { GladeHome } from './glade-home-view'
import { gladeHomeY } from './glade-home'
import { tourLeg, tourStops } from './greg-tour'
import { IDLE_SEATED } from '../shared/npc-idle'   // M229 s2
import { walkStep, startWalkState, homeWay, ESCORT_SPEED, type WalkPlan, type WalkState } from './greg-walk'   // BETA M554
import { WALK_LINES, type WalkTrigger } from './greg-walk-lines'

export const BENCH_H = 0.48
/** how near the keeper must come before Greg starts a stop's talk; past LAG he stops walking and waits for them */
export const TOUR_NEAR = 5, TOUR_LAG = 11
export interface GregLive { x: number; z: number; seated: boolean }
/** the tour as the scene needs it: which stop he is heading for / standing at, and whether its talk is open */
export interface GregTourState { i: number; talk: boolean }
/** BETA M554: Greg walks the keeper to Bonn (greg-walk.ts): the plan, and what the page does when he speaks / the walk ends */
export interface GregEscort { plan: WalkPlan; onSay: (id: WalkTrigger) => void; onDone: (s: WalkState) => void; /** lark 12-12e: he sets off (once a walk) */ onSetoff?: () => void }

type Mode = 'sit' | FolkAction
export function GladeGreg({ loaded, land, tour = null, hold = false, wait = false, keeper, onArrive, live, escort = null }: {
  loaded: (x: number, z: number) => number | null
  /** the land itself (no pads): what his home stands on */ land: (x: number, z: number) => number
  tour?: GregTourState | null; hold?: boolean
  /** M554 s7: the walkthrough's lock is up (W1-W5 after his send): on the walk he stands up and waits facing the keeper, rules paused */ wait?: boolean
  keeper?: MutableRefObject<{ x: number; z: number }>
  onArrive?: (i: number) => void
  live?: MutableRefObject<GregLive>
  escort?: GregEscort | null
}) {
  const s = gregSpot(), y = loaded(s.x, s.z)
  const g = useRef<THREE.Group>(null)
  const walk = useRef<Walk>(startWalk(s, s.yaw))
  const path = useRef<{ key: string; pts: Pt[] } | null>(null)
  const arrived = useRef(-1), lastY = useRef(y ?? 0)
  const [mode, setMode] = useState<Mode>('sit')
  const modeRef = useRef<Mode>('sit')
  // M153 s1c-1: the layer landed (or a roll back) and his bench moved: seated, he goes with it; walking, he walks home to it
  useEffect(() => { if (modeRef.current === 'sit') { walk.current = startWalk(s, s.yaw); path.current = null } }, [s.x, s.z, s.yaw])   // eslint-disable-line react-hooks/exhaustive-deps
  const setM = (m: Mode) => { if (modeRef.current !== m) { modeRef.current = m; setMode(m) } }
  useEffect(() => { if (!tour) arrived.current = -1 }, [tour])
  // BETA M554: the walk to Bonn: its rules' state (game time: this frame loop's dt), the leg he has walked to its end
  const esc = useRef<{ plan: WalkPlan; s: WalkState; legDone: number } | null>(null)
  useEffect(() => {
    if (escort) { esc.current = { plan: escort.plan, s: startWalkState(), legDone: -1 }; path.current = null }
    else if (esc.current) {   // the walk ended (or was called off): home the way he came, not across the valley
      const back = homeWay(esc.current.plan.route, walk.current); esc.current = null;   // M554 s3: only the part he walked path.current = { key: 'home', pts: [...back, gregSpot()] }; walk.current.leg = 0
    }
  }, [escort?.plan])   // eslint-disable-line react-hooks/exhaustive-deps
  const escRef = useRef(escort); escRef.current = escort

  useFrame((_, dtRaw) => {
    const dt = Math.min(0.05, dtRaw), w = walk.current, k = keeper?.current
    const kd = k ? Math.hypot(k.x - w.x, k.z - w.z) : 0
    const faceKeeper = () => { if (k) w.yaw = turnToward(w.yaw, faceYaw(w, k), TURN_RATE * dt) }
    const go = (key: string, target: number) => {   // walk the leg toward stop `target` (past the last = the bench)
      if (path.current?.key !== key) { path.current = { key, pts: tourLeg(w, target) }; w.leg = 0 }
      const n = stepWalk(w, path.current.pts, dt); Object.assign(w, n)
      return n.done
    }
    const seated = modeRef.current === 'sit'
    const e = esc.current
    if (e && e.s.phase === 'done') { faceKeeper(); setM('idle') }   // the walk ended this frame: the page calls it off next
    else if (e && wait && !hold) { faceKeeper(); setM('idle') }   // M554 s7: up off the bench, facing the keeper, until the lock closes
    else if (e && !hold) {   // BETA M554: walking the keeper to Bonn
      const dtE = Math.min(0.1, dtRaw)   // the keeper's own frame cap (game time): on a starved box he slows with the keeper, never past
      const out = walkStep(e.plan, e.s, { greg: w, keeper: k ?? w, atStop: e.legDone === e.s.i }, dtE, id => WALK_LINES[id].length)
      const i = e.s.i; e.s = out.s
      if (out.setoff) escRef.current?.onSetoff?.()   // lark 12-12e glade:walk-setoff: his real set-off (the rules run only once the lock closes)
      for (const id of out.say) escRef.current?.onSay(id)
      if (out.s.phase === 'done') escRef.current?.onDone(out.s)
      if (out.hold) {
        const st = e.plan.stops[Math.min(e.s.i, e.plan.stops.length - 1)]
        if (out.face === 'look' && st) w.yaw = turnToward(w.yaw, faceYaw(w, st.look ?? k ?? w), TURN_RATE * dtE); else if (out.face === 'keeper') faceKeeper()
        // M554 s7: the set-off cue = his wave; 'talk' only while a stop's lines run (the handoff's beat after walk-4 stands quiet)
        setM(out.cue || (out.face === 'keeper' && kd > TOUR_NEAR) ? 'wave' : out.say.length || (out.face === 'look' && e.s.phase === 'stop') ? 'talk' : 'idle')
      } else if (e.s.phase === 'walk') {
        if (path.current?.key !== `walk:${i}`) { path.current = { key: `walk:${i}`, pts: e.plan.legs[e.s.i] }; w.leg = 0 }
        const n = stepWalk(w, path.current.pts, dtE, ESCORT_SPEED); Object.assign(w, n)
        if (n.done) e.legDone = e.s.i
        setM('walk')
      }
    } else if (hold || tour?.talk) {   // a talk is open: stay put (seated stays seated), face the keeper
      if (!seated) { faceKeeper(); setM(tour?.talk ? 'talk' : 'idle') }
    } else if (tour) {
      if (arrived.current === tour.i) { faceKeeper(); setM(kd > TOUR_NEAR ? 'wave' : 'idle') }
      else if (kd > TOUR_LAG && !seated) { faceKeeper(); setM('wave') }   // the keeper fell behind: wait for them
      else if (go(`stop:${tour.i}`, tour.i)) {
        if (kd <= TOUR_NEAR) { arrived.current = tour.i; setM('idle'); onArrive?.(tour.i) }
        else { faceKeeper(); setM('wave') }
      } else setM('walk')
    } else if (!seated) {   // off the tour: back to the bench, then sit facing the pool
      if (go('home', Number.MAX_SAFE_INTEGER)) { w.yaw = s.yaw; path.current = null; setM('sit') } else setM('walk')
    }
    const gy = loaded(w.x, w.z); if (gy !== null) lastY.current = gy
    if (g.current) { g.current.position.set(w.x, lastY.current, w.z); g.current.rotation.y = w.yaw }
    if (live) live.current = { x: w.x, z: w.z, seated: modeRef.current === 'sit' }
  })

  useEffect(() => {   // checks' hook (like __folk): READ where he stands (only set while he is drawn)
    if (y === null) return
    const W = window as unknown as { __greg?: unknown }
    const pub = () => { const w = walk.current; W.__greg = { x: w.x, z: w.z, y: lastY.current, pose: modeRef.current === 'sit' ? 'sit' : 'stand', action: modeRef.current, look: 'gregory', blue: (() => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return { x: s.x + BLUE_AT.x * c + BLUE_AT.z * n, z: s.z - BLUE_AT.x * n + BLUE_AT.z * c } })(), tour: tour ? { ...tour, arrived: arrived.current } : null, walk: esc.current ? { i: esc.current.s.i, phase: esc.current.s.phase, said: esc.current.s.said, stop: esc.current.plan.stops[esc.current.s.i]?.id ?? null } : null,
      // the tour's stops AS THIS PAGE HAS THEM (a lot standing Alex's blueprint moves its Moglin to the door, setLotSpot; a check that
      // computes the stops in node has no blueprints and reads stops metres off: the sweep's 1.3-5.2 m 'Greg off his stops', 11-22)
      stops: tourStops().map(t => ({ id: t.id, at: t.at, look: t.look, zone: t.zone })) } }
    pub(); const id = setInterval(pub, 100)   // M117 s2: 100 ms (the walls check samples his path at that rate)
    return () => { clearInterval(id); delete W.__greg }
  }, [y === null, tour])   // eslint-disable-line react-hooks/exhaustive-deps
  if (y === null) return null
  const hg = gladeHomeY(land), hy = Number.isFinite(hg) ? hg : y
  return (
    <>
    <GladeHome y={hy} />
    <group position={[s.x, y, s.z]} rotation-y={s.yaw}>
      {/* a plain bench: seat 0.48 m, two ends */}
      <mesh position={[0, BENCH_H - 0.03, 0.05]}><boxGeometry args={[1.5, 0.06, 0.6]} /><meshLambertMaterial color="#8a6a44" /></mesh>
      {[-0.65, 0.65].map(x => <mesh key={x} position={[x, (BENCH_H - 0.06) / 2, 0.05]}><boxGeometry args={[0.08, BENCH_H - 0.06, 0.5]} /><meshLambertMaterial color="#6f5436" /></mesh>)}
      {/* M166: Blue, his old Dewbear, at the bench's end (he keeps it while Greg tours) */}
      <group position={[BLUE_AT.x, 0, BLUE_AT.z]} rotation-y={BLUE_AT.yaw}><Blue /></group>
    </group>
    {/* M182: the seven young meadow Dewbears who stayed, roaming the garden in front of the bench (glade-dewbears.ts) */}
    <YoungDewbears bench={s} loaded={loaded} keeper={keeper} />
    <group ref={g} position={[s.x, y, s.z]} rotation-y={s.yaw}>
      <GregModel pose={mode === 'sit' ? 'sit' : 'stand'} action={mode === 'sit' ? 'idle' : mode} idle={mode === 'sit' ? IDLE_SEATED : undefined} />
    </group>
    </>
  )
}
