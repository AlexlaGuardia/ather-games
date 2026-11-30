'use client'
// ── NYX CONCERTS, DRAWN (BETA M317 s1; the venue, schedule and audio hook are concerts.ts, pure) ─────────────────────────────────────
// The venue's parts are a PUBLISHED World Builder zone (M317 s2; drawn by NyxZones, walked into, no trees); this finds the stage in the
// published zones (concerts.ts venueOf: by zone id, the stage = its foundations) and draws
// what moves with the clock: the three performers (shared/folk-model.tsx, each with a nameplate), the live one on stage in its
// 'perform' idle, the stage lights (four lamp heads + two warm lights, on only during a set), and the E to talk (the act's frontperson; a silent set
// answers with the signed silent-set line) (the page's talk system: onTalk). It also tells the music bus where the keeper is (concerts.ts musicPlaceAt).
// Mounted only within DRAW_R of the stage, so the rest of the continent pays nothing.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { FolkModel, FOLK_HEIGHT, FOLK_EYE_Y } from '../shared/folk-model'
import { dayProgress } from '../../engine/day-cycle'
import { setMusicScene, registerPlaylist } from '../shared/music'
import { aimPick } from '../shared/aim-pick'
import { hudSay } from '../shared/game-hud'
import { ARTISTS, artistById, setAt, standings, musicPlaceAt, concertPlace, STAGE, venueOf, concertLine, type Venue } from './concerts'
import type { Zone } from '../../world/builder-zones'

/** past this (m) from the stage nothing here is mounted */
export const DRAW_R = 140
const dirV = new THREE.Vector3()
const LAMP_Y = 4.88   // a column's height (furniture.ts column.h)
for (const a of ARTISTS) { registerPlaylist(`music-${concertPlace(a.id)}-day`, a.tracks); registerPlaylist(`music-${concertPlace(a.id)}-night`, a.tracks) }

export interface ConcertTalkAt { id: string; name: string; /** the act's line for this E (concerts.ts concertLine) */ line: string; at: { x: number; y: number; z: number }; face: { x: number; y: number; z: number } }

export function ConcertVenue({ zones, ...rest }: Omit<Parameters<typeof Show>[0], 'v'> & { /** the published Nyx zones */ zones: readonly Zone[] }) {
  const v = useMemo(() => venueOf(zones), [zones])
  return v ? <Show v={v} {...rest} /> : null
}

