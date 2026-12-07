// M495 (lark 12-07a §2b build note): the desk side panel's first best row is labelled 'endless' on every two-mode
// cabinet, so it must hold the ENDLESS best only. A daily run keeps its own best (saveDailyBest in ./daily) and
// leaves the endless best alone. One rule for every cabinet: each page settles a finished run through settleRunBest.
// Existing saved bests are kept as they are (no wipe), even where an older daily run had raised them.

import { saveDailyBest } from './daily'

export type EndlessBestIO = {
  /** the game's own endless-best load */
  load: () => number
  /** the game's own endless-best save; may return the new best or nothing (gravitar) */
  save: (score: number) => number | void
}

/** Does a finished run in this mode raise the endless best? Only daily runs are kept out (vault's story mode still
 *  banks into the same best, untouched by this note). */
export function raisesEndlessBest(mode: string): boolean {
  return mode !== 'daily'
}

export type RunBest = {
  /** the endless best after the run (saved only when this run may raise it) */
  best: number
  /** today's daily best after the run, or null for a non-daily run */
  daily: number | null
  /** this run set (or tied) the best of ITS OWN mode, with a score above 0 */
  isBest: boolean
}

/** Settle a finished run: endless-type runs save into the endless best, daily runs into today's daily best only. */
export function settleRunBest(mode: string, gameId: string, score: number, io: EndlessBestIO): RunBest {
  const s = score || 0 // passed through as the page always did; each game's own save floors / clamps
  if (raisesEndlessBest(mode)) {
    const r = io.save(s)
    const best = typeof r === 'number' ? r : io.load()
    return { best, daily: null, isBest: s > 0 && s >= best }
  }
  const daily = saveDailyBest(gameId, s)
  return { best: io.load(), daily, isBest: s > 0 && s >= daily }
}
