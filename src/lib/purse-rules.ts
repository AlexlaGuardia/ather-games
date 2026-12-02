// The Magi table's economy (BETA M368 s3): PURE, shared by the server purse (lib/accounts/purse.ts) and the guest
// play-coin purse in the browser, so both pay by one rule. Build call, Alex to tune.

/** consolation every seat leaves with (the old flat prize, unchanged) */
export const PRIZE_FLOOR = 10
/** the winner's bonus = this × their winning score (unchanged) */
export const PRIZE_SCORE_RATE = 0.3
/** a score above this earns no more bonus (a client names its score; the server caps what it can be worth) */
export const SCORE_CAP = 300
/** the four chairs: winner takes the pot, every chair matched the buy-in */
export const TABLE_SEATS = 4
/** the buy-ins on offer (0 = a free table, the old faucet) */
export const STAKES = [0, 10, 50, 100] as const

/** What a seat is paid when its table ends: the floor for everyone; the winner adds the pot and the score bonus. */
export function payout(stake: number, won: boolean, score: number): number {
  if (!won) return PRIZE_FLOOR
  const sc = Math.max(0, Math.min(SCORE_CAP, Math.floor(Number(score) || 0)))
  return PRIZE_FLOOR + Math.floor(sc * PRIZE_SCORE_RATE) + stake * TABLE_SEATS
}
