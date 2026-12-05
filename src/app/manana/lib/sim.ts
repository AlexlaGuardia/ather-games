// M416 s7: a headless Story-level player, for tuning the difficulty curve (quests.test asserts the curve).
// It mirrors page.tsx's quest move loop (startLevel -> trySwap -> runResolve -> settle, plus the Ather Surge):
// keep the two in step if that loop changes. The bot is a DECENT GREEDY player, not an optimal one: each move
// it tries every legal swap on a private copy (its own throwaway rng for the refills it cannot see), scores it
// by goal progress (score breaks ties), and plays the best. It fires the Surge the moment it is full.
import { mulberry32, type Rng } from '@/lib/arcade/rng'
import {
  W, H, idx, xy, reshuffle, swapped, swapMakesMatch, swapDetonation, resolve, anyMove,
  isPuff, isCollared, isSpecial, seedPuffs, spreadPuffs, countPuffs, seedCollars, atherSurge, type Cell, type ResolveStep,
} from './match3'
import { HEAT_MAX } from './feel'
import { trackStep, goalMet, noteMove, emptyRunFeats, type Level, type RunFeats } from './quests'

// keep equal to page.tsx (M416 s8: the Surge is the meter's combo heat now, HEAT_MAX in feel.ts; the bot plays
// fast, so heat never decays for it: it fires the moment the meter is full, as the page does)
export const SIM_ATHER_MAX = HEAT_MAX
export const SIM_ATHER_FORGE = 3
export const SIM_PUFF_SEED = 3

export interface SimResult { cleared: boolean; movesLeft: number; got: number; score: number; feats: RunFeats }

const swappable = (c: Cell) => !isPuff(c) && !isCollared(c)

/** every legal player swap on this board (adjacent pairs; puffs + collars are locked) */
function legalSwaps(b: Cell[]): [number, number][] {
  const out: [number, number][] = []
  for (let i = 0; i < W * H; i++) {
    const { x, y } = xy(i)
    for (const j of [x < W - 1 ? idx(x + 1, y) : -1, y < H - 1 ? idx(x, y + 1) : -1]) {
      if (j < 0 || !swappable(b[i]) || !swappable(b[j])) continue
      if (isSpecial(b[i]) || isSpecial(b[j]) || swapMakesMatch(b, i, j)) out.push([i, j])
    }
  }
  return out
}

/** the start board + opts resolve() runs for a swap, as trySwap builds them */
function swapStart(b: Cell[], a: number, c: number, rng: Rng): { start: Cell[]; opts: { swapAt?: number; forced?: Set<number> } } {
  const det = swapDetonation(b, a, c, rng)
  if (det) return { start: det.board, opts: { forced: det.forced } }
  return { start: swapped(b, a, c), opts: { swapAt: c } }
}

/** play one Story level to its end with the greedy bot. Deterministic per (level, seed).
 *  M430: a level clears when its goal is met (★1); minScore > 0 replays the retired s8 goal-AND-score rule.
 *  `feats` mirrors what page.tsx folds into the ★3 bonus (Surge fired, Prism forged, longest chain, cloud spread). */
export function simLevel(lv: Level, seed: number, minScore = 0): SimResult {
  const rng = mulberry32(seed)
  const evalRng = mulberry32(seed ^ 0x5bd1e995)
  let board = seedPuffs(reshuffle(rng), rng, lv.puffs)
  if (lv.collars) board = seedCollars(board, rng, lv.collars)
  let moves = lv.moves, got = 0, score = 0, charge = 0
  let feats = emptyRunFeats()
  while (moves > 0) {
    if (charge >= SIM_ATHER_MAX) { charge = 0; board = atherSurge(board, rng, SIM_ATHER_FORGE) }
    const swaps = legalSwaps(board)
    if (!swaps.length) { board = seedPuffs(reshuffle(rng), rng, SIM_PUFF_SEED); continue }
    let best = swaps[0], bestV = -Infinity
    for (const [a, c] of swaps) {
      const { start, opts } = swapStart(board, a, c, evalRng)
      const r = resolve(start, evalRng, opts)
      let g = 0, s = 0
      for (const st of r.steps) { g = trackStep(g, lv.goal, st); s += st.gained }
      const v = (lv.goal.kind === 'score' || goalMet(got, lv.goal, score) ? s : g * 1000 + s) // goal met: chase the score
      if (v > bestV) { bestV = v; best = [a, c] }
    }
    const { start, opts } = swapStart(board, best[0], best[1], rng)
    moves -= 1
    const res = resolve(start, rng, opts)
    res.steps.forEach((st: ResolveStep) => {
      score += st.gained
      if (charge < SIM_ATHER_MAX) charge = Math.min(SIM_ATHER_MAX, charge + st.colorCounts.reduce((x, y) => x + y, 0))
      got = trackStep(got, lv.goal, st)
    })
    // the page fires the Surge right after the move that fills the meter (before settle), so it counts on a clearing move
    feats = noteMove(feats, res.steps, charge >= SIM_ATHER_MAX)
    board = res.board
    if (res.puffs === 0 && countPuffs(board) > 0) {
      const before = countPuffs(board)
      board = spreadPuffs(board, rng)
      if (countPuffs(board) > before) feats = { ...feats, spread: true }
    }
    if (!anyMove(board)) board = seedPuffs(reshuffle(rng), rng, SIM_PUFF_SEED)
    if (goalMet(got, lv.goal, score) && score >= minScore) return { cleared: true, movesLeft: moves, got, score, feats }
  }
  return { cleared: false, movesLeft: 0, got, score, feats }
}

/** clear rate + mean moves left (over clears) for a level across seeds 1..n */
export function simRate(lv: Level, n: number, seed0 = 1, minScore = 0): { rate: number; movesLeft: number; meanGot: number } {
  let wins = 0, left = 0, gotSum = 0
  for (let s = 0; s < n; s++) {
    const r = simLevel(lv, seed0 + s * 7919, minScore)
    if (r.cleared) { wins++; left += r.movesLeft }
    gotSum += r.got
  }
  return { rate: wins / n, movesLeft: wins ? left / wins : 0, meanGot: gotSum / n }
}
