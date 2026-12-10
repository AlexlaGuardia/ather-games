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

/** BETA M364 s1: what an AIM ping (a tap on the mana-skin key) landed on. Absent = an M347 ping (Z / the fold map). */
export type AimKind = 'node' | 'hollow' | 'spirit' | 'ground'
export const AIM_KINDS: readonly AimKind[] = ['node', 'hollow', 'spirit', 'ground']
export interface Ping { from: string; name: string; x: number; z: number; at: number; mine: boolean; kind?: AimKind }

/** the relay body: x / z rounded to a decimetre (+ M364 `k`, the aim kind; an old page ignores it) */
export function encodePing(x: number, z: number, kind?: AimKind): { x: number; z: number; k?: AimKind } {
  const b: { x: number; z: number; k?: AimKind } = { x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 }
  if (kind) b.k = kind
  return b
}
/** a relayed body back to a point, or undefined (not finite, or out of reach). An unknown `k` = a plain ping. */
export function decodePing(d: unknown): { x: number; z: number; kind?: AimKind } | undefined {
  if (!d || typeof d !== 'object') return undefined
  const { x, z, k } = d as { x?: unknown; z?: unknown; k?: unknown }
  if (typeof x !== 'number' || typeof z !== 'number' || !Number.isFinite(x) || !Number.isFinite(z)) return undefined
  if (Math.abs(x) > PING_REACH || Math.abs(z) > PING_REACH) return undefined
  return AIM_KINDS.includes(k as AimKind) ? { x, z, kind: k as AimKind } : { x, z }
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
/** BETA M364 (Alex 12-01: "should only appear within 90 meters of the ping"): a mate's AIM ping shows (world, map, minimap,
 *  compass) only to a keeper within this many metres of it. Your own always shows to you; M347 pings keep their old rules. */
export const AIM_PING_RANGE_M = 90
/** may a keeper at `me` see ping `p`? (an aim ping with no pose to judge = hidden) */
export const pingInSight = (p: Ping, me: { x: number; z: number } | null | undefined) =>
  !p.kind || p.mine || (!!me && Math.hypot(p.x - me.x, p.z - me.z) <= AIM_PING_RANGE_M)
/** the pings still standing at `now`, newest first. `me` given (not undefined) = only those that keeper may see (M364). */
export function livePings(all: Iterable<Ping>, now: number, me?: { x: number; z: number } | null): Ping[] {
  return [...all].filter(p => pingAlpha(p.at, now) > 0 && (me === undefined || pingInSight(p, me))).sort((a, b) => b.at - a.at)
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
  const who = p.mine ? 'You' : p.name || 'A keeper'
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

/** BETA M364 s1: what the aim ray met. `t` = metres along the ray. */
export interface AimHit { kind: AimKind; x: number; y: number; z: number; t: number }
type V = { x: number; y: number; z: number }
/** metres along a ray (o, unit d) to a sphere's near side; Infinity on a miss or behind */
export function raySphereT(o: V, d: V, cx: number, cy: number, cz: number, r: number): number {
  const ox = o.x - cx, oy = o.y - cy, oz = o.z - cz
  const b = ox * d.x + oy * d.y + oz * d.z, c = ox * ox + oy * oy + oz * oz - r * r, disc = b * b - c
  if (disc < 0) return Infinity
  const t = -b - Math.sqrt(disc)
  return t >= 0 ? t : c <= 0 ? 0 : Infinity   // inside the sphere = met at once
}
/** an aim target as a sphere (the pick tests the ray against it); x / z = where the ping lands */
export interface AimBall { kind: AimKind; x: number; y: number; z: number; r: number }
/** THE aim pick: the nearest of the target spheres and the ground along the ray, within `reach`. A target the ground hides
 *  (the ground met first) loses to the ground. Nothing within reach = null. Pure. */
export function aimPick(o: V, d: V, balls: Iterable<AimBall>, ground: (x: number, z: number) => number, reach = 160): AimHit | null {
  const n = Math.hypot(d.x, d.y, d.z); if (!n) return null
  const u = { x: d.x / n, y: d.y / n, z: d.z / n }
  let best: AimHit | null = null
  for (const b of balls) {
    const t = raySphereT(o, u, b.x, b.y, b.z, b.r)
    if (t <= reach && (!best || t < best.t)) best = { kind: b.kind, x: b.x, y: b.y, z: b.z, t }
  }
  const g = groundHit(o, u, ground, reach)
  if (g) {
    const gy = ground(g.x, g.z), gt = Math.hypot(g.x - o.x, gy - o.y, g.z - o.z)
    if (!best || gt < best.t) best = { kind: 'ground', x: g.x, y: gy, z: g.z, t: gt }
  }
  return best
}

/** M364: who knows what stands in the world. Each source lists its aim spheres near a point (the Wilds' gather nodes from the
 *  page, the Hollows from the combat layer); the aimer asks every one. Keyed, so a remount replaces rather than stacks. */
export type AimSource = (x: number, z: number, r: number) => Iterable<AimBall>
const aimSources = new Map<string, AimSource>()
export function setAimSource(key: string, f: AimSource | null) { if (f) aimSources.set(key, f); else aimSources.delete(key) }
export function aimBallsNear(x: number, z: number, r: number): AimBall[] {
  const out: AimBall[] = []
  for (const f of aimSources.values()) { try { for (const b of f(x, z, r)) out.push(b) } catch { /* a source mid-unmount */ } }
  return out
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
/** M364: whose eyes the readers judge the 90 m rule by (PartyPings registers the keeper's pose; none = no aim pings shown) */
let viewer: () => { x: number; z: number } | null = () => null
export function setPingViewer(f: (() => { x: number; z: number } | null) | null) { viewer = f ?? (() => null) }
/** the pings standing at `now` that this page's keeper may see (every reader draws these) */
export const seenPings = (now: number) => livePings(pings.values(), now, viewer())

// ── sending: the view registers the party's relay; the fold map and the key both send through here ──
type Sender = (x: number, z: number, kind?: AimKind) => boolean
let sender: Sender | null = null
export function setPingSender(s: Sender | null) { sender = s }
/** true when a party is there to hear a ping (the fold map only offers its click then) */
export const pingReady = () => !!sender
/** ping a world point for the party; false when there is no party or you pinged under PING_GAP_S ago */
export const pingAt = (x: number, z: number, kind?: AimKind) => (sender ? sender(x, z, kind) : false)
/** BETA M364 s1: a TAP of the mana-skin key pings what the crosshair is on. The view (inside the Canvas, it has the camera)
 *  registers the aimer; false = no party, nothing in reach, or under PING_GAP_S since your last ping. */
let aimer: (() => boolean) | null = null
export function setAimPinger(f: (() => boolean) | null) { aimer = f }
export const aimPing = () => (aimer ? aimer() : false)
/** a press of the mana-skin key this short (s) is a TAP (a ping); longer is the hold. The skin only starts filling at
 *  ECON.skinStall (1 s), so a tap never buys skin and a hold past this never pings. */
export const SKIN_TAP_MAX_S = 0.25
export const isSkinTap = (heldS: number) => heldS >= 0 && heldS <= SKIN_TAP_MAX_S
