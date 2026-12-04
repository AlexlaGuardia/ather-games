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

export interface Waiter { key: string; name: string; since: number; seen: number }
export interface Seated { code: string; at: number; names: string[] }
export interface QueueState { waiting: Waiter[]; seated: Map<string, Seated> }

export type Ticket =
  | { state: 'waiting'; waited: number; waitMs: number; inLine: number }
  | { state: 'seated'; code: string; players: number; names: string[] }
  | { state: 'left' }

export const newQueue = (): QueueState => ({ waiting: [], seated: new Map() })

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
  for (const w of group) q.seated.set(w.key, { code, at: now, names })
  const keys = new Set(group.map(w => w.key))
  q.waiting = q.waiting.filter(w => !keys.has(w.key))
}

/** Advance the line to `now`: drop stale waiters, form full tables, then NPC-fill on timeout. */
export function tick(q: QueueState, now: number, code: () => string = () => newTableCode()) {
  q.waiting = q.waiting.filter(w => now - w.seen <= QUICK.STALE_MS)
  for (const [k, s] of q.seated) if (now - s.at > QUICK.SEATED_KEEP_MS) q.seated.delete(k)
  while (q.waiting.length >= QUICK.SEATS) seat(q, q.waiting.slice(0, QUICK.SEATS), now, code())
  if (q.waiting.length && now - q.waiting[0].since >= QUICK.WAIT_MS) seat(q, q.waiting.slice(), now, code())
}

function read(q: QueueState, key: string, now: number): Ticket {
  const s = q.seated.get(key)
  if (s) return { state: 'seated', code: s.code, players: s.names.length, names: s.names }
  const i = q.waiting.findIndex(w => w.key === key)
  if (i < 0) return { state: 'left' }
  return { state: 'waiting', waited: now - q.waiting[0].since, waitMs: QUICK.WAIT_MS, inLine: q.waiting.length }
}

/** Join the line, or (already in it / already seated) read your ticket. Idempotent: this is also the poll. */
export function join(q: QueueState, key: string, name: string, now: number, code?: () => string): Ticket {
  const w = q.waiting.find(x => x.key === key)
  if (w) w.seen = now
  else if (!q.seated.has(key)) q.waiting.push({ key, name: (name || 'Traveler').slice(0, 24), since: now, seen: now })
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
