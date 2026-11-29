'use client'
// BETA M273 s1: THE MANA'MAL WHO COMES ON CUE, IN THE WORLD. Rules: manamal-helper.ts (pure). This file ticks her against the
// ground loot (ground-loot.ts: she holds a drop with a claim as 'manamal', pays it into the bag at the keeper's feet), draws her
// with her current look (shared/companion-follower.tsx CompanionBody: the glow; real models = M274), and shares her in the
// Wilds over the zone socket's relay ('manamal.helper', only while she is out: where she stands, ~3 a second). The others draw
// her look-only, eased to what she said. The Glade is not networked, so there she is the keeper's own.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useFrame } from '@react-three/fiber'
import type * as THREE from 'three'
import type { RemotePlayer } from '../../play3d/multiplayer'
import { getInv, setInv } from '../shared/bag'
import { give, itemDef } from '../shared/inventory'
import { hudSay } from '../shared/hud-say'
import { play as sfx } from '../shared/sfx'
import { CompanionBody } from '../shared/companion-follower'
import { COMPANIONS, metCompanions, subscribeCompanion, companionRev, type CompanionId } from '../shared/companion'
import { claimLoot, holderOf, lootNow, moveLoot, payLoot, releaseLoot, type LootPlace, type Spot3 } from './ground-loot'
import { HELPER, advanceHelperClock, bonusOn, bonusRollCount, forestryHelperOf, helperClock, helperNow, setHelperNow, newHelper, tickHelper, notePrune, setHelperBlocked, type Helper, type HelperNav, type XZ } from './manamal-helper'
import { keeperTrail, makeGuide } from '../shared/keeper-trail'

export const HELPER_KIND = 'manamal.helper'
const WHO = 'manamal', SEND_MS = 300, STALE_MS = 3000
type Net = { relay: (kind: string, data: unknown, to?: string) => boolean; onRelay: (f: (m: { from: string; kind: string; data: unknown }) => void) => () => void; peers: React.RefObject<Map<string, RemotePlayer>> }
type Heard = { w: CompanionId; x: number; z: number; y: number; at: number }
const heard = new Map<string, Heard>()
const IDS = new Set<string>(COMPANIONS.map(c => c.id))
const sent = { count: 0, gone: 0 }
const trace: { at: number; phase: string; d: number; held: number; x: number; z: number; wall: boolean }[] = []
let drawnNow = false
// s1b: the mounted place's own questions, for the checks (null = nothing mounted)
let wallNow: ((x: number, z: number) => boolean) | null = null, callNow: (() => void) | null = null
const frames = { out: 0, walled: 0 }   // every frame she is out, and those with her centre inside a wall box

/** the Forestry Mana'mal this keeper has earned (null = none: nobody comes) */
export const forestryHelper = () => forestryHelperOf(metCompanions().map(c => c.id))

if (typeof window !== 'undefined') (window as unknown as { __manamalHelper?: unknown }).__manamalHelper = {
  state: () => ({ ...helperNow(), held: [...helperNow().held] }), bonusRolls: bonusRollCount, who: forestryHelper,
  heard: () => Object.fromEntries(heard), sent: () => ({ ...sent }), trace: () => trace.slice(), drawn: () => drawnNow, clock: helperClock,
  /** s1b: frames out / frames in a wall box (every frame, not the half-second trace) */ frames: () => ({ ...frames }),
  /** s1b: does a wall box stand at (x, z) here (her centre inside it) */ wallAt: (x: number, z: number) => wallNow?.(x, z) ?? null,
  /** s1b: a streak's worth of actions at the keeper's feet (what 5 prunes do; nobody comes without an earned Mana'mal) */ call: () => { callNow?.(); return helperNow().phase },
}

/** Mount in the Canvas where pruning drops lie (the Glade, the Wilds). `keeper` = the keeper's feet. s1b: `blocked` = what her
 *  body may not stand in here (walls, off the walkable ground): she comes in from an open side and walks round, never through;
 *  `wall` = a wall box at a point (her centre), for the checks. */
