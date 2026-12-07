// MANA'NANA quests — the objective ladder that gives the score-attack a spine.
// A linear run of element-themed levels; each has a goal + a move budget. Clear it,
// advance. Pure + deterministic: goal progress is derived from resolve() steps, so
// the whole engine is testable without the DOM. UI lives in page.tsx.

import type { ResolveStep } from './match3'
import { fmtScore } from '@/lib/arcade/format'

// colour id -> canon element name. MUST match the PIECES order in page.tsx
// (0 Storm · 1 Water · 2 Mana · 3 Earth · 4 Love · 5 Ather).
export const ELEMENT = ['Storm', 'Water', 'Mana', 'Earth', 'Love', 'Ather'] as const

export type GoalKind =
  | 'score' // reach a score
  | 'collect' // clear N gems of one element (goal.color)
  | 'puffs' // clear N cloud-puffs
  | 'bloom' // bloom N specials (surge/prism/star)
  | 'free' // snap N collars (free N collared orbs)

export interface Goal {
  kind: GoalKind
  target: number
  color?: number // for 'collect'
}

export interface Level {
  id: number
  name: string
  blurb: string
  goal: Goal
  moves: number
  puffs: number // cloud-puffs seeded at board start
  collars?: number // collared orbs seeded at board start
  tip?: string // M416 s7: one-line how-to on a zone's first level (placeholder copy, owed to @lark)
  score2?: number // M430: the ★2 score target; see TUNING below
  bonus?: Bonus // M430: the ★3 bonus condition
}

// the ladder — element-themed, escalating. collect colours cycle the elements,
// puff + bloom + score levels break the rhythm.
export const LEVELS: Level[] = [
  // Moonwell Glade: colour collect (teach, test)
  { id: 1, name: 'Still Waters', blurb: 'the pool wakes', goal: { kind: 'collect', target: 15, color: 1 }, moves: 16, puffs: 0, tip: 'Match Water orbs to fill the goal.' },
  { id: 2, name: 'Gathering Storm', blurb: 'the sky stirs', goal: { kind: 'collect', target: 18, color: 0 }, moves: 16, puffs: 0 },
  // Mycelial Path: clouds (teach, test)
  { id: 3, name: 'Clear Skies', blurb: 'scatter the clouds', goal: { kind: 'puffs', target: 4 }, moves: 14, puffs: 4, tip: 'Match beside a cloud to scatter it. Leave them and they spread.' },
  { id: 4, name: 'Cloudbreak', blurb: 'the great overcast', goal: { kind: 'puffs', target: 8 }, moves: 10, puffs: 8 },
  // Mana Springs: specials (teach, test)
  { id: 5, name: 'First Bloom', blurb: 'forge the specials', goal: { kind: 'bloom', target: 2 }, moves: 15, puffs: 1, tip: 'Match 4 or more in one go to bloom a special.' },
  { id: 6, name: 'Twin Blooms', blurb: 'forge and combine', goal: { kind: 'bloom', target: 4 }, moves: 16, puffs: 2 },
  // Spirit Meadows: collars (teach)
  { id: 7, name: 'Snap the Collar', blurb: 'free the caught', goal: { kind: 'free', target: 5 }, moves: 14, puffs: 1, collars: 5, tip: 'Match next to a collared orb to snap its collar.' },
  // Gloview Village: score, chains + specials (teach, test)
  { id: 8, name: 'Ather Rising', blurb: 'the raw substance', goal: { kind: 'score', target: 2550 }, moves: 16, puffs: 2, tip: 'Chain matches to heat the meter. Full heat fires the Surge.' },
  { id: 9, name: 'The Deep', blurb: 'as far as it goes', goal: { kind: 'score', target: 3950 }, moves: 18, puffs: 3 },
  // The Outfields: colour collect under spreading clouds (teach, test)
  { id: 10, name: 'Deep Roots', blurb: 'the ground answers', goal: { kind: 'collect', target: 28, color: 3 }, moves: 16, puffs: 5 },
  { id: 11, name: "Heart's Match", blurb: 'the warm colour', goal: { kind: 'collect', target: 31, color: 4 }, moves: 16, puffs: 7 },
  // Voranyx Caverns: collars as blockers (teach, test)
  { id: 12, name: 'Wild Mana', blurb: 'the raw current', goal: { kind: 'collect', target: 30, color: 2 }, moves: 16, puffs: 2, collars: 6 },
  { id: 13, name: 'The Warren', blurb: 'free the whole hold', goal: { kind: 'free', target: 8 }, moves: 13, puffs: 2, collars: 8 },
  // Ather Winds: everything at once
  { id: 14, name: 'Stormfront', blurb: 'the sky breaks', goal: { kind: 'collect', target: 36, color: 0 }, moves: 17, puffs: 6, collars: 4 },
]