function Show({ v, ground, focus, enabled, talking, onTalk }: {
  v: Venue
  ground: (x: number, z: number) => number
  focus: React.MutableRefObject<{ x: number; y?: number; z: number }>
  /** on foot and nothing open over the world */
  enabled: boolean
  /** the talk key now (`concert:<id>` = that performer turns to talk) */
  talking: string | null
  onTalk: (t: ConcertTalkAt) => void
}) {
  const { camera } = useThree()
  const [hour, setHour] = useState(() => dayProgress() * 24)
  const [near, setNear] = useState(false)
  const acc = useRef(1)
  // the stage top: the highest of its foundations' ground (the parts sit each on its own ground) + their height
  const stageY = useMemo(() => {
    let g = -Infinity
    for (const p of v.foundations) g = Math.max(g, ground(p.x, p.z))
    return (Number.isFinite(g) ? g : ground(v.stage.x, v.stage.z)) + STAGE.h
  }, [ground, v])
  const set = setAt(hour)
  const stand = useMemo(() => standings(hour, v).map(s => ({ ...s, y: s.onStage ? stageY : ground(s.x, s.z) })), [hour, stageY, ground, v])
  const silent = set.live && set.artist.tracks.length === 0
  const greeted = useRef(new Set<string>())   // this visit's acts already greeted (concerts.ts concertLine)
  useFrame((_, dt) => {
    if ((acc.current += dt) < 0.5) return
    acc.current = 0
    const f = focus.current, d = Math.hypot(f.x - v.stage.x, f.z - v.stage.z), h = dayProgress() * 24
    if (Math.abs(h - hour) > 0.02) setHour(h)
    if ((d < DRAW_R) !== near) setNear(d < DRAW_R)
    setMusicScene({ place: musicPlaceAt(h, d) })
  })
  // E to talk: the performer the crosshair is on, within reach
  const reach = useRef<string | null>(null)
  const standRef = useRef(stand); standRef.current = stand
  const enabledRef = useRef(enabled); enabledRef.current = enabled
  const onTalkRef = useRef(onTalk); onTalkRef.current = onTalk
  useFrame(() => {
    if (!near) return
    let hit: string | null = null
    if (enabledRef.current) {
      const p = camera.position, v = camera.getWorldDirection(dirV)
      const cands = standRef.current.filter(s => s.role === 'front' && Math.abs(p.y - 1.6 - s.y) < 2.5).map(s => ({ x: s.x, z: s.z, y0: s.y, y1: s.y + FOLK_HEIGHT, r: 0.45, item: s.act }))
      hit = aimPick(cands, p, { x: v.x, y: v.y, z: v.z })
    }
    if (hit !== reach.current) { reach.current = hit; if (hit) hudSay(`E · Talk to ${artistById(hit)!.name}`, 'item') }
  })
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const id = reach.current
      if (e.code !== 'KeyE' || e.repeat || !enabledRef.current || !id) return
      const s = standRef.current.find(q => q.act === id && q.role === 'front'); if (!s) return
      onTalkRef.current({ id, name: artistById(id)!.name, line: concertLine(id, dayProgress() * 24, greeted.current), at: { x: s.x, y: s.y + FOLK_HEIGHT + 0.45, z: s.z }, face: { x: s.x, y: s.y + FOLK_EYE_Y, z: s.z } })
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [])
  // checks' probe (scripts/m317-venue-check.mts)
  useEffect(() => {
    const w = window as unknown as { __concert?: unknown }
    w.__concert = { set: () => ({ artist: set.artist.id, live: set.live, slot: set.slot, hour }), near: () => near, stage: () => ({ ...v.stage, y: stageY }), zone: () => v.zone, lights: () => set.live && near,
      standings: () => stand.map(s => ({ id: s.id, act: s.act, role: s.role, x: s.x, y: s.y, z: s.z, onStage: s.onStage })), silent: () => silent, reach: () => reach.current }
    return () => { delete w.__concert }
  }, [set.artist.id, set.live, set.slot, hour, near, stageY, stand, silent, v])
  if (!near) return null
  return (
    <group>
      {stand.map((s, i) => {
        const a = artistById(s.act)!, m = a.members.find(q => q.id === s.id)!
        return (
          <group key={s.id} position={[s.x, s.y, s.z]} rotation-y={s.yaw}>
            <FolkModel look={m.look} action={s.role === 'front' && talking === `concert:${s.act}` ? 'talk' : s.onStage ? 'perform' : 'idle'} seed={i + 3} />
            {s.role === 'front' && <Html position={[0, FOLK_HEIGHT + 0.3, 0]} center distanceFactor={12} zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
              <div data-concert-plate={s.act} style={{ font: '700 12px ui-sans-serif, system-ui, sans-serif', letterSpacing: '0.04em', color: '#3a2716', background: 'linear-gradient(#f3e6c8, #e6d3ab)', border: '2px solid #6b4a2e', boxShadow: '0 1px 4px rgba(0,0,0,.45)', padding: '1px 8px', borderRadius: 8, whiteSpace: 'nowrap' }}>{a.name}</div>
            </Html>}
          </group>
        )
      })}
      {v.lamps.map((l, i) => (
        <mesh key={i} position={[l.x, ground(l.x, l.z) + STAGE.h + LAMP_Y + 0.15, l.z]}>
          <sphereGeometry args={[0.28, 10, 8]} />
          <meshBasicMaterial color={set.live ? '#ffd58a' : '#5a4a3a'} toneMapped={false} />
        </mesh>
      ))}
      {set.live && <>
        <pointLight position={[v.stage.x - 2.5 * Math.cos(v.stage.yaw) + 1.5 * Math.sin(v.stage.yaw), stageY + 4, v.stage.z + 2.5 * Math.sin(v.stage.yaw) + 1.5 * Math.cos(v.stage.yaw)]} color="#ffcf8a" intensity={18} distance={14} decay={1.6} />
        <pointLight position={[v.stage.x + 2.5 * Math.cos(v.stage.yaw) + 1.5 * Math.sin(v.stage.yaw), stageY + 4, v.stage.z - 2.5 * Math.sin(v.stage.yaw) + 1.5 * Math.cos(v.stage.yaw)]} color="#ffb070" intensity={18} distance={14} decay={1.6} />
      </>}
    </group>
  )
}
