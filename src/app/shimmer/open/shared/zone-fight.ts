// ── HOST BUBBLES s3: EACH ZONE OWNER RUNS ITS ZONES' HOLLOWS (BETA M348 s3; ?bubbles=1, off by default) ─────────────────────
// With the zone book live (zone-owner.ts tickBook) a party in the Wilds stops having ONE Hollow host. Every Hollow has a HOME zone
// (where it rose) and the member who owns that zone RUNS it (AI, packs, pooler pools, damage, its kill): Combat.bubbles on, and a
// Hollow someone else runs carries `by` = their id (it only eases to their word, like a guest's Hollow did). No radius to anyone:
// each owner tops up strays only inside its own zones (populate's ground test), sends the Hollows it runs on 'zone.snap', and
// takes the rounds others put into them ('fight.hit', addressed to the runner).
//   handover: the book moves a zone -> the old runner gives its Hollows to the new owner with their live rows ('zone.hand'), so the
//     fight carries on (hp, spot) and never resets; a runner who just vanishes (tab closed) is replaced from the last snap held.
//     A zone nobody owns any more empties: its Hollows go when their runner stops sending them.
//   ids: each client numbers what it makes from its own base (idBase), so two owners never mint the same Hollow id.
// The champion stays on the old one-host path in s3 (s4 moves it). The world STATE stays the world host's (party-host.ts).
// ★ PURE (no React, no three, no socket, no clock). Node test: zone-fight.test.ts.
import type { Combat, Hollow, HollowKind, HollowState, Terrain } from '../ather/combat'
import { zoneAt, type Owners } from './zone-owner'
import { sinkOf, h2Mass, massOf } from '../ather/hollows2'   // BETA M358 s2: the rise on the wire (s3: a fuse's form)

export const ZSNAP_KIND = 'zone.snap', ZHAND_KIND = 'zone.hand'
/** Hollows per zone snap (~45 bytes each: inside the server's 2 KB relay cap) */
export const ZSNAP_MAX = 36
/** a handed Hollow is kept this long though its old runner stops sending it (the new owner's book may lag the old one's) */
export const HAND_KEEP_MS = 2500

/** this client's first Hollow id: 2^20 ids per client, 4096 bases (ids stay well inside 2^53) */
export function idBase(me: string): number {
  let h = 2166136261
  for (let i = 0; i < me.length; i++) { h ^= me.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0 }
  return ((h % 4096) + 1) * 2 ** 20
}
/** a Hollow with its runner (unset = me) and home zone */
export type ZHollow = Hollow & { nx?: number; nz?: number; nyaw?: number; by?: string; home?: string; handAt?: number }

const KINDS: HollowKind[] = ['shambler', 'floater', 'pooler']
const STATES: HollowState[] = ['wander', 'chase', 'windup', 'lunge', 'recover', 'stagger', 'charge']
const r1 = (v: number) => Math.round(v * 10) / 10
/** [id, kind, x, z, yaw, hp, maxHp, state, mass (0 = none), home gi, home gj, sink?] (BETA M358 s2: `sink` = metres under its ground
 *  while it sinks and rises, ?hollows2=1 runners only; a row without it is the M348 row exactly) */
export type ZRow = [number, number, number, number, number, number, number, number, number, number, number] | [number, number, number, number, number, number, number, number, number, number, number, number]
const homeOf = (h: ZHollow) => (h.home ??= zoneAt(h.x, h.z).id)
export function encodeRows(hs: readonly ZHollow[]): ZRow[] {
  return hs.map(h => { const [gi, gj] = homeOf(h).split(',').map(Number)
    return [h.id, Math.max(0, KINDS.indexOf(h.kind)), r1(h.x), r1(h.z), r1(h.yaw), Math.ceil(h.hp), h.maxHp, Math.max(0, STATES.indexOf(h.state)), massOf(h), gi, gj, ...(sinkOf(h) ? [sinkOf(h)] : [])] as ZRow })
}
export function decodeRows(d: unknown): ZRow[] {
  const h = (d as { h?: unknown } | null)?.h
  return Array.isArray(h) ? h.filter((r): r is ZRow => Array.isArray(r) && (r.length === 11 || (r.length === 12 && r[11] > 0 && r[11] < 5)) && r.every(v => Number.isFinite(v)) && r[5] > 0 && r[6] > 0 && r[5] <= r[6] * 2 + 1).slice(0, ZSNAP_MAX) : []
}
/** The Hollows I run, nearest to me first, capped. */
export function encodeZoneSnap(c: Combat, at: { x: number; z: number }): { h: ZRow[] } {
  const mine = (c.hollows as ZHollow[]).filter(h => h.hp > 0 && h.by === undefined)
    .sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z)).slice(0, ZSNAP_MAX)
  return { h: encodeRows(mine) }
}

