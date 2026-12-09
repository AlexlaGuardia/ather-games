// BETA M503 s7 (magi lane, 2026-12-09): the KEEP-PLAYING REASON, three pitches as MOCKS on hub b behind ?keep=1|2|3.
// Alex picks one by looking. No param = hub b exactly as before (nothing renders). MOCK ONLY: no server table, no economy
// wiring, no localStorage key; the state below is derived from the player's own counts (games / wins, the tavern they are
// in, the store day) so it reads plausible, and a Claim tap only flips React state for the session.
//   1 = DAILY PACKET + STREAK : a free packet every day; a 7-day streak row, day 7 a bigger reward; countdown to tomorrow.
//   2 = MATCH TRACK           : every finished match fills a step on a 10-step track; rewards sit on steps 3 / 6 / 10.
//   3 = TAVERN GOALS          : three goals for the tavern you are in (its own buy-ins), each with a small reward.
// WORDS: KEEP_COPY are functional placeholders for @lark. Canon used as shipped: Marks, packets, the tavern names (TAVERNS).
import { TAVERNS, type Tavern } from '@/lib/magi-taverns'

export type KeepPitch = 1 | 2 | 3
export const KEEP_PITCHES: readonly KeepPitch[] = [1, 2, 3]
/** ?keep=1|2|3; anything else (no param, junk) = null = nothing renders */
export const parseKeep = (s: string | null | undefined): KeepPitch | null =>
  s === '1' ? 1 : s === '2' ? 2 : s === '3' ? 3 : null

export const KEEP_COPY = {
  dailyTitle: 'Daily packet',
  streak: 'Day {n} of 7',
  claim: 'Claim',
  claimed: 'Claimed',
  nextIn: 'Next in {t}',
  trackTitle: 'Match track',
  trackOf: '{n} / {t} matches',
  trackHint: 'Every match fills a step',
  goalsTitle: 'Goals at {tavern}',
  goalsOf: '{n} / {t} done',
  goalWin: 'Win {n} games',
  goalPlay: 'Play {n} games',
  goalStake: 'Win a game at ⬡ {s}',
} as const

export type Reward = { kind: 'marks'; n: number } | { kind: 'packet'; big?: boolean }

// ── 1 · daily packet + streak ────────────────────────────────────────────────────────────────────────────────────────
export const STREAK_DAYS: readonly Reward[] = [
  { kind: 'packet' }, { kind: 'packet' }, { kind: 'marks', n: 20 }, { kind: 'packet' },
  { kind: 'packet' }, { kind: 'marks', n: 40 }, { kind: 'packet', big: true },
]
/** mock streak: the day of the week-long run the player is on (1..7), from the store day key + games played, so two
 *  players (and two days) do not all sit on the same tile. Days before it = done, it = today. */
export function mockStreakDay(dayKey: string, games: number): number {
  let h = games
  for (const c of dayKey) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return 2 + (h % 5)   // 2..6: a run already going, the big day still ahead
}
export function streakTiles(day: number, claimed: boolean) {
  return STREAK_DAYS.map((r, i) => {
    const n = i + 1
    const state: 'done' | 'today' | 'later' = n < day || (n === day && claimed) ? 'done' : n === day ? 'today' : 'later'
    return { n, reward: r, state }
  })
}

// ── 2 · match track ─────────────────────────────────────────────────────────────────────────────────────────────────
export const TRACK_STEPS = 10
export const TRACK_REWARDS: Readonly<Record<number, Reward>> = { 3: { kind: 'marks', n: 25 }, 6: { kind: 'packet' }, 10: { kind: 'packet', big: true } }
/** steps filled: one per finished match, the track loops every TRACK_STEPS; a fresh player sees the mock's 4 so the bar
 *  is not empty on the pitch shot (a real build would start at 0) */
export function trackFilled(games: number): number {
  const n = games % TRACK_STEPS
  return games === 0 ? 4 : n === 0 ? TRACK_STEPS : n
}
/** the next reward step still ahead of `filled` (null when the track is full) */
export function nextTrackReward(filled: number): number | null {
  const s = Object.keys(TRACK_REWARDS).map(Number).sort((a, b) => a - b).find(k => k > filled)
  return s ?? null
}

// ── 3 · tavern goals ────────────────────────────────────────────────────────────────────────────────────────────────
export interface Goal { id: string; text: string; have: number; need: number; reward: Reward }
/** three goals for a tavern, sized by how deep in the road it is and using ITS buy-ins; progress mocked from the player's
 *  counts (wins / games), clamped to the need */
export function tavernGoals(t: Pick<Tavern, 'id' | 'stakes' | 'unlockGames'>, games: number, wins: number): Goal[] {
  const tier = Math.max(0, TAVERNS.findIndex(x => x.id === t.id))
  const top = Math.max(...t.stakes)
  const g = (id: string, text: string, have: number, need: number, reward: Reward): Goal => ({ id, text, have: Math.min(need, have), need, reward })
  const wNeed = 2 + tier, pNeed = 3 + 2 * tier
  return [
    g('play', KEEP_COPY.goalPlay.replace('{n}', String(pNeed)), games === 0 ? pNeed : games, pNeed, { kind: 'marks', n: 10 + 10 * tier }),
    g('win', KEEP_COPY.goalWin.replace('{n}', String(wNeed)), games === 0 ? 1 : wins, wNeed, { kind: 'marks', n: 20 + 15 * tier }),
    g('stake', KEEP_COPY.goalStake.replace('{s}', String(top)), 0, 1, { kind: 'packet' }),
  ]
}
