// ── BETA M347 s1: PARTY PINGS (Alex 12-01: "multiplayer needs pings"). The pure half + the page-wide store. ─────────────────
// A keeper in a party marks a spot: the ping key (keymap 'KeyZ') marks where the crosshair meets the ground, a click on the
// fold map marks that map point. It rides the party socket's relay (open-mp.tsx › openNet().relay, the same channel the
// chord's health bars and held guns ride), so only the party's own instance hears it: no new server system.
// One ping per keeper (a new one replaces your old one), alive PING_TTL_S, at most one per PING_GAP_S from you.
// Readers: party-ping-view.tsx (the world beam + ring + plate), the fold map, the minimap and the compass (ather/page.tsx).
// Coordinates = WORLD metres (the Wilds frame every peer pose rides in).

export const PING_KIND = 'chord.ping'
/** how long a ping stands (s); it fades over the last PING_FADE_S */
export const PING_TTL_S = 8
export const PING_FADE_S = 2
/** at most one ping from you per this many seconds */
export const PING_GAP_S = 2
/** a ping further than this from the sender is refused (a garbled or hostile relay); the streamed Wilds span ~ a few km */
export const PING_REACH = 20_000

export interface Ping { from: string; name: string; x: number; z: number; at: number; mine: boolean }

/** the relay body: x / z rounded to a decimetre */
export function encodePing(x: number, z: number): { x: number; z: number } {
  return { x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 }
}
/** a relayed body back to a point, or undefined (not finite, or out of reach) */
export function decodePing(d: unknown): { x: number; z: number } | undefined {
  if (!d || typeof d !== 'object') return undefined
  const { x, z } = d as { x?: unknown; z?: unknown }
  if (typeof x !== 'number' || typeof z !== 'number' || !Number.isFinite(x) || !Number.isFinite(z)) return undefined
  if (Math.abs(x) > PING_REACH || Math.abs(z) > PING_REACH) return undefined
  return { x, z }
}
/** may I ping now? (`last` = my last ping's time, s; -Infinity = never) */
export const canPing = (last: number, now: number) => now - last >= PING_GAP_S
/** 1 while fresh, easing to 0 over the last PING_FADE_S; 0 once gone */
export function pingAlpha(at: number, now: number): number {
  const age = now - at
  if (age < 0) return 1
  if (age >= PING_TTL_S) return 0
  return Math.min(1, (PING_TTL_S - age) / PING_FADE_S)
}
/** the pings still standing at `now`, newest first */
export function livePings(all: Iterable<Ping>, now: number): Ping[] {
  return [...all].filter(p => pingAlpha(p.at, now) > 0).sort((a, b) => b.at - a.at)
}
/** M347 s2 (Alex 12-01: "~70-80 m"): the COMPASS points only at chord points (pings and, since s3, mates) within this
 *  many metres of you. The fold map and the minimap show every one; the compass is for what is near. */
export const CHORD_COMPASS_RANGE_M = 75
/** does a chord point at (x, z) earn a compass pip for a keeper at `me`? (no pose = no pip) */
export const onCompass = (x: number, z: number, me: { x: number; z: number } | null | undefined, range = CHORD_COMPASS_RANGE_M) =>
  !!me && Math.hypot(x - me.x, z - me.z) <= range
/** M347 s3 (Alex 12-01: "mates show on the compass too, within 75 m, same as pings"): a chord mate = a peer in the party's
 *  own instance, heard from lately (`live` = OpenNet.live()), never yourself. Out of a party the instance is the open Wilds
 *  (strangers), so no mates at all. Position = where the page draws them (x / z, eased). */
export interface ChordMate { id: string; name: string; x: number; z: number }
export function chordMates(peers: Iterable<{ id: string; name: string; x: number; z: number }>, live: readonly string[], self: string | null | undefined, inParty: boolean): ChordMate[] {
  if (!inParty) return []
  const on = new Set(live)
  return [...peers].filter(p => p.id !== self && on.has(p.id) && Number.isFinite(p.x) && Number.isFinite(p.z)).map(p => ({ id: p.id, name: p.name, x: p.x, z: p.z }))
}
/** the mates that earn a compass pip for a keeper at `me` (the same CHORD_COMPASS_RANGE_M as pings) */
export const matesOnCompass = (mates: readonly ChordMate[], me: { x: number; z: number } | null | undefined) => mates.filter(m => onCompass(m.x, m.z, me))
/** the plate over a ping: whose it is and how far (whole metres) */
export function pingLabel(p: Ping, me: { x: number; z: number } | null): string {
  const who = p.mine ? 'You' : p.name || 'A mate'
  return me ? `${who} · ${Math.round(Math.hypot(p.x - me.x, p.z - me.z))} m` : who
}
/** where a ray from `o` along `d` first meets the ground (a heightfield), or null within `reach` metres.
 *  Marches `step` metres, then halves the last span 8 times. Pure (the view hands it the camera + the page's ground). */
export function groundHit(o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, ground: (x: number, z: number) => number, reach = 160, step = 0.75): { x: number; z: number } | null {
  const n = Math.hypot(d.x, d.y, d.z); if (!n) return null
  const dx = d.x / n, dy = d.y / n, dz = d.z / n
  const above = (t: number) => o.y + dy * t - ground(o.x + dx * t, o.z + dz * t)
  if (above(0) <= 0) return { x: o.x, z: o.z }
  let a = 0
  for (let t = step; t <= reach; t += step) {
    if (above(t) <= 0) {
      let lo = a, hi = t
      for (let k = 0; k < 8; k++) { const m = (lo + hi) / 2; if (above(m) <= 0) hi = m; else lo = m }
      return { x: o.x + dx * hi, z: o.z + dz * hi }
    }
    a = t
  }
  return null
}

// ── the store (one per page; every reader subscribes) ──
const pings = new Map<string, Ping>()
const subs = new Set<() => void>()
let rev = 0
const bump = () => { rev++; subs.forEach(f => f()) }
export const pingRev = () => rev
export const subscribePings = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
/** take a ping into the store (replaces that keeper's last one) */
export function putPing(p: Ping) { pings.set(p.from, p); bump() }
export const allPings = (): Iterable<Ping> => pings.values()
export function clearPings() { if (pings.size) { pings.clear(); bump() } }

// ── sending: the view registers the party's relay; the fold map and the key both send through here ──
type Sender = (x: number, z: number) => boolean
let sender: Sender | null = null
export function setPingSender(s: Sender | null) { sender = s }
/** true when a party is there to hear a ping (the fold map only offers its click then) */
export const pingReady = () => !!sender
/** ping a world point for the party; false when there is no party or you pinged under PING_GAP_S ago */
export const pingAt = (x: number, z: number) => (sender ? sender(x, z) : false)
