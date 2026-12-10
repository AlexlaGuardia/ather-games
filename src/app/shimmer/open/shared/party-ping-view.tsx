'use client'
// ── BETA M347 s1: PARTY PINGS, the live half (party-ping.ts holds the rules + the store). Mount inside the Canvas while the
// page stands in a party's socket. It: hears the party's pings off the relay, sends yours (the ping key = 'KeyZ' through the
// keymap layer: the crosshair, i.e. the camera's centre ray, meets the ground; the fold map sends through pingAt), and draws
// each standing ping as a tall beam + a ground ring in the pinger's chord colour, with a plate (name · distance) that keeps
// its size at any range. Sound: 'mp-ping' (a yay'd row, "Ping or call out to a friend").
// BETA M364 s1: a TAP of the mana-skin key (use-skin-charge.ts) pings what the crosshair is on (party-ping.ts › aimPick over
// every aim source + the ground): a gather node, a Hollow, a spirit or the ground. It rides the same chord.ping (+ its kind)
// and draws as a translucent icon by kind over a faint ring, seen only by keepers within AIM_PING_RANGE_M (90 m) of it.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { openNet, openPeers } from './open-mp'
import { chordColour } from './chord'
import { play } from './sfx'
import { PING_KIND, encodePing, decodePing, canPing, pingAlpha, livePings, pingLabel, groundHit, putPing, allPings, onCompass,
  clearPings, subscribePings, pingRev, setPingSender, pingAt, chordMates, matesOnCompass, type Ping, type ChordMate,
  seenPings, setPingViewer, setAimPinger, aimPick, aimBallsNear, type AimKind, type AimHit } from './party-ping'

export const PING_KEY = 'KeyZ'
const BEAM_H = 48
const now = () => performance.now() / 1000
/** M364: how far the aim ray looks for a target (m) */
export const AIM_REACH = 160
let aimProbe: (() => AimHit | null) | null = null
/** M347 s3: the chord mates standing in your party's instance right now (none out of a chord); the compass, the fold map
 *  and the minimap all read this */
export function liveMates(): ChordMate[] {
  const net = openNet(), peers = openPeers().current
  return net && peers ? chordMates(peers.values(), net.live(), net.self, !!net.party) : []
}
/** the compass's chord marks near `me` (ather/page.tsx adds them to its own): the standing pings (M347 s2: only within
 *  CHORD_COMPASS_RANGE_M, the fold map + minimap show all) and, since s3, each chord mate in the same range, as a pip in
 *  their chord colour (title = their name; a ping's title ends 'ping') */
export const pingMarks = (me: { x: number; z: number } | null) => {
  const pm = seenPings(now()).filter(p => onCompass(p.x, p.z, me)).map(p => ({ x: p.x, z: p.z, color: chordColour(p.from), title: p.mine ? 'your ping' : `${p.name || 'a keeper'}'s ping` }))
  const mm = matesOnCompass(liveMates(), me)
  return mm.length ? [...pm, ...mm.map(m => ({ x: m.x, z: m.z, color: chordColour(m.id), title: m.name || 'a keeper' }))] : pm
}

const SHOWN = new Set<string>()
if (typeof window !== 'undefined') (window as unknown as { __pings?: object }).__pings = {
  /** M347 probe (m347-ping-check): the store's standing pings + which ones the world draws right now */
  live: () => livePings(allPings(), now()).map(p => ({ from: p.from, name: p.name, x: p.x, z: p.z, age: now() - p.at, mine: p.mine, kind: p.kind ?? null })),
  /** M364: the pings this keeper may see (the 90 m rule on aim pings), and what a tap would ping right now */
  seen: () => seenPings(now()).map(p => ({ from: p.from, x: p.x, z: p.z, age: now() - p.at, mine: p.mine, kind: p.kind ?? null })),
  aim: () => (aimProbe ? aimProbe() : null),
  shown: () => [...SHOWN],
  /** M347 s3: the chord mates this page sees (m347-ping-check's mate leg) */
  mates: () => liveMates(),
  /** the store's rev: every put / clear bumps it, a natural fade does not (m347-ping-check leg 5 tells a clear from a stall) */
  rev: () => pingRev(),
}

