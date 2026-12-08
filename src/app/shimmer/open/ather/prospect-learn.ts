// ★ M501 s4 LEARN THE TRADE, PROSPECTING (the template skill). Alex RULED 12-07 + the level map 12-08 (board M501):
//   · every minable kind has a Prospecting level. Below it the node is UNIDENTIFIED: its name reads '???', working it warns
//     first that it will drain too much mana, the keeper may still try, and breaking it gives NOTHING (no drop, no XP).
//   · a find-only kind (dewls, and the large seep's rare Pure Mana Core / Ather Crystal) is simply not found below its level.
//   · reaching a level = a toast + a FIELD NOTE card on that level's tick of the skill ruler (shared/skill-ladder.ts, kind 'note').
//   · a TEACHER line at the big milestones (25 / 50 / 75 / 100): Otto's signed lines (TEACHER_LINE, batch 12-08a § B).
// Every player-facing string here is SIGNED canon (batch 12-08a, M501 s5): LEARN_TEXT, TEACHER_LINE, learnName('dewl') = 'Dewls'.
// ★ PURE: no DOM, no store. The page reads openLevel('prospecting') and passes it in.

import { CRYSTAL_NAME, type CrystalKind } from './prospecting'
import { DEWL } from './dewl'

/** what the keeper can learn: a node kind, or a find-only one ('dewl' = dewls in every node) */
export type LearnKind = CrystalKind | 'dewl'

/** ★ RULED 12-08 (Alex, as drafted): the Prospecting level each kind is learned at. 50-100 open for future ores. */
export const PROSPECT_LEARN: Record<LearnKind, number> = {
  stone: 1, seep_s: 1, raw: 2, dewl: 3, seep_m: 4, seep_l: 6,
  water: 8, earth: 9, violet: 12, storm: 15,   // Aqual, Dinloid, Fuli, Rhyloid
  pure: 18, ather: 30, venium: 35, eurleen: 40, egg: 45,   // egg = the hidden crystal
}

/** what an unidentified node reads as */
export const UNKNOWN_NAME = '???'
/** an unidentified node drains this many times its mana (Jin's placeholder dial: 'drains too much') */
export const UNKNOWN_DRAIN = 3

export const learnLevel = (k: LearnKind) => PROSPECT_LEARN[k] ?? 1
export const knowsKind = (k: LearnKind, level: number) => level >= learnLevel(k)
/** the name a node shows a keeper of this Prospecting level */
export const nodeNameAt = (kind: CrystalKind, level: number) => (knowsKind(kind, level) ? CRYSTAL_NAME[kind] : UNKNOWN_NAME)
/** the name a learned kind is written under (field note, toast) */
export const learnName = (k: LearnKind) => (k === 'dewl' ? 'Dewls' : CRYSTAL_NAME[k])

/** the dial an unidentified node is worked on: UNKNOWN_DRAIN x its mana (each rung's cost alike) */
export function learnDial<D extends { mana: number; low: readonly [number, number] }>(d: D, kind: CrystalKind, level: number): D {
  return knowsKind(kind, level) ? d : { ...d, mana: d.mana * UNKNOWN_DRAIN, low: [d.low[0] * UNKNOWN_DRAIN, d.low[1] * UNKNOWN_DRAIN] as const }
}

/** bag ids that are find-only kinds: not found until learned */
const FIND_ONLY: Record<string, LearnKind> = { [DEWL]: 'dewl', pure_mana_core: 'pure', ather_crystal: 'ather' }
/** A finished node's yield at this level: an unidentified node gives nothing; a known one drops what is not learned yet. */
export function learnYield<T extends { id: string; n: number }>(kind: CrystalKind, drops: readonly T[], level: number): T[] {
  if (!knowsKind(kind, level)) return []
  return drops.filter(d => { const k = FIND_ONLY[d.id]; return !k || knowsKind(k, level) })
}

/** the kinds learned on the way from level `from` (had) to `to` (now): (from, to], lowest first */
export function learnedBetween(from: number, to: number): LearnKind[] {
  return (Object.keys(PROSPECT_LEARN) as LearnKind[]).filter(k => PROSPECT_LEARN[k] > from && PROSPECT_LEARN[k] <= to)
    .sort((a, b) => PROSPECT_LEARN[a] - PROSPECT_LEARN[b])
}

/** the field notes, one per kind learned ABOVE level 1 (level 1 is what every keeper starts knowing): the ruler's cards */
export const FIELD_NOTES: { level: number; kind: LearnKind }[] = (Object.keys(PROSPECT_LEARN) as LearnKind[])
  .filter(k => PROSPECT_LEARN[k] > 1).map(k => ({ level: PROSPECT_LEARN[k], kind: k })).sort((a, b) => a.level - b.level)

/** the big milestones that carry a teacher line (Alex RULED 12-07) */
export const TEACHER_MILESTONES = [25, 50, 75, 100] as const
/** who says the milestone lines (Magii RULED 12-08: the Prospecting teacher is OTTO). Delivered as a TEXT through Morel (M501 s6,
 *  morel-ping.ts › morelMessage); Otto is not staged in person (in-person staging unruled). */
export const TEACHER = 'Otto'
/** SIGNED, word for word (athernyx CANON/game/shimmer-lines-batch-2026-12-08a.md § B, all MAIN; signed-lines-m501.test diffs it) */
export const TEACHER_LINE: Partial<Record<(typeof TEACHER_MILESTONES)[number], string>> = {
  25: "Ha! Twenty-five already. You're hitting it square now, Keeper.",
  50: 'Fifty. Ha! You listen to the stone before you hit it now.',
  75: 'Seventy-five. I went looking for something to fix in your swing and came up empty.',
  100: 'A hundred. Ha! Empty hands, I said, the day we met. Look at them now.',
}
/** the teacher lines due on the way from `from` to `to` (only the ones written) */
export function teacherLinesBetween(from: number, to: number, lines = TEACHER_LINE): string[] {
  return TEACHER_MILESTONES.filter(m => m > from && m <= to).map(m => lines[m]).filter((s): s is string => !!s)
}

/** SIGNED, word for word (batch 12-08a § A, all MAIN; signed-lines-m501.test diffs it) */
export const LEARN_TEXT = {
  /** the ask before working an unidentified node (the node-ask panel) */
  unknownAsk: "You don't know this one yet, so it would drain a lot of mana and might give nothing. Learn more Prospecting first.",
  /** the line when an unidentified node breaks */
  unknownBroke: 'It broke apart. You found nothing.',
  /** the toast on reaching a level that teaches something */
  learned: (names: string[]) => `Prospecting: you can now find ${names.join(', ')}.`,
  /** the field note card's sub-line on the ruler (lit) */
  noteLabel: 'Field note',
} as const
