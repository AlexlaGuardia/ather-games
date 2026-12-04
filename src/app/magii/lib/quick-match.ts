// ── MAGI QUICK MATCH (BETA M391, plan s6) ─────────────────────────────────────
//
// One public queue for the whole game: a keeper from the Ather side and a player from the Nyx side
// wait in the SAME line and share tables (the queue has no notion of a side, on purpose).
//
// How a table forms:
//   - four waiting      → the oldest four sit together at once;
//   - otherwise, when the oldest waiter has waited WAIT_MS, everyone waiting (1 to 3) sits together
//     and the empty chairs are played by the regulars (the existing NPC fill of a networked table:
//     the lowest occupied seat drives them, see lib/table.ts).
// What a "table" is here: a fresh code for the shimmer-server card table (lib/table.ts). The queue only
// decides WHO shares a code; dealing, seats and moves are the table's business, unchanged.
//
// No double seat: a player key (the account, or a browser's guest id) is in the line at most once and
// at most one table at a time. Joining again while waiting or seated returns the SAME ticket. Leave
// drops the key from the line (and forgets a table it was given); joining after that is a fresh wait.
// A waiter that stops polling for STALE_MS is dropped, so a closed tab never holds a chair.
//
// ROOMS (M392 s2): the line is split into rooms. The public line is room 'quick'; a tavern + buy-in is its own room
// (roomKey('fallen-cap', 10) = 'tav:fallen-cap:10'), so players at the same tavern and tier sit together and two tiers
// (or two taverns) never share a table. A player is in ONE room at a time: joining another room is a fresh wait there.
// Who may enter a tavern room (found? that buy-in?) is lib/magi-taverns.ts, checked by the route before join().
//
// Pure: the clock is passed in and the state is a plain object, so the test drives it with no timers.

export const QUICK = {
  /** how long the oldest waiter waits before the regulars fill the empty chairs (Alex look: feel + wait) */
  WAIT_MS: 15_000,
  /** a waiter that has not polled for this long has left */
  STALE_MS: 10_000,
  /** a table assignment is kept this long so a slow poll still reads where it was sent */
  SEATED_KEEP_MS: 120_000,
  SEATS: 4,
} as const

export interface Waiter { key: string; name: string; since: number; seen: number; room: string }
export interface Seated { code: string; at: number; names: string[]; room: string }
export interface QueueState { waiting: Waiter[]; seated: Map<string, Seated> }

export type Ticket =
  | { state: 'waiting'; waited: number; waitMs: number; inLine: number; room: string }
  | { state: 'seated'; code: string; players: number; names: string[]; room: string }
  | { state: 'left' }

export const newQueue = (): QueueState => ({ waiting: [], seated: new Map() })

// The player-read quick-match words: SIGNED lark batch 12-03m MAIN (athernyx CANON/game/shimmer-lines-batch-2026-12-03m.md),
// word for word by line id (quick-match.test reads the canon file). qm.seated 'Table {code}' was ruled 12-03 (Magii abe5b9f).
export const QM_LINES = {
  'qm.title': 'Quick match',
  'qm.finding': 'Finding a table…',
  'qm.count': '{n} at the table so far',
  'qm.fill': 'The regulars take the empty chairs in {s}s',
  'qm.cancel': 'Never mind',
} as const

/** the public line (the lobby's Quick match button) */
export const QUICK_ROOM = 'quick'
/** a tavern's room for one buy-in tier: same tavern + same tier = same line */
export const roomKey = (tavernId: string, stake: number): string => `tav:${tavernId}:${stake}`
const ROOM_RE = /^(quick|tav:[a-z0-9-]{1,32}:\d{1,6})$/
export const isRoom = (r: unknown): r is string => typeof r === 'string' && ROOM_RE.test(r)

const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
/** QM + 8 = 10 chars: survives the table server's sanitize_code (alnum, upper, 4 to 12) */
export function newTableCode(rand: () => number = Math.random): string {
  let s = 'QM'
  for (let i = 0; i < 8; i++) s += A[Math.floor(rand() * A.length)]
  return s
}

const KEY_RE = /^[a-z]:[A-Za-z0-9_-]{4,64}$/
export const isQueueKey = (k: unknown): k is string => typeof k === 'string' && KEY_RE.test(k)

function seat(q: QueueState, group: Waiter[], now: number, code: string) {
  const names = group.map(w => w.name)
  for (const w of group) q.seated.set(w.key, { code, at: now, names, room: w.room })
  const keys = new Set(group.map(w => w.key))
  q.waiting = q.waiting.filter(w => !keys.has(w.key))
}

/** Advance the line to `now`: drop stale waiters, form full tables, then NPC-fill on timeout. */
export function tick(q: QueueState, now: number, code: () => string = () => newTableCode()) {
  q.waiting = q.waiting.filter(w => now - w.seen <= QUICK.STALE_MS)
  for (const [k, s] of q.seated) if (now - s.at > QUICK.SEATED_KEEP_MS) q.seated.delete(k)
  // each room is its own line (order kept: the oldest in a room is first in it)
  const rooms = [...new Set(q.waiting.map(w => w.room))]
  for (const room of rooms) {
    const line = () => q.waiting.filter(w => w.room === room)
    while (line().length >= QUICK.SEATS) seat(q, line().slice(0, QUICK.SEATS), now, code())
    const l = line()
    if (l.length && now - l[0].since >= QUICK.WAIT_MS) seat(q, l, now, code())
  }
}

function read(q: QueueState, key: string, now: number): Ticket {
  const s = q.seated.get(key)
  if (s) return { state: 'seated', code: s.code, players: s.names.length, names: s.names, room: s.room }
  const me = q.waiting.find(w => w.key === key)
  if (!me) return { state: 'left' }
  const line = q.waiting.filter(w => w.room === me.room)
  return { state: 'waiting', waited: now - line[0].since, waitMs: QUICK.WAIT_MS, inLine: line.length, room: me.room }
}

/** Join the line of `room`, or (already in it / already seated from it) read your ticket. Idempotent: this is also the
 *  poll. Joining a DIFFERENT room than the one you wait in (or were seated from) is a fresh wait in the new room. */
export function join(q: QueueState, key: string, name: string, now: number, code?: () => string, room: string = QUICK_ROOM): Ticket {
  const w0 = q.waiting.find(x => x.key === key)
  if (w0 && w0.room !== room) q.waiting = q.waiting.filter(x => x.key !== key)
  const s0 = q.seated.get(key)
  if (s0 && s0.room !== room) q.seated.delete(key)
  const w = q.waiting.find(x => x.key === key)
  if (w) w.seen = now
  else if (!q.seated.has(key)) q.waiting.push({ key, name: (name || 'Traveler').slice(0, 24), since: now, seen: now, room })
  tick(q, now, code)
  return read(q, key, now)
}

/** Leave the line, or let go of the table you were given. Joining after this is a fresh wait. */
export function leave(q: QueueState, key: string, now: number): Ticket {
  q.waiting = q.waiting.filter(w => w.key !== key)
  q.seated.delete(key)
  tick(q, now)
  return { state: 'left' }
}