// ── M430: STAR CONDITIONS (Alex 12-05) ───────────────────────────────────────
// Each star is its own condition, checked when the level clears (the moment its goal is met):
//   ★1 = the level's goal (that alone clears the level), ★2 = the level's score target (score2),
//   ★3 = a bonus that rotates level to level: moves to spare, a feat (set off the Ather Surge, forge a Prism,
//        a 4-chain), or no cloud spread (only on levels with puffs). No clock anywhere.
// score2 + bonus are tuned with the greedy bot (scripts/m430-stars-sim.mts prints the table; quests.test asserts
// each one is earnable but not free). The saved best map (manana.quest.stars) keeps the COUNT, so old saves load.
export type Feat = 'surge' | 'prism' | 'chain4'
export type Bonus = { kind: 'moves'; n: number } | { kind: 'feat'; feat: Feat } | { kind: 'nocloud' }
/** what one run did, folded move by move (page.tsx + sim.ts both feed it) */
export interface RunFeats { surged: boolean; prism: boolean; chain: number; spread: boolean }
export const emptyRunFeats = (): RunFeats => ({ surged: false, prism: false, chain: 0, spread: false })
/** fold one move: its resolve steps (chain = links in the cascade; a Prism forged), and whether the Surge fired */
export function noteMove(f: RunFeats, steps: { spawned: { kind: string }[] }[], surged = false): RunFeats {
  return {
    surged: f.surged || surged,
    prism: f.prism || steps.some((st) => st.spawned.some((sp) => sp.kind === 'prism')),
    chain: Math.max(f.chain, steps.length),
    spread: f.spread,
  }
}
export const CHAIN_FEAT = 4 // links in one move's cascade for the 4-chain feat

// M430 fix 12-06: retuned after the combo bonus (match3 comboBonus) raised scores ~25%: the greedy bot now earns
// ★2 on ~65-75% of its clears on every level (was ~50%); only the levels the bonus pushed past 75% went up.
// The two SCORE-goal levels (8, 9) had their goal raised with it (2200->2550, 3200->3950) so their clear rate stays where
// it was (the zone curve); their ★2 still moved from ~57-64% to ~70% of clears.
const TUNING: Record<number, { score2: number; bonus: Bonus }> = {
  1: { score2: 1250, bonus: { kind: 'moves', n: 10 } },
  2: { score2: 1425, bonus: { kind: 'feat', feat: 'prism' } },
  3: { score2: 550, bonus: { kind: 'nocloud' } },
  4: { score2: 900, bonus: { kind: 'moves', n: 5 } },
  5: { score2: 550, bonus: { kind: 'feat', feat: 'chain4' } },
  6: { score2: 1500, bonus: { kind: 'feat', feat: 'prism' } },
  7: { score2: 700, bonus: { kind: 'nocloud' } },
  8: { score2: 2650, bonus: { kind: 'moves', n: 6 } },
  9: { score2: 4025, bonus: { kind: 'nocloud' } },
  10: { score2: 2800, bonus: { kind: 'feat', feat: 'prism' } },
  11: { score2: 3100, bonus: { kind: 'moves', n: 5 } },
  12: { score2: 2900, bonus: { kind: 'nocloud' } },
  13: { score2: 1150, bonus: { kind: 'feat', feat: 'surge' } },
  14: { score2: 3625, bonus: { kind: 'nocloud' } },
}
for (const lv of LEVELS) if (TUNING[lv.id]) Object.assign(lv, TUNING[lv.id])

