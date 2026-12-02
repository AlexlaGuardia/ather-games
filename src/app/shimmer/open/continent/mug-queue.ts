// ── BETA M345 s2 / M359: THE KINDLED MUG CARD-TABLE QUEUE (Lantern Well, behind ?mugroom=1). Pure logic for the queue panel: four
// chairs, JOIN takes one, the table fills in 5:00 once you sit, a buy-in of 50-50,000 Marks (winner takes all; UI only this slice,
// no Marks move), and a private PLAY whose empty seats are filled for you. The room itself is mug-room.tsx.

/** Lark batch 2026-12-02a (athernyx CANON/game/shimmer-lines-batch-2026-12-02a.md), MAIN column word for word. UNSIGNED: Alex signs. */
export const MUG_LABELS = {
  title: 'Card table',
  buyIn: 'Buy-in',
  marks: 'Marks',
  payout: 'Winner takes all',
  join: 'JOIN',
  leave: 'LEAVE',
  rules: 'HOW TO PLAY',
  fills: 'Table fills in {m:ss}',
  play: 'PLAY',
  playSub: 'Empty seats are filled for you',
} as const

export const MUG_SEATS = 4
export const BUYIN_MIN = 50
export const BUYIN_MAX = 50_000
export const FILL_MS = 5 * 60_000
/** the room's pulse until a music hook exists: a constant tempo stub */
export const MUG_BPM = 96

export function mugRoomOn(search: string): boolean { return new URLSearchParams(search).get('mugroom') === '1' }

/** a typed buy-in, kept whole and inside 50-50,000 Marks (junk = the floor) */
export function clampBuyIn(v: number): number {
  if (!Number.isFinite(v)) return BUYIN_MIN
  return Math.min(BUYIN_MAX, Math.max(BUYIN_MIN, Math.round(v)))
}

/** ms left -> m:ss, rounded UP (the clock never shows 0:00 while time is left) */
export function fmtClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
export function fillsLine(ms: number): string { return MUG_LABELS.fills.replace('{m:ss}', fmtClock(ms)) }

export interface MugQueue { seats: (string | null)[]; me: number | null; sitAt: number | null }
export const emptyQueue = (): MugQueue => ({ seats: Array(MUG_SEATS).fill(null), me: null, sitAt: null })

/** JOIN: take the first empty chair; the fill clock starts when you sit. Seated already or table full = unchanged. */
export function joinQueue(q: MugQueue, who: string, now: number): MugQueue {
  if (q.me !== null) return q
  const i = q.seats.indexOf(null)
  if (i < 0) return q
  const seats = q.seats.slice(); seats[i] = who
  return { seats, me: i, sitAt: now }
}
/** LEAVE: give the chair back, the clock stops */
export function leaveQueue(q: MugQueue): MugQueue {
  if (q.me === null) return q
  const seats = q.seats.slice(); seats[q.me] = null
  return { seats, me: null, sitAt: null }
}
export function remainingMs(q: MugQueue, now: number): number | null { return q.sitAt === null ? null : Math.max(0, FILL_MS - (now - q.sitAt)) }
/** the table starts when it is full, or when the fill clock runs out with you seated (the empty seats are filled then) */
export function queueStarts(q: MugQueue, now: number): boolean {
  if (q.me === null) return false
  return q.seats.every(s => s !== null) || remainingMs(q, now) === 0
}

/** the room's pulse, 0..1: a sharp beat that decays before the next one */
export function pulseAt(tSec: number, bpm = MUG_BPM): number {
  const ph = (tSec * bpm / 60) % 1
  return Math.exp(-ph * 5)
}