export function ManamalHelper({ keeper, ground, place, net, blocked, wall: wallFn }: { keeper: () => Spot3; ground: (x: number, z: number) => number; place: LootPlace; net?: Net | null
  blocked?: (x: number, z: number) => boolean; wall?: (x: number, z: number) => boolean }) {
  useSyncExternalStore(subscribeCompanion, companionRev, () => 0)
  const g = useRef<THREE.Group>(null), prev = useRef<Spot3 | null>(null), lastSend = useRef(0), wasOut = useRef(false), traceAt = useRef(0)
  const [who, setWho] = useState<CompanionId | null>(null)
  const netRef = useRef(net); netRef.current = net   // the socket object may be new each render: never a reason to send her off
  const blockedRef = useRef(blocked); blockedRef.current = blocked
  // s1b: her way round walls = the follower's way-finder (keeper-trail.ts makeGuide: the keeper's trail, else the A*); near her
  // goal the line is open (the keeper may stand against a wall: she stops short of them anyway)
  const nav = useRef<HelperNav | null>(null)
  if (!nav.current) {
    let goal: XZ | null = null
    const b = (x: number, z: number) => !!blockedRef.current?.(x, z)
    const guide = makeGuide(keeperTrail, (x, z) => (goal && Math.hypot(x - goal.x, z - goal.z) < 1.2 ? false : b(x, z)))
    nav.current = { blocked: b, toward: (pos, g, dt) => { goal = g; return guide.toward(pos, g, dt) } }
  }
  useEffect(() => {
    setHelperBlocked(blocked ? (x, z) => !!blockedRef.current?.(x, z) : undefined); wallNow = wallFn ?? null
    callNow = () => { const f = keeper(), who = forestryHelper(); for (let i = 0; i < HELPER.STREAK_N; i++) notePrune(f, who) }
    return () => { setHelperBlocked(undefined); wallNow = null; callNow = null }
  }, [!!blocked, wallFn, keeper])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => {   // left the place: her drops lie where they lay, and she is gone
    const h = helperNow(); for (const id of h.held) releaseLoot(id, WHO); drawnNow = false
    setHelperNow({ ...newHelper(), trips: h.trips, carried: h.carried })
    if (wasOut.current && netRef.current) { netRef.current.relay(HELPER_KIND, { w: null }); sent.gone++ }
  }, [place])
  useFrame((_, dtRaw) => {
    const dt = Math.min(0.25, dtRaw), wall = Date.now(), f = keeper(), grp = g.current
    advanceHelperClock(dtRaw); const now = helperClock()   // her clock (manamal-helper.ts): the frame clock
    const drops = lootNow(wall, place).filter(d => d.id.startsWith('tree:') && (holderOf(d.id) ?? WHO) === WHO).map(d => ({ id: d.id, x: d.x, z: d.z, at: now - (wall - d.at) }))   // how long it has lain, on her clock
    const h0 = helperNow()
    const h = tickHelper(h0, now, dt, f, drops, {
      claim: id => claimLoot(id, WHO),
      pay: ids => {
        const got = new Map<string, number>()
        for (const id of ids) {
          moveLoot(id, WHO, { x: f.x, y: f.y, z: f.z })   // at the keeper's feet: what does not fit stays there
          const r = payLoot(id, WHO, (item, n) => { const gv = give(getInv(), item, n); if (gv.left < n) setInv(gv.inv); return gv.left }, wall)
          if (r && r.got > 0) got.set(r.item, (got.get(r.item) ?? 0) + r.got)
        }
        if (got.size) { sfx('pickup-item'); hudSay([...got].map(([id, n]) => `${n > 1 ? n + ' × ' : ''}${itemDef(id).name}`).join(' · '), 'info') }   // the pick-up line's own form
      },
      release: ids => { for (const id of ids) releaseLoot(id, WHO) },
    }, prev.current ?? undefined, blockedRef.current ? nav.current! : undefined)
    prev.current = { ...f }
    setHelperNow(h)
    const out = h.phase !== 'away'
    if (out) { frames.out++; if (wallFn?.(h.x, h.z)) frames.walled++ }
    if ((h.who ?? null) !== who && h.who) setWho(h.who)
    if (now - traceAt.current > 500 && (out || wasOut.current)) { traceAt.current = now; trace.push({ at: now, phase: h.phase, d: Math.hypot(h.x - f.x, h.z - f.z), held: h.held.length, x: h.x, z: h.z, wall: out && !!wallFn?.(h.x, h.z) }); if (trace.length > 400) trace.shift() }
    const net = netRef.current
    if (net) {
      if (out && h.who && now - lastSend.current > SEND_MS) { lastSend.current = now; net.relay(HELPER_KIND, { w: h.who, x: h.x, z: h.z, y: h.yaw }); sent.count++ }
      else if (!out && wasOut.current) { net.relay(HELPER_KIND, { w: null }); sent.gone++ }
    }
    wasOut.current = out
    if (!grp) { drawnNow = false; return }
    grp.visible = out; drawnNow = out && !!who
    if (!out) return
    const gy = ground(h.x, h.z)
    grp.position.set(h.x, Number.isFinite(gy) ? gy : f.y, h.z)
    grp.rotation.y = h.yaw + Math.PI   // the bodies' nose is -z
    const ud = grp.userData; ud.t = (ud.t ?? 0) + dt; ud.speed = h.v; ud.still = h.v < 0.15 ? (ud.still ?? 0) + dt : 0; ud.nap = 0
    ud.bonus = bonusOn(h, f)
  })
  return <group ref={g} name="manamal-helper" visible={false}>{who && <CompanionBody key={who} id={who} />}</group>
}