/** a Story level is complete: its goal is met (★1). M430: no score gate any more. */
export const levelCleared = (got: number, lv: Level, score: number): boolean => goalMet(got, lv.goal, score)
export interface RunEnd { got: number; score: number; movesLeft: number; feats: RunFeats }
/** the bonus (★3) is met by this run */
export function bonusMet(b: Bonus | undefined, r: RunEnd): boolean {
  if (!b) return false
  switch (b.kind) {
    case 'moves':
      return r.movesLeft >= b.n
    case 'nocloud':
      return !r.feats.spread
    case 'feat':
      return b.feat === 'surge' ? r.feats.surged : b.feat === 'prism' ? r.feats.prism : r.feats.chain >= CHAIN_FEAT
  }
}
/** the three star conditions for this run: [goal, score, bonus] */
export function starChecks(lv: Level, r: RunEnd): [boolean, boolean, boolean] {
  return [goalMet(r.got, lv.goal, r.score), !!lv.score2 && r.score >= lv.score2, bonusMet(lv.bonus, r)]
}
/** stars a run earns: 0 until the goal is met (no clear), then 1 + each other condition met */
export function starsFor(lv: Level, r: RunEnd): number {
  const [g, s, b] = starChecks(lv, r)
  return g ? 1 + (s ? 1 : 0) + (b ? 1 : 0) : 0
}
/** merge a run's stars into the saved best map; never lowers */
export function mergeStars(m: Record<string, number>, id: number, n: number): Record<string, number> {
  return n > (m[id] ?? 0) ? { ...m, [id]: Math.min(3, n) } : m
}
// checklist labels (placeholders, @lark: manana.stars.*)
const FEAT_LABEL: Record<Feat, string> = { surge: 'Set off the Ather Surge', prism: 'Forge a Prism', chain4: 'Chain 4 in one move' }
export function starLabels(lv: Level): [string, string, string] {
  const b = lv.bonus
  const bonus = !b ? '' : b.kind === 'moves' ? `Finish with ${b.n} moves to spare` : b.kind === 'nocloud' ? 'Never let a cloud spread' : FEAT_LABEL[b.feat]
  return [goalLabel(lv.goal), `Score ${fmtScore(lv.score2 ?? 0)}`, bonus]
}

export const levelAt = (i: number): Level => LEVELS[Math.max(0, Math.min(LEVELS.length - 1, i))]
export const isLastLevel = (i: number) => i >= LEVELS.length - 1

// advance goal progress by one resolve step. Score goals track externally
// (the running score is the progress), so they return `got` unchanged here.
export function trackStep(got: number, goal: Goal, step: ResolveStep): number {
  switch (goal.kind) {
    case 'collect':
      return got + (goal.color != null ? step.colorCounts[goal.color] ?? 0 : 0)
    case 'bloom':
      return got + step.spawned.length
    case 'puffs':
      return got + step.puffs
    case 'free':
      return got + step.freed
    case 'score':
      return got
  }
}

// how far along the goal is (for the HUD). score reads the running score.
export const goalProgress = (got: number, goal: Goal, score: number): number =>
  goal.kind === 'score' ? Math.min(score, goal.target) : Math.min(got, goal.target)

export const goalMet = (got: number, goal: Goal, score: number): boolean =>
  goalProgress(got, goal, score) >= goal.target

// short HUD label, e.g. "Clear 22 Water" / "Reach 3500" / "Bloom 3 specials"
export function goalLabel(goal: Goal): string {
  switch (goal.kind) {
    case 'score':
      return `Reach ${fmtScore(goal.target)}`
    case 'collect':
      return `Clear ${fmtScore(goal.target)} ${ELEMENT[goal.color ?? 5]}`
    case 'puffs':
      return `Scatter ${fmtScore(goal.target)} clouds`
    case 'bloom':
      return `Bloom ${fmtScore(goal.target)} specials`
    case 'free':
      return `Free ${fmtScore(goal.target)} collared orbs`
  }
}
