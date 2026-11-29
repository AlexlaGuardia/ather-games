'use client'
// BETA M273 s4: THE SWIMMER, DRAWN (rules: shared/swimmer.ts, pure). The keeper's picked water Mana'mal appears while a swimmer has
// her in water (locomotion's swimHeld) and is gone on land: the Wakepup swims ahead on a rope (tow), the Deepsail / Stillwyrm swims
// under her, its back at her feet (ride / carry). It plays its glb's `swim` clip by name (manamal-model.tsx's named-clip path:
// userData.clip) where the model draws (owner preview); everyone else sees the glow. The page reads `def` each tick into the
// keeper's locomotion (swimHold / swimMult) and writes `at` back.
// Probe (checks): window.__swimmer = { pick, active, how, held, shown, frames, heldMax, bobMax, clip, rope, dist, feetOverTop } (read-only).
import { useEffect, useMemo, useRef, useSyncExternalStore, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CompanionBody } from './companion-follower'
import { ManamalOrGlow } from './manamal-model'
import { metCompanions, subscribeCompanion, companionRev, swimmerPick } from './companion'
import { activeSwimmer, swimmerPose, swimHeading, type SwimmerDef } from './swimmer'
import { openLevel, subscribeForestry } from '../ather/forestry'
import { useOwnerFlag } from '../ather/use-owner-flag'

/** what the page writes each tick: the keeper's feet, look yaw, velocity, and the swim state */
export type SwimAt = { x: number; y: number; z: number; yaw: number; vx: number; vz: number; held: boolean; swimming: boolean; top: number }
type Probe = { pick: string | null; active: string | null; how: string | null; held: boolean; shown: boolean; frames: number; heldMax: number; bobMax: number; clip: string | null; rope: boolean; dist: number; feetOverTop: number }
const probe = (): Probe | null => (typeof window === 'undefined' ? null
  : ((window as unknown as { __swimmer?: Probe }).__swimmer ??= { pick: null, active: null, how: null, held: false, shown: false, frames: 0, heldMax: 0, bobMax: 0, clip: null, rope: false, dist: 0, feetOverTop: 0 }))

const subAll = (f: () => void) => { const a = subscribeCompanion(f), b = subscribeForestry(f); return () => { a(); b() } }
const rev = () => companionRev() * 1000 + (openLevel('rinning') | 0)

export function SwimmerView({ def, at }: { def: MutableRefObject<SwimmerDef | null>; at: MutableRefObject<SwimAt | null> }) {
  useSyncExternalStore(subAll, rev, () => 0)
  const owner = useOwnerFlag()
  const d = activeSwimmer(swimmerPick(), metCompanions().map(c => c.id), { owner }, openLevel('rinning'))
  def.current = d
  useEffect(() => () => { def.current = null }, [def])
  useFrame(() => {   // the probe's pace readout runs with or without a swimmer (no swimmer = the bob)
    const k = at.current, pr = probe(); if (!k || !pr) return
    const sp = Math.hypot(k.vx, k.vz); pr.held = k.held
    if (k.held) pr.heldMax = Math.max(pr.heldMax, sp); else if (k.swimming) pr.bobMax = Math.max(pr.bobMax, sp)
  })
  const pr = probe()
  if (pr) { pr.pick = swimmerPick(); pr.active = d?.id ?? null; pr.how = d?.how ?? null }
  return d ? <Swimmer key={d.id} d={d} at={at} /> : null
}

function Swimmer({ d, at }: { d: SwimmerDef; at: MutableRefObject<SwimAt | null> }) {
  const g = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null)
  const rope = useMemo(() => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3))
    const l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#e9dcc0' })); l.frustumCulled = false; l.visible = false; return l
  }, [])
  useEffect(() => () => { rope.geometry.dispose(); (rope.material as THREE.Material).dispose() }, [rope])
  useFrame((_, dtRaw) => {
    const grp = g.current, bg = body.current, k = at.current, pr = probe(); if (!grp || !bg) return
    const sp = k ? Math.hypot(k.vx, k.vz) : 0
    if (!k || !k.held) { grp.visible = false; rope.visible = false; if (pr) { pr.shown = false; pr.rope = false }; return }
    const dt = Math.min(0.05, dtRaw), want = swimmerPose(d, { x: k.x, y: k.y, z: k.z, heading: swimHeading(k.vx, k.vz, k.yaw), top: k.top })
    if (!grp.visible) { grp.position.set(want.x, want.y, want.z); grp.rotation.y = want.yaw }   // it appears in place, never swims in from afar
    else {
      const f = d.how === 'tow' ? Math.min(1, dt * 8) : 1   // the tow trails a little; a ride sits under her exactly
      grp.position.x += (want.x - grp.position.x) * f; grp.position.z += (want.z - grp.position.z) * f; grp.position.y = want.y
      let dy = want.yaw - grp.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); grp.rotation.y += dy * Math.min(1, dt * 6)
    }
    grp.visible = true
    const u = bg.userData; u.clip = 'swim'; u.speed = sp; u.nap = 0; u.still = 0
    if (d.how === 'tow') {   // the rope: from its back to her chest
      const a = rope.geometry.getAttribute('position') as THREE.BufferAttribute
      a.setXYZ(0, grp.position.x, k.top + 0.12, grp.position.z); a.setXYZ(1, k.x, k.y + 1.1, k.z); a.needsUpdate = true
      rope.visible = true
    }
    if (pr) {
      pr.shown = true; pr.frames++; pr.rope = rope.visible
      pr.clip = typeof u.playing === 'string' ? u.playing : null
      pr.dist = Math.hypot(grp.position.x - k.x, grp.position.z - k.z); pr.feetOverTop = k.y - k.top
    }
  })
  return <>
    <group ref={g} visible={false}><group ref={body}>
      {d.id === 'stillwyrm' ? <ManamalOrGlow id={d.id} glow={<CompanionBody id="deepsail" />} /> : <CompanionBody id={d.id} />}
    </group></group>
    <primitive object={rope} />
  </>
}
