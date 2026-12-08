// ── BETA M493 s7: THE CRUCIBLE QUEUE (Alex 12-08: "que into a match with other players and if the player is a part of a chord we can
// have them que together like they do for magi or the spirit events"). Behind ?crucibleq=1 (every keeper, not the owner's alone).
//
// Two halves, both REUSED, nothing new on the wire:
//   strangers  Magi's quick match (app/magii/lib/quick-match.ts): ONE line in the server's memory (api/crucible/queue), the poll IS
//              the join (idempotent), a waiter that stops polling for STALE_MS is dropped, the oldest waiter's clock fills the rest.
//   the chord  the Fair's event lobby (fair-lobby.ts, M233 s4: the in-world one keepers already know): chordmates with the queue panel
//              open say 'here' over the open-world relay; the LOBBY HOST (lobbyHost, the chord's starter first) queues for every
//              chordmate who pressed Queue, as ONE unit of `size`; the server never splits a unit; the host relays the answer
//              (`cru.q` 'go') and each mate walks into the same match with the same &sq.
// A MATCH is s6's room (crucible-match.ts): a fresh code (party CRU<code>, the relay's 15-socket instance = MATCH_CAP keepers at
// most) and, for each keeper, the squad they wish (&sq). Packing makes every wish fit (no squad over SQUAD), so seatKeepers never
// moves anyone: a chord lands in ONE squad. Bots fill every seat no keeper takes (s4 / s6 already do: the queue only decides WHO).
//
// Packing (packMatch), oldest unit first:
//   - a unit of 1..SQUAD keepers goes WHOLE into the fullest squad it still fits in (ties: the lowest squad), so solos make squads
//     of 4 and a chord is never split;
//   - a unit bigger than a squad (a chord is 4 in canon, M217, but the line takes up to UNIT_MAX) is cut into chunks of SQUAD in
//     its own order, each chunk placed like a unit; it goes all or nothing;
//   - a unit that does not fit (squads or MATCH_CAP) waits for the next match, keeping its place; younger units may pass it.
// When a match forms: the packed keepers reach MATCH_CAP (full), or the oldest unit has waited WAIT_MS (bots take the rest).
// PURE: the clock is passed in. Test: crucible-queue.test.ts.
import { MATCH_CAP } from './crucible-match'
import { SQUADS, SQUAD } from './crucible-squads'

export const CRU_QUEUE = {
  /** how long the oldest unit waits before the match starts with the keepers there and bots in every other seat (v1 pick, s7) */
  WAIT_MS: 25_000,
  /** a unit whose queuer has not polled for this long has left (Magi's) */
  STALE_MS: 10_000,
  /** a match answer is kept this long so a slow poll (and the chord's host) still reads where it was sent */
  MATCHED_KEEP_MS: 120_000,
} as const
/** the most keepers one unit may be (a chord holds 4; the line takes two squads' worth and cuts it) */
export const UNIT_MAX = 2 * SQUAD

export interface QUnit { key: string; size: number; since: number; seen: number }
export interface Matched { code: string; at: number; sqs: number[]; keepers: number }
export interface CruQueue { waiting: QUnit[]; matched: Map<string, Matched> }
export type CruTicket =
  | { state: 'waiting'; waited: number; waitMs: number; inLine: number; size: number }
  | { state: 'matched'; code: string; squads: number; sqs: number[]; keepers: number }
  | { state: 'left' }

export const newCruQueue = (): CruQueue => ({ waiting: [], matched: new Map() })

const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
/** Q + 7 = 8 chars: inside matchCode's 4..9 and the party code's 12 (CRU + 8) */
export function newMatchCode(rand: () => number = Math.random): string {
  let s = 'Q'
  for (let i = 0; i < 7; i++) s += A[Math.floor(rand() * A.length)]
  return s
}

const KEY_RE = /^[a-z]:[A-Za-z0-9_-]{4,64}$/
export const isCruKey = (k: unknown): k is string => typeof k === 'string' && KEY_RE.test(k)
/** a unit's size off the wire: a whole 1..UNIT_MAX, anything else = 1 */
export const unitSize = (v: unknown): number => { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= UNIT_MAX ? n : 1 }

/** cut a unit into squad-sized chunks, in its own order (5 = [4, 1]) */
export const chunks = (size: number, squad = SQUAD): number[] => {
  const out: number[] = []
  for (let left = size; left > 0; left -= squad) out.push(Math.min(squad, left))
  return out
}

/**
 * Pack units (oldest first) into `squads` squads of `squad` seats, at most `cap` keepers. Returns each placed unit's squads, one per
 * member in the unit's own order (so member i of a chord goes to sqs[i]). A unit that does not fit is left out whole.
 */
export function packMatch(units: readonly { key: string; size: number }[], squads = SQUADS, squad = SQUAD, cap = MATCH_CAP): Map<string, number[]> {
  const fill = Array(squads).fill(0), out = new Map<string, number[]>()
  let total = 0
  for (const u of units) {
    if (u.size < 1 || total + u.size > cap) continue
    const trial = fill.slice(), sqs: number[] = []
    let fits = true
    for (const n of chunks(u.size, squad)) {
      let best = -1
      for (let s = 0; s < squads; s++) if (trial[s] + n <= squad && (best < 0 || trial[s] > trial[best])) best = s
      if (best < 0) { fits = false; break }
      trial[best] += n
      for (let i = 0; i < n; i++) sqs.push(best)
    }
    if (!fits) continue
    for (let s = 0; s < squads; s++) fill[s] = trial[s]
    total += u.size
    out.set(u.key, sqs)
  }
  return out
}