export function PartyPings({ ground, me, blocked }: { ground: (x: number, z: number) => number; me: () => { x: number; z: number } | null; blocked: () => boolean }) {
  const { camera } = useThree()
  const last = useRef(-Infinity)
  const groundRef = useRef(ground); groundRef.current = ground
  const blockedRef = useRef(blocked); blockedRef.current = blocked
  // sending: the key and the fold map both go through the registered sender
  useEffect(() => {
    setPingSender((x, z, kind) => {
      const net = openNet(), t = now()
      if (!net || !net.party || !canPing(last.current, t)) return false
      last.current = t
      const at = encodePing(x, z, kind)
      putPing({ from: net.self || 'me', name: '', x: at.x, z: at.z, at: t, mine: true, ...(kind ? { kind } : {}) })
      net.relay(PING_KIND, at)
      play('mp-ping')
      return true
    })
    return () => { setPingSender(null); clearPings() }
  }, [])
  // hearing: (re)subscribe whenever the page's socket hands a new relay
  const heard = useRef<{ on: unknown; off: () => void } | null>(null)
  useEffect(() => () => { heard.current?.off(); heard.current = null }, [])
  const acc = useRef(1)
  useFrame((_, dt) => {
    if ((acc.current += dt) < 0.5) return
    acc.current = 0
    const net = openNet(), on = net?.onRelay ?? null
    if (heard.current?.on === on) return
    heard.current?.off(); heard.current = null
    if (!net || !on) return
    heard.current = { on, off: on(m => {
      if (m.kind !== PING_KIND) return
      const p = decodePing(m.data); if (!p) return
      putPing({ from: m.from, name: openPeers().current?.get(m.from)?.name ?? '', x: p.x, z: p.z, at: now(), mine: false, ...(p.kind ? { kind: p.kind } : {}) })
      play('mp-ping')
    }) }
  })
  // the key: where the crosshair (the camera's centre ray) meets the ground; past reach, 60 m ahead on the ground
  useEffect(() => {
    const dir = new THREE.Vector3()
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== PING_KEY || e.repeat || blockedRef.current()) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      camera.getWorldDirection(dir)
      const o = camera.position
      const hit = groundHit(o, dir, groundRef.current) ?? (() => { const h = Math.hypot(dir.x, dir.z) || 1; return { x: o.x + (dir.x / h) * 60, z: o.z + (dir.z / h) * 60 } })()
      pingAt(hit.x, hit.z)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [camera])
  // M364: the aim tap (use-skin-charge.ts calls aimPing) + whose eyes judge the 90 m rule
  const meRef = useRef(me); meRef.current = me
  useEffect(() => {
    const o = new THREE.Vector3(), d = new THREE.Vector3()
    const pick = () => {
      camera.getWorldPosition(o); camera.getWorldDirection(d)
      return aimPick(o, d, aimBallsNear(o.x, o.z, AIM_REACH), groundRef.current, AIM_REACH)
    }
    aimProbe = pick
    setPingViewer(() => meRef.current())
    setAimPinger(() => {
      if (blockedRef.current()) return false
      const hit = pick()
      return hit ? pingAt(hit.x, hit.z, hit.kind) : false
    })
    return () => { setAimPinger(null); setPingViewer(null); aimProbe = null }
  }, [camera])
  // a re-render while any ping stands, so an expired one leaves the scene
  const rev = useSyncExternalStore(subscribePings, pingRev, pingRev)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!livePings(allPings(), now()).length) return
    const id = setInterval(() => setTick(k => k + 1), 500)
    return () => clearInterval(id)
  }, [rev, tick])
  const live = seenPings(now())
  return <>{live.map(p => p.kind ? <AimMark key={`${p.from}:${p.at}`} p={p} kind={p.kind} ground={groundRef.current} me={me} /> : <PingMark key={`${p.from}:${p.at}`} p={p} ground={groundRef.current} me={me} />)}</>
}

/** M364: one glyph per aim kind (no words): node = a crystal diamond, Hollow = a crossed ring, spirit = a wisp, ground = a pin */
function AimGlyph({ kind, col }: { kind: AimKind; col: string }) {
  const st = { fill: col, stroke: '#fff', strokeWidth: 2.2, strokeLinejoin: 'round' as const }
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" style={{ display: 'block', filter: `drop-shadow(0 0 4px ${col})` }}>
      {kind === 'node' && <path d="M15 2 L25 13 L15 28 L5 13 Z" {...st} />}
      {kind === 'hollow' && <><circle cx="15" cy="15" r="11" {...st} /><path d="M10 10 L20 20 M20 10 L10 20" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" /></>}
      {kind === 'spirit' && <><path d="M15 3 C22 10 24 15 24 18 A9 9 0 0 1 6 18 C6 15 8 10 15 3 Z" {...st} /><circle cx="15" cy="18" r="3.2" fill="#fff" /></>}
      {kind === 'ground' && <path d="M15 28 L6 13 A9.5 9.5 0 1 1 24 13 Z" {...st} />}
    </svg>
  )
}