/** What `from` says of the Hollows it runs. A snap (hand = false) also lets go of what `from` ran and no longer sends (killed, culled);
 *  a hand-over (hand = true) gives them to me with their live state. A Hollow I run myself is never moved by a row; a hand-over's
 *  health is believed if lower (both of us may have hurt it in the lag). */
export function applyRows(c: Combat, T: Terrain, from: string, rows: readonly ZRow[], hand: boolean, now: number) {
  const byId = new Map((c.hollows as ZHollow[]).map(h => [h.id, h]))
  const said = new Set<number>()
  for (const [id, k, x, z, yaw, hp, maxHp, st, mass, gi, gj, sink] of rows) {
    said.add(id)
    const kind = KINDS[k] ?? 'shambler', state = STATES[st] ?? 'wander'
    let h = byId.get(id)
    if (h && h.by === undefined) { if (hand) h.hp = Math.min(h.hp, hp); continue }
    if (!h) {
      h = { id, kind, x, y: T.heightAt(x, z), z, yaw, hp, maxHp, state, t: 0, wx: x, wz: z, lx: 0, lz: 0, hitFlash: 0, hitThisLunge: false } as ZHollow
      c.hollows.push(h); byId.set(id, h)
    }
    h.kind = kind; h.hp = hp; h.maxHp = maxHp; h.state = state; h.by = from; h.home = `${gi},${gj}`
    if (kind === 'pooler' || mass > 1) h2Mass(c, h, mass || 1)   // BETA M358 s3/s4: a runner's fuse (a crawler's): its form + the lurch
    h.nx = x; h.nz = z; h.nyaw = yaw
    h.nsink = sink ?? 0   // BETA M358 s2: the runner's rise
    if (hand) { h.x = x; h.z = z; h.yaw = yaw; h.handAt = now }
  }
  if (!hand) c.hollows = (c.hollows as ZHollow[]).filter(h => h.by !== from || said.has(h.id) || (h.handAt !== undefined && now - h.handAt < HAND_KEEP_MS))
}

/** One frame: every Hollow goes to the owner of its home zone. Returns the Hollows I hand to each new owner (send them now) and the
 *  ids I took over. A Hollow whose runner left the party here and whose zone nobody owns goes (the zone empties). */
export function settleRunners(c: Combat, owners: Owners, me: string, live: ReadonlySet<string>): { handed: Map<string, ZHollow[]>; took: number[] } {
  const handed = new Map<string, ZHollow[]>(), took: number[] = []
  const keep: ZHollow[] = []
  for (const h of c.hollows as ZHollow[]) {
    const want = owners[homeOf(h)], cur = h.by ?? me
    if (want && want !== cur) {
      if (cur === me) { h.by = want; h.pack = undefined; const l = handed.get(want) ?? []; l.push(h); handed.set(want, l) }
      else if (want === me) { h.by = undefined; if (h.nx !== undefined && h.nz !== undefined) { h.x = h.nx; h.z = h.nz } h.nx = h.nz = h.nyaw = undefined; h.handAt = undefined; h.wx = h.x; h.wz = h.z; took.push(h.id) }
      else h.by = want
    } else if (!want && cur !== me && !live.has(cur)) continue
    keep.push(h)
  }
  c.hollows = keep
  return { handed, took }
}

/** populate's ground test, owner-only: strays rise only in a zone I own (and where `base` allows) */
export const inMyZones = (owners: Owners, me: string, base?: (x: number, z: number) => boolean) =>
  (x: number, z: number) => owners[zoneAt(x, z).id] === me && (!base || base(x, z))
/** run populate on the Hollows I run only (its cull never takes another owner's Hollow off my screen) */
export function withMine(c: Combat, run: () => void) {
  const all = c.hollows as ZHollow[], theirs = all.filter(h => h.by !== undefined)
  c.hollows = all.filter(h => h.by === undefined)
  try { run() } finally { c.hollows = [...theirs, ...c.hollows] }
}
/** my rounds on Hollows other owners run, grouped by that runner (a Hollow gone since is dropped) */
export function hitsByRunner(c: Combat, hits: readonly { id: number; dmg: number }[]): Map<string, { id: number; dmg: number }[]> {
  const out = new Map<string, { id: number; dmg: number }[]>()
  for (const x of hits) { const by = (c.hollows as ZHollow[]).find(h => h.id === x.id)?.by; if (!by) continue; const l = out.get(by) ?? []; l.push(x); out.set(by, l) }
  return out
}
/** turning bubbles on: my ids move to my own base, and (a guest) what the old host ran stays theirs until the book hands it over */
export function enterBubbles(c: Combat, me: string, wasGuestOf: string | null) {
  c.nextId = Math.max(c.nextId, idBase(me))
  if (wasGuestOf) for (const h of c.hollows as ZHollow[]) h.by ??= wasGuestOf
}
/** turning bubbles off: nobody's `by` is left behind (the old one-host path decides again) */
export function leaveBubbles(c: Combat) { for (const h of c.hollows as ZHollow[]) { h.by = undefined; h.home = undefined; h.handAt = undefined } }