/** Advance the line to `now`: drop stale units, then start matches while one is full or the oldest has waited WAIT_MS. */
export function tickCru(q: CruQueue, now: number, code: () => string = () => newMatchCode()) {
  q.waiting = q.waiting.filter(u => now - u.seen <= CRU_QUEUE.STALE_MS)
  for (const [k, m] of q.matched) if (now - m.at > CRU_QUEUE.MATCHED_KEEP_MS) q.matched.delete(k)
  for (;;) {
    if (!q.waiting.length) return
    const packed = packMatch(q.waiting)
    let keepers = 0
    for (const sqs of packed.values()) keepers += sqs.length
    const full = keepers >= MATCH_CAP, due = now - q.waiting[0].since >= CRU_QUEUE.WAIT_MS
    if (!packed.size || (!full && !due)) return
    const c = code()
    for (const [key, sqs] of packed) q.matched.set(key, { code: c, at: now, sqs, keepers })
    q.waiting = q.waiting.filter(u => !packed.has(u.key))
    if (!full) return   // a timed-out match takes everyone that fits; a unit left over keeps its `since` (it goes first next tick)
  }
}

function read(q: CruQueue, key: string, now: number): CruTicket {
  const m = q.matched.get(key)
  if (m) return { state: 'matched', code: m.code, squads: SQUADS, sqs: m.sqs, keepers: m.keepers }
  const me = q.waiting.find(u => u.key === key)
  if (!me) return { state: 'left' }
  return { state: 'waiting', waited: now - q.waiting[0].since, waitMs: CRU_QUEUE.WAIT_MS, inLine: q.waiting.reduce((n, u) => n + u.size, 0), size: me.size }
}

/** Join the line as a unit of `size` (a solo = 1; a chord's host = its queued mates), or read your ticket: the poll. A new size while
 *  waiting (a mate pressed Queue / left) updates the unit and keeps its place. Matched = the same answer until leave or it expires. */
export function joinCru(q: CruQueue, key: string, size: number, now: number, code?: () => string): CruTicket {
  const n = unitSize(size)
  const u = q.waiting.find(x => x.key === key)
  if (u) { u.seen = now; u.size = n }
  else if (!q.matched.has(key)) q.waiting.push({ key, size: n, since: now, seen: now })
  tickCru(q, now, code)
  return read(q, key, now)
}

/** Out of the line, or let go of the match given. Joining after this is a fresh wait. */
export function leaveCru(q: CruQueue, key: string, now: number): CruTicket {
  q.waiting = q.waiting.filter(u => u.key !== key)
  q.matched.delete(key)
  tickCru(q, now)
  return { state: 'left' }
}

// ── the chord's relay word (the host's answer to its mates) ──
export const QUEUE_KIND = 'cru.q'
export const QUEUE_TENT = 'crucible.q'
export interface QueueGo { t: 'go'; code: string; at: Record<string, number> }
/** read a relayed 'go' (any other shape = null: a peer can send anything) */
export function decodeGo(d: unknown, squads = SQUADS): QueueGo | null {
  if (!d || typeof d !== 'object') return null
  const o = d as Record<string, unknown>
  if (o.t !== 'go' || typeof o.code !== 'string' || !/^[A-Z0-9]{4,9}$/.test(o.code) || !o.at || typeof o.at !== 'object') return null
  const at: Record<string, number> = {}
  for (const [id, v] of Object.entries(o.at as Record<string, unknown>).slice(0, UNIT_MAX)) if (Number.isInteger(v) && (v as number) >= 0 && (v as number) < squads) at[id] = v as number
  return Object.keys(at).length ? { t: 'go', code: o.code, at } : null
}
/** the host's 'go': its queued mates (in the lobby's order) to the squads the line gave, member i -> sqs[i] */
export function goFor(code: string, ids: readonly string[], sqs: readonly number[]): QueueGo {
  const at: Record<string, number> = {}
  ids.forEach((id, i) => { if (i < sqs.length) at[id] = sqs[i] })
  return { t: 'go', code, at }
}

/** where a matched keeper goes: s6's match room, its squad's chamber (squad k = chamber k), door by its place in the unit */
export function matchUrl(code: string, sq: number, i = 0, squads = SQUADS): string {
  const pad = sq * 5 + (i % 5)
  return `/shimmer/open/ather?crucible=1&squads=${squads}&match=${code}&sq=${sq}&pad=${pad}&crucibleq=1`
}
/** ?crucibleq=1: the queue panel (v1 entry; not on the default HUD) */
export const queueAsked = (search: string) => new URLSearchParams(search).get('crucibleq') === '1'

/** plain UI placeholders for @lark (no canon words) */
export const CRU_QUEUE_UI = {
  queue: 'Queue for the Crucible',
  waiting: 'Waiting for keepers',
  inLine: '{n} in line',
  fill: 'Bots fill the empty seats in {s}s',
  leave: 'Leave the queue',
  chord: 'Your chord queues together ({n})',
  chordWait: 'Waiting on your chord\'s host',
  going: 'Into the Crucible',
} as const
