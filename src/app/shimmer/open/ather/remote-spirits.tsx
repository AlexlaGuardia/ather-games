'use client'
// BETA M259 s1 (play, 2026-11-28): every keeper's following spirits on everyone's screen in the Ather (the Glade / a plot in a
// party, the Wilds). The rules + the pure parts are spirit-share.ts; this file is the socket hook (say what walks with me) and
// the draw (her spirits round her synced figure, look-only: the clash ring's SpiritFigure, playing idle / walk / run on the
// spot while this group moves her). Only the nearest TRIO_PEERS keepers' spirits are drawn, and none for a stale keeper.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useFrame } from '@react-three/fiber'
import type * as THREE from 'three'
import type { RemotePlayer } from '../../play3d/multiplayer'
import { useRoster } from '../../play3d/RemotePlayers'
import { heldDue, newHeldSend } from '../shared/held-gun'
import { bodyRadius, spiritNavSize } from './obstacles'
import { followIds, setFollowing, subscribeFollow } from './spirit-follow'
import { speciesOf } from './spirit-seeds'
import { getBook, setBook, useBook } from './spirit-panels'
import { meetForms } from './grimoire-book'
import { useOwnerFlag } from './use-owner-flag'
import { SpiritFigure, useSpiritRig } from './spirit-model'
import { rigLook } from './spirit-models'
import { publishOwnTrio } from '../shared/own-dress'   // M411 s4: the chord's landing stage draws this trio
import { decodeTrio, newTrail, remoteLook, trailClip, trailSlot, trailStep, trioEntry, trioKey, TRIO_KIND, TRIO_MAX, TRIO_PEERS, type TrioEntry } from './spirit-share'

const STALE_MS = 8_000   // open-mp's: a peer not heard from in this long is hidden
const EMPTY: readonly string[] = []
type Net = { relay: (kind: string, data: unknown, to?: string) => boolean; onRelay: (f: (m: { from: string; kind: string; data: unknown }) => void) => () => void; peers: React.RefObject<Map<string, RemotePlayer>> }

// what each peer said walks with her (module state: the socket hook writes, the draw reads; a change re-renders the draw)
const heard = new Map<string, TrioEntry[]>()
const subs = new Set<() => void>()
let rev = 0
const bump = () => { rev++; for (const f of subs) f() }
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
const sent: { key: string | null; at: number; count: number } = { key: null, at: 0, count: 0 }
const DRAWN = new Map<string, { peer: string; sp: string; look: string; x: number; z: number; clip: string }>()
if (typeof window !== 'undefined') (window as unknown as { __mpSpirits?: unknown }).__mpSpirits = {
  heard: () => Object.fromEntries(heard), sent: () => ({ ...sent }), drawn: () => [...DRAWN.values()],
  /** the check's hand on the grimoire's Follow (what the panel's button does): m259-shared-spirits-check's "she has none" leg */
  follow: (id: string, on: boolean) => setFollowing(id, on),
}

/** Mount once on the page that owns the socket: says what walks with this keeper, hears what walks with the others. */
export function useShareTrio(net: Net, on: boolean) {
  const ids = useSyncExternalStore(subscribeFollow, followIds, () => EMPTY), b = useBook(), owner = useOwnerFlag()
  const mine = useMemo(() => ids.map(id => { const p = b.pots[id]; return p?.bloomed ? trioEntry(speciesOf(p.seed), p, owner) : null })
    .filter((e): e is TrioEntry => !!e).slice(0, TRIO_MAX), [ids, b.pots, owner])
  const mineRef = useRef(mine); mineRef.current = mine
  useEffect(() => { publishOwnTrio(mine) }, [mine])   // M411 s4: OpenSocial sends it to the chord lobby as this keeper's dress
  useEffect(() => {
    if (!on) return
    const off = net.onRelay(m => { if (m.kind !== TRIO_KIND) return; const t = decodeTrio(m.data); if (!t) return
      const was = heard.get(m.from); heard.set(m.from, t); if (!was || trioKey(was) !== trioKey(t)) bump()
      // M203 s3: a form walking with another keeper is a form you have MET: its grimoire page, Seen (same book = no write)
      const bk = getBook(), nb = meetForms(bk, t, Date.now()); if (nb !== bk) setBook(nb) })
    const st = newHeldSend()
    const tick = setInterval(() => {
      const now = performance.now(), live = [...(net.peers.current?.values() ?? [])].filter(p => now - p.lastSeen <= STALE_MS).map(p => p.id)
      const t = mineRef.current, key = trioKey(t)
      if (heldDue(st, key, live, now / 1000)) { net.relay(TRIO_KIND, { t }); sent.key = key; sent.at = Date.now(); sent.count++ }
    }, 500)
    return () => { off(); clearInterval(tick) }
  }, [on, net.onRelay, net.relay, net.peers])   // eslint-disable-line react-hooks/exhaustive-deps
}

