// BETA M503 (magi lane). The KEEP-PLAYING REASON = the DAILY PACKET + 7-DAY STREAK on hub b (Alex picked pitch 1 of the s7
// mocks, then ruled the ladder 12-09). s8 made it REAL: the server keeps one row per claim (lib/accounts/magi-daily.ts) and
// this file is the PURE half both sides read, so the tiles the screen draws ARE the ladder the server grants.
//   Ladder (Alex 12-09): day 1 packet, day 2 packet, day 3 20 Marks, day 4 packet, day 5 packet, day 6 40 Marks, day 7 the
//   better reward. Missed a day -> back to day 1. After day 7 the ladder starts over at day 1.
//   ★ "better packet" on day 7: the store code has ONE packet kind (packets.ts PACKET), so day 7 = TWO of that packet (no
//   new packet type). One number (DAY7_PACKETS) if Alex wants it different.
//   Day boundary = the store day (store.ts dayKey: the daily singles' midnight New York).
// WORDS: KEEP_COPY are functional placeholders for @lark. Canon used as shipped: Marks, packets.
// Run: npx tsx src/app/magii/lib/keep.test.ts

export const KEEP_COPY = {
  dailyTitle: 'Daily packet',
  streak: 'Day {n} of 7',
  claim: 'Claim',
  claimed: 'Claimed',
  nextIn: 'Next in {t}',
  signIn: 'Sign in to claim',
  signInBtn: 'Sign in',     // s9: the panel's button when signed out (opens the hub's Google sign-in)
  bigDay: 'Big day',        // s9: the day-7 tile's ribbon (day 7 = DAY7_PACKETS packets)
} as const

export type Reward = { kind: 'marks'; n: number } | { kind: 'packet'; n: number }

/** packets granted on day 7 (the "better" day; one packet kind exists, so it is more of it) */
export const DAY7_PACKETS = 2
export const STREAK_DAYS: readonly Reward[] = [
  { kind: 'packet', n: 1 }, { kind: 'packet', n: 1 }, { kind: 'marks', n: 20 }, { kind: 'packet', n: 1 },
  { kind: 'packet', n: 1 }, { kind: 'marks', n: 40 }, { kind: 'packet', n: DAY7_PACKETS },
]
export const LADDER_LEN = STREAK_DAYS.length
export const rewardFor = (ladder: number): Reward => STREAK_DAYS[ladder - 1]

/** the store day before `day` (YYYY-MM-DD, calendar arithmetic; no clock, no time zone) */
export function prevDayKey(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d) - 86_400_000)
  return t.toISOString().slice(0, 10)
}

/** the player's newest claim (null = never claimed) */
export interface LastClaim { day: string; ladder: number }
export interface DailyState { ladder: number; claimed: boolean }
/** where the ladder stands on `today`:
 *  claimed today        -> that claim's day, claimed
 *  claimed yesterday    -> the next day of the ladder (after 7: day 1), not claimed
 *  older / never        -> day 1 (a missed day resets), not claimed */
export function dailyState(last: LastClaim | null, today: string): DailyState {
  if (!last) return { ladder: 1, claimed: false }
  if (last.day === today) return { ladder: last.ladder, claimed: true }
  if (last.day === prevDayKey(today)) return { ladder: last.ladder >= LADDER_LEN ? 1 : last.ladder + 1, claimed: false }
  return { ladder: 1, claimed: false }
}

export function streakTiles(day: number, claimed: boolean) {
  return STREAK_DAYS.map((r, i) => {
    const n = i + 1
    const state: 'done' | 'today' | 'later' = n < day || (n === day && claimed) ? 'done' : n === day ? 'today' : 'later'
    return { n, reward: r, state }
  })
}
