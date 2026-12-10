'use client'
// The talkers outside their doors, drawn (BETA M26; placement + why in door-folk.ts, this file draws it). Only the ones near the keeper are
// mounted (a town's worth at most), re-picked as you walk, so a phone draws a handful of rigs, never the continent's.
import { useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { FolkModel, folkLook } from '../shared/folk-model'
import { talkersOf, talkersWith, folkActionOf, HOLLIS_DOOR, type Talker } from './door-folk'
import type { Region } from '../region'
import { IDLE_DOOR } from '../shared/npc-idle'   // M229 s2

/** Mount radius (m): past it a talker is not drawn. */
export const DRAW_R = 80

export function DoorFolk({ R, focus, talking, station = null, hideStation = false, hideHollis = false }: { R: Region | null; focus: React.MutableRefObject<{ x: number; y?: number; z: number }>; talking?: string | null
  /** M535 s2: Hollis's body follows his door: hidden while the door is (the repair chain off) unless act 4 sends the keeper to him */ hideHollis?: boolean
  /** M432: Veyra is out on the course for the game opening (station-open-view.tsx draws her): not at her counter */ hideStation?: boolean
  /** M336: Veyra at the published Travelers Station piece (null = at the Station building's door) */ station?: Talker | null }) {
  const all = useMemo(() => (R ? talkersWith(talkersOf(R), station).filter(t => (!hideStation || t.key !== 'front:station') && (!hideHollis || t.key !== HOLLIS_DOOR)) : []), [R, station, hideStation, hideHollis])
  const gl = useThree(s => s.gl)   // checks' hook: the renderer's per-frame draw calls (m25-folk-perf-check)
  const [near, setNear] = useState<Talker[]>([])
  const acc = useRef(1), sig = useRef('')
  useFrame((_, dt) => {
    if ((acc.current += dt) < 0.75) return
    acc.current = 0
    const f = focus.current, n = all.filter(t => Math.hypot(t.x - f.x, t.z - f.z) < DRAW_R), s = n.map(t => t.key).join('|')
    if (s !== sig.current) { sig.current = s; setNear(n) }
  })
  if (typeof window !== 'undefined') (window as unknown as { __doorFolk?: unknown }).__doorFolk = { all: () => all.map(t => ({ key: t.key, x: t.x, z: t.z })), drawn: () => near.map(t => t.key), calls: () => gl.info.render.calls }
  return (
    <>
      {near.map((t, i) => (
        <group key={t.key} position={[t.x, t.y, t.z]} rotation-y={t.yaw}>
          <FolkModel look={folkLook(t.look)} action={folkActionOf(folkLook(t.look), t.key === talking)} seed={i} idle={IDLE_DOOR} />
        </group>
      ))}
    </>
  )
}
