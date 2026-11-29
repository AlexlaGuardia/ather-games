'use client'
// BETA M273 s2: THE FAV ON THE GREEN, DRAWN. Rules: manamal-fav.ts (pure). The keeper's fav (shared/companion.ts › favCompanion,
// picked on the Character tab) strolls the centre Green while the keeper is home: its model where one is built (CompanionBody ›
// ManamalOrGlow, owner preview unchanged), else its glow. Mount in the Canvas at the keeper's own plot. `props` = the Green's
// published scenery (green-layer-view.ts): it keeps out of their footprints too.
// Probe (checks): window.__manamalFav = { id, x, z, frames, bad, clear }.
import { useMemo, useRef, useSyncExternalStore } from 'react'
import { useFrame } from '@react-three/fiber'
import type * as THREE from 'three'
import { CompanionBody } from '../shared/companion-follower'
import { favCompanion, subscribeCompanion, companionRev, type CompanionId } from '../shared/companion'
import { footprintR } from '../../world/green-builder'
import type { Prop } from '../../world/builder-props'
import { favClear, startFav, stepFav, type Disc, type Fav } from './manamal-fav'

type Probe = { id: CompanionId | null; x: number; z: number; frames: number; bad: number; minR?: number; clear: (x: number, z: number) => boolean }
const probe = (): Probe | null => (typeof window === 'undefined' ? null : ((window as unknown as { __manamalFav?: Probe }).__manamalFav ??= { id: null, x: NaN, z: NaN, frames: 0, bad: 0, clear: () => false }))

export function FavOnGreen({ ground, props }: { ground: (x: number, z: number) => number; props: readonly Prop[] }) {
  useSyncExternalStore(subscribeCompanion, companionRev, () => 0)
  const fav = favCompanion()
  const discs = useMemo<Disc[]>(() => props.map(p => ({ x: p.x, z: p.z, r: footprintR(p) })), [props])
  const pr = probe()
  if (pr) { pr.id = fav?.id ?? null; pr.clear = (x, z) => favClear(x, z, discs) }
  if (!fav) return null
  return <Stroller key={fav.id} id={fav.id} ground={ground} discs={discs} />
}

function Stroller({ id, ground, discs }: { id: CompanionId; ground: (x: number, z: number) => number; discs: readonly Disc[] }) {
  const g = useRef<THREE.Group>(null), m = useRef<Fav | null>(null), t = useRef(0)
  const discsRef = useRef(discs); discsRef.current = discs
  useFrame((_, dtRaw) => {
    const grp = g.current; if (!grp) return
    const dt = Math.min(0.05, dtRaw)
    t.current += dt
    if (!m.current) { m.current = startFav(Math.random, discsRef.current); if (!m.current) { grp.visible = false; return } }
    const n = stepFav(m.current, dt, Math.random, discsRef.current); m.current = n
    const y = ground(n.x, n.z)
    grp.visible = true
    grp.position.set(n.x, Number.isFinite(y) ? y : 0, n.z)
    let dy = n.yaw - grp.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); grp.rotation.y += dy * Math.min(1, dt * 5)
    const u = grp.userData; u.speed = n.speed; u.still = n.speed < 0.15 ? (Number(u.still) || 0) + dt : 0; u.nap = 0; u.t = t.current
    const pr = probe(); if (pr) { pr.x = n.x; pr.z = n.z; pr.frames++; if (!favClear(n.x, n.z, discsRef.current)) pr.bad++ }
  })
  return <group ref={g} visible={false}><CompanionBody id={id} /></group>
}
