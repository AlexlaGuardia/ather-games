'use client'
// ── NYX CONCERTS, DRAWN (BETA M317 s1; the venue, schedule and audio hook are concerts.ts, pure) ─────────────────────────────────────
// The venue's parts come through the page's zone pipeline (concerts.ts withVenue: drawn by NyxZones, walked into, no trees). This draws
// what moves with the clock: the three performers (shared/folk-model.tsx, each with a nameplate), the live one on stage in its
// 'perform' idle, the stage lights (four lamp heads + two warm lights, on only during a set), the '(tuning up)' caption over a silent
// set, and the E to talk (the page's talk system: onTalk). It also tells the music bus where the keeper is (concerts.ts musicPlaceAt).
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
import { ARTISTS, artistById, setAt, standings, musicPlaceAt, concertPlace, STAGE, STAGE_SPOT, LAMPS, VENUE_ZONE, TUNING_UP } from './concerts'

/** past this (m) from the stage nothing here is mounted */
export const DRAW_R = 140
const dirV = new THREE.Vector3()
const LAMP_Y = 4.88   // a column's height (furniture.ts column.h)
for (const a of ARTISTS) { registerPlaylist(`music-${concertPlace(a.id)}-day`, a.tracks); registerPlaylist(`music-${concertPlace(a.id)}-night`, a.tracks) }

export interface ConcertTalkAt { id: string; name: string; at: { x: number; y: number; z: number }; face: { x: number; y: number; z: number } }

export function ConcertVenue({ ground, focus, enabled, talking, onTalk }: {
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
    for (const p of VENUE_ZONE.build ?? []) if (p.item === 'foundation_low') g = Math.max(g, ground(VENUE_ZONE.x0 + p.x, VENUE_ZONE.z0 + p.z))
    return (Number.isFinite(g) ? g : ground(STAGE_SPOT.x, STAGE_SPOT.z)) + STAGE.h
  }, [ground])
  const set = setAt(hour)
  const stand = useMemo(() => standings(hour).map(s => ({ ...s, y: s.onStage ? stageY : ground(s.x, s.z) })), [hour, stageY, ground])
  const silent = set.live && set.artist.tracks.length === 0
  useFrame((_, dt) => {
    if ((acc.current += dt) < 0.5) return
    acc.current = 0
    const f = focus.current, d = Math.hypot(f.x - STAGE_SPOT.x, f.z - STAGE_SPOT.z), h = dayProgress() * 24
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
      const cands = standRef.current.filter(s => Math.abs(p.y - 1.6 - s.y) < 2.5).map(s => ({ x: s.x, z: s.z, y0: s.y, y1: s.y + FOLK_HEIGHT, r: 0.45, item: s.id }))
      hit = aimPick(cands, p, { x: v.x, y: v.y, z: v.z })
    }
    if (hit !== reach.current) { reach.current = hit; if (hit) hudSay(`E · Talk to ${artistById(hit)!.name}`, 'item') }
  })
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const id = reach.current
      if (e.code !== 'KeyE' || e.repeat || !enabledRef.current || !id) return
      const s = standRef.current.find(q => q.id === id); if (!s) return
      onTalkRef.current({ id, name: artistById(id)!.name, at: { x: s.x, y: s.y + FOLK_HEIGHT + 0.45, z: s.z }, face: { x: s.x, y: s.y + FOLK_EYE_Y, z: s.z } })
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [])
  // checks' probe (scripts/m317-venue-check.mts)
  useEffect(() => {
    const w = window as unknown as { __concert?: unknown }
    w.__concert = { set: () => ({ artist: set.artist.id, live: set.live, slot: set.slot, hour }), near: () => near, stage: () => ({ ...STAGE_SPOT, y: stageY }), lights: () => set.live && near,
      standings: () => stand.map(s => ({ id: s.id, x: s.x, y: s.y, z: s.z, onStage: s.onStage })), silent: () => silent, reach: () => reach.current }
    return () => { delete w.__concert }
  }, [set.artist.id, set.live, set.slot, hour, near, stageY, stand, silent])
  if (!near) return null
  return (
    <group>
      {stand.map((s, i) => {
        const a = artistById(s.id)!
        return (
          <group key={s.id} position={[s.x, s.y, s.z]} rotation-y={s.yaw}>
            <FolkModel look={a.look} action={talking === `concert:${s.id}` ? 'talk' : s.onStage ? 'perform' : 'idle'} seed={i + 3} />
            <Html position={[0, FOLK_HEIGHT + 0.3, 0]} center distanceFactor={12} zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
              <div data-concert-plate={s.id} style={{ font: '700 12px ui-sans-serif, system-ui, sans-serif', letterSpacing: '0.04em', color: '#3a2716', background: 'linear-gradient(#f3e6c8, #e6d3ab)', border: '2px solid #6b4a2e', boxShadow: '0 1px 4px rgba(0,0,0,.45)', padding: '1px 8px', borderRadius: 8, whiteSpace: 'nowrap' }}>{a.name}</div>
            </Html>
          </group>
        )
      })}
      {LAMPS.map((l, i) => (
        <mesh key={i} position={[l.x, ground(l.x, l.z) + STAGE.h + LAMP_Y + 0.15, l.z]}>
          <sphereGeometry args={[0.28, 10, 8]} />
          <meshBasicMaterial color={set.live ? '#ffd58a' : '#5a4a3a'} toneMapped={false} />
        </mesh>
      ))}
      {set.live && <>
        <pointLight position={[STAGE_SPOT.x - 2.5, stageY + 4, STAGE_SPOT.z + 1.5]} color="#ffcf8a" intensity={18} distance={14} decay={1.6} />
        <pointLight position={[STAGE_SPOT.x + 2.5, stageY + 4, STAGE_SPOT.z + 1.5]} color="#ffb070" intensity={18} distance={14} decay={1.6} />
      </>}
      {silent && (
        <Html position={[STAGE_SPOT.x, stageY + FOLK_HEIGHT + 1.1, STAGE_SPOT.z]} center distanceFactor={14} zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
          <div data-concert-tuning style={{ font: 'italic 600 12px ui-sans-serif, system-ui, sans-serif', color: '#f3e3c3', background: 'rgba(20,22,26,.6)', padding: '1px 8px', borderRadius: 8, whiteSpace: 'nowrap' }}>{TUNING_UP}</div>
        </Html>
      )}
    </group>
  )
}