/** M364: an aim ping: a translucent glyph over the spot (its kind), a faint pulsing ring on the ground, the same plate */
function AimMark({ p, kind, ground, me }: { p: Ping; kind: AimKind; ground: (x: number, z: number) => number; me: () => { x: number; z: number } | null }) {
  const col = chordColour(p.from)
  const y = Number.isFinite(ground(p.x, p.z)) ? ground(p.x, p.z) : 0
  const ring = useRef<THREE.MeshBasicMaterial>(null), ringM = useRef<THREE.Mesh>(null)
  const box = useRef<HTMLDivElement>(null), plate = useRef<HTMLDivElement>(null)
  useEffect(() => { SHOWN.add(p.from); return () => { SHOWN.delete(p.from) } }, [p.from])
  useFrame(() => {
    const t = now(), a = pingAlpha(p.at, t)
    if (ring.current) ring.current.opacity = 0.5 * a
    if (ringM.current) { const s = 1 + 0.3 * Math.sin((t - p.at) * 5); ringM.current.scale.set(s, s, 1) }
    if (box.current) box.current.style.opacity = String(0.78 * a)
    if (plate.current) plate.current.textContent = pingLabel(p, me())
  })
  const lift = kind === 'node' ? 3.4 : kind === 'hollow' ? 3.2 : 2.6
  return (
    <group position={[p.x, y, p.z]}>
      <mesh ref={ringM} rotation-x={-Math.PI / 2} position={[0, 0.12, 0]} renderOrder={5}>
        <ringGeometry args={[0.8, 1.1, 32]} />
        <meshBasicMaterial ref={ring} color={col} transparent opacity={0.5} depthWrite={false} fog={false} side={THREE.DoubleSide} />
      </mesh>
      <Html position={[0, lift, 0]} center zIndexRange={[12, 0]}>
        <div ref={box} data-aim-ping={p.from} data-aim-kind={kind} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, opacity: 0.78, pointerEvents: 'none' }}>
          <AimGlyph kind={kind} col={col} />
          <div ref={plate} style={{
            font: '700 11px ui-sans-serif, system-ui, sans-serif', letterSpacing: '0.04em', color: '#3a2716', whiteSpace: 'nowrap',
            background: 'rgba(243,230,200,0.85)', border: `2px solid ${col}`, padding: '0 6px', borderRadius: 7,
          }}>{pingLabel(p, me())}</div>
        </div>
      </Html>
    </group>
  )
}

function PingMark({ p, ground, me }: { p: Ping; ground: (x: number, z: number) => number; me: () => { x: number; z: number } | null }) {
  const col = chordColour(p.from)
  const y = Number.isFinite(ground(p.x, p.z)) ? ground(p.x, p.z) : 0
  const beam = useRef<THREE.MeshBasicMaterial>(null), ring = useRef<THREE.MeshBasicMaterial>(null), ringM = useRef<THREE.Mesh>(null)
  const plate = useRef<HTMLDivElement>(null)
  useEffect(() => { SHOWN.add(p.from); return () => { SHOWN.delete(p.from) } }, [p.from])
  useFrame(() => {
    const t = now(), a = pingAlpha(p.at, t)
    if (beam.current) beam.current.opacity = 0.45 * a
    if (ring.current) ring.current.opacity = 0.85 * a
    if (ringM.current) { const s = 1 + 0.25 * Math.sin((t - p.at) * 5); ringM.current.scale.set(s, s, 1) }
    if (plate.current) { plate.current.style.opacity = String(a); plate.current.textContent = pingLabel(p, me()) }
  })
  return (
    <group position={[p.x, y, p.z]}>
      <mesh position={[0, BEAM_H / 2, 0]} renderOrder={5}>
        <cylinderGeometry args={[0.18, 0.32, BEAM_H, 10, 1, true]} />
        <meshBasicMaterial ref={beam} color={col} transparent opacity={0.45} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={ringM} rotation-x={-Math.PI / 2} position={[0, 0.12, 0]} renderOrder={5}>
        <ringGeometry args={[1.1, 1.5, 32]} />
        <meshBasicMaterial ref={ring} color={col} transparent opacity={0.85} depthWrite={false} fog={false} side={THREE.DoubleSide} />
      </mesh>
      <Html position={[0, 3.2, 0]} center zIndexRange={[12, 0]}>
        <div ref={plate} data-ping-plate={p.from} style={{
          font: '700 12px ui-sans-serif, system-ui, sans-serif', letterSpacing: '0.04em', color: '#3a2716', whiteSpace: 'nowrap', pointerEvents: 'none',
          background: 'linear-gradient(#f3e6c8, #e6d3ab)', border: `2px solid ${col}`, boxShadow: '0 1px 4px rgba(0,0,0,.45)', padding: '1px 8px', borderRadius: 8,
        }}>{pingLabel(p, me())}</div>
      </Html>
    </group>
  )
}