/** Mount inside the Canvas beside RemoteKeepers. `me()` = this keeper (who counts as near); `ground` = this page's ground. */
export function RemoteSpirits({ peers, me, ground }: { peers: React.RefObject<Map<string, RemotePlayer>>; me: () => { x: number; z: number } | null; ground?: (x: number, z: number) => number }) {
  const roster = useRoster(peers)
  useSyncExternalStore(subscribe, () => rev, () => 0)
  const [near, setNear] = useState<string[]>([])
  const acc = useRef(1)
  useFrame((_, dt) => {
    if ((acc.current += dt) < 0.5) return
    acc.current = 0
    const m = me(); if (!m) return
    const now = performance.now()
    const ids = roster.filter(p => now - p.lastSeen <= STALE_MS && (heard.get(p.id)?.length ?? 0) > 0)
      .sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z)).slice(0, TRIO_PEERS).map(p => p.id)
    if (ids.join() !== near.join()) setNear(ids)
  })
  return <>{roster.filter(p => near.includes(p.id)).map(p => (heard.get(p.id) ?? []).map((e, i) =>
    <RemoteSpirit key={`${p.id}:${i}:${trioKey([e])}`} peer={p} e={e} i={i} ground={ground} />))}</>
}

function RemoteSpirit({ peer, e, i, ground }: { peer: RemotePlayer; e: TrioEntry; i: number; ground?: (x: number, z: number) => number }) {
  const look = useMemo(() => remoteLook(e), [e]), rigOn = useSpiritRig(), L = look ? rigLook(e.sp, look, rigOn) : null
  const g = useRef<THREE.Group>(null), st = useRef(newTrail()), r = bodyRadius(spiritNavSize(e.sp))
  const [clip, setClip] = useState<'idle' | 'walk' | 'run'>('idle'), clipNow = useRef(clip)
  const tag = `${peer.id}:${i}`
  useEffect(() => () => { DRAWN.delete(tag) }, [tag])
  useFrame((_, dt) => {
    const o = g.current; if (!o || !L) return
    const stale = performance.now() - peer.lastSeen > STALE_MS
    o.visible = !stale; if (stale) return
    // her keeper's DRAWN pose (open-mp's Peer eases peer.x / z / yaw every frame)
    const k = { x: peer.x, z: peer.z, yaw: peer.yaw }, s = trailStep(st.current, trailSlot(k, i, Math.max(r, L.h * 0.35)), k, Math.min(dt, 0.5))   // not 0.1: at a phone's worst frame rate a tighter cap left her metres behind (m259 check, the Wilds)
    st.current = s
    const gy = ground ? ground(s.x, s.z) : peer.y
    // the clip plays centred on her (SpiritFigure = the gallery's copy, a hoverer's low point on the floor): lift a hoverer to her hang
    o.position.set(s.x, (Number.isFinite(gy) ? gy : peer.y) + (L.rig?.hover?.low ?? 0) * L.h, s.z)
    o.rotation.y = s.yaw
    const c = trailClip(s.v, L.h); if (c !== clipNow.current) { clipNow.current = c; setClip(c) }
    DRAWN.set(tag, { peer: peer.id, sp: e.sp, look: L.name, x: s.x, z: s.z, clip: c })
  })
  if (!look) return null
  return <group ref={g} name="remote-spirit"><SpiritFigure sp={e.sp} look={look} clip={clip} /></group>
}