/** Mount once on the page with the Wilds socket: hears the other keepers' Mana'mals. */
export function useHearHelpers(net: Net, on: boolean) {
  useEffect(() => {
    if (!on) return
    return net.onRelay(m => {
      if (m.kind !== HELPER_KIND) return
      const d = m.data as { w?: unknown; x?: unknown; z?: unknown; y?: unknown } | null
      if (!d || d.w === null) { heard.delete(m.from); return }
      if (typeof d.w !== 'string' || !IDS.has(d.w) || ![d.x, d.z, d.y].every(v => typeof v === 'number' && Number.isFinite(v))) return
      heard.set(m.from, { w: d.w as CompanionId, x: d.x as number, z: d.z as number, y: d.y as number, at: performance.now() })
    })
  }, [on, net.onRelay])   // eslint-disable-line react-hooks/exhaustive-deps
}

/** the other keepers' Mana'mals, look-only, eased to where they said she stands */
export function RemoteHelpers({ ground }: { ground: (x: number, z: number) => number }) {
  const [ids, setIds] = useState<string[]>([])
  const acc = useRef(1)
  useFrame((_, dt) => {
    if ((acc.current += dt) < 0.4) return
    acc.current = 0
    const now = performance.now(), live = [...heard].filter(([, h]) => now - h.at < STALE_MS).map(([k, h]) => `${k}|${h.w}`).sort()
    if (live.join() !== ids.join()) setIds(live)
  })
  return <>{ids.map(k => { const [peer, w] = k.split('|'); return <RemoteHelper key={k} peer={peer} who={w as CompanionId} ground={ground} /> })}</>
}

function RemoteHelper({ peer, who, ground }: { peer: string; who: CompanionId; ground: (x: number, z: number) => number }) {
  const g = useRef<THREE.Group>(null), s = useRef<{ x: number; z: number; y: number } | null>(null)
  useFrame((_, dtRaw) => {
    const grp = g.current, h = heard.get(peer), dt = Math.min(0.25, dtRaw); if (!grp || !h) return
    const c = s.current ?? (s.current = { x: h.x, z: h.z, y: h.y }), k = 1 - Math.exp(-dt * 8)
    const px = c.x, pz = c.z
    c.x += (h.x - c.x) * k; c.z += (h.z - c.z) * k
    let dy = h.y - c.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.y += dy * k
    const gy = ground(c.x, c.z)
    grp.position.set(c.x, Number.isFinite(gy) ? gy : 0, c.z); grp.rotation.y = c.y + Math.PI
    const ud = grp.userData, v = Math.hypot(c.x - px, c.z - pz) / Math.max(dt, 1e-3)
    ud.t = (ud.t ?? 0) + dt; ud.speed = v; ud.still = v < 0.15 ? (ud.still ?? 0) + dt : 0; ud.nap = 0
  })
  return <group ref={g} name="remote-manamal-helper"><CompanionBody id={who} /></group>
}

export { HELPER }
export type { Helper }
