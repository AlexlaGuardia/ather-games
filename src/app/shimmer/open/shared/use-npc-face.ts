'use client'
// M229 s1: the hook every NPC rig mounts (rules in npc-face.ts). `turn` goes on a group wrapping the whole figure (the body's turn,
// under the placing code's own rotation); after the rig poses its head each frame, call `head(obj)`: it adds the head's turn on top
// of the pose (poseFolk sets the head's yaw each frame; the Moglin and keeper rigs never touch it, so it is set, not added, there).
import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { FACE_REST, TALK_WALKED_OFF, atRest, claimTalk, faceStep, releaseTalk, talkAt, wantToward, wrapAngle, type FaceState } from './npc-face'
import { idleInit, idleMode, idleStep, type IdleMode, type IdleSpec, type IdleState } from './npc-idle'   // M229 s2

const P = new THREE.Vector3(), Z = new THREE.Vector3(), H = new THREE.Vector3()

/** read-only probe (scripts/m229-npc-face-check.mts): the figure the talk is on, where it faces and where the keeper is */
type Probe = { x: number; z: number; rest: number; body: number; head: number; face: number; toKeeper: number; err: number; kind: string }
const probe = (p: Probe | null, kind: string) => {
  if (typeof window === 'undefined') return
  const w = window as unknown as { __npcFace?: Record<string, Probe | null> }
  w.__npcFace = { ...(w.__npcFace ?? {}), [kind]: p }
}

/** read-only probe (scripts/m229-npc-idle-check.mts), 4 Hz: where an idling figure stands (world), its post, where it faces */
type IdleProbe = { x: number; z: number; hx: number; hz: number; r: number; yaw: number; glance: number; mode: IdleMode; moving: boolean; t: number }
const idleProbe = (kind: string, p: IdleProbe) => {
  if (typeof window === 'undefined') return
  const w = window as unknown as { __npcIdle?: Record<string, IdleProbe> }
  ;(w.__npcIdle ??= {})[kind] = p
}

/** `idle` (M229 s2, npc-idle.ts): the placer stands this figure at a post; it lives there (steps within r, glances, shifts) */
export function useNpcFace(kind: string, seated = false, idle?: IdleSpec | null, seed = 0) {
  const turn = useRef<THREE.Group>(null)
  const s = useRef<FaceState>(FACE_REST), me = useRef({}), headSet = useRef(0), was = useRef(false)
  const life = useRef<IdleState>(idleInit(seed + kind.length * 0.37)), mineLast = useRef(false), clock = useRef({ t: 0, probe: 0 })
  useEffect(() => () => { releaseTalk(me.current) }, [])
  useFrame(({ camera }, dt) => {
    const g = turn.current; if (!g?.parent) return
    if (!idle) {
      if (life.current.x || life.current.z || life.current.yaw) { life.current = idleInit(seed); g.position.set(0, 0, 0); g.rotation.z = 0 }
      if (!talkAt() && atRest(s.current)) { if (g.rotation.y !== 0) g.rotation.y = 0; headSet.current = 0; return }
    }
    g.parent.getWorldPosition(H)
    Z.set(0, 0, 1).transformDirection(g.parent.matrixWorld)
    const rest = Math.atan2(Z.x, Z.z), keeper = { x: camera.position.x, z: camera.position.z }
    // where the figure really stands: its post plus the idle step, turned by the post's facing
    const L = idle ? life.current : null
    if (L) { const c = Math.cos(rest), n = Math.sin(rest); P.set(H.x + L.x * c + L.z * n, H.y, H.z - L.x * n + L.z * c) } else P.copy(H)
    const mine = claimTalk(me.current, P.x, P.z) && Math.hypot(keeper.x - P.x, keeper.z - P.z) < TALK_WALKED_OFF
    let idleYaw = 0, glance = 0
    if (idle && L) {
      const mode = idleMode(mine || mineLast.current, Math.hypot(keeper.x - P.x, keeper.z - P.z), Math.hypot(keeper.x - H.x, keeper.z - H.z))
      const n = idleStep(L, dt, idle, mode)
      life.current = n; mineLast.current = mine
      g.position.set(n.x, 0, n.z); g.rotation.z = n.lean
      idleYaw = n.yaw; glance = n.glance
      clock.current.t += Math.min(0.1, dt)
      if (clock.current.t - clock.current.probe > 0.25) {
        clock.current.probe = clock.current.t
        idleProbe(kind, { x: P.x, z: P.z, hx: H.x, hz: H.z, r: idle.r, yaw: wrapAngle(rest + n.yaw + s.current.body), glance: n.glance + s.current.head, mode, moving: n.moving, t: clock.current.t })
      }
    }
    // s1: the face-turn is measured from where the idle turn has the body now, so it lands on the keeper while that turn eases out
    const want = mine ? wantToward(P, rest + idleYaw, keeper) : null
    s.current = faceStep(s.current, want, dt, seated)
    g.rotation.y = s.current.body + idleYaw
    headSet.current = s.current.head + glance
    if (mine || was.current) {
      const face = rest + idleYaw + s.current.body + s.current.head + glance, to = Math.atan2(keeper.x - P.x, keeper.z - P.z)
      probe({ x: P.x, z: P.z, rest, body: s.current.body, head: s.current.head, face: wrapAngle(face), toKeeper: to, err: Math.abs(wrapAngle(face - to)) * 180 / Math.PI, kind }, kind)
      was.current = mine || !atRest(s.current)
    }
  })
  /** after the pose: `add` = the rig set the head's yaw this frame (poseFolk), else the yaw is ours alone */
  const head = (o: THREE.Object3D | null | undefined, add = false) => { if (!o) return; if (add) o.rotation.y += headSet.current; else o.rotation.y = headSet.current }
  /** M229 s2: the figure is taking an idle step (the rig plays its own walk) */
  const moving = () => !!idle && life.current.moving
  return { turn, head, moving }
}
