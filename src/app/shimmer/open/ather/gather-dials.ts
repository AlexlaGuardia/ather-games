// EVERY DIAL OF GATHERING (BETA M136, Alex 11-24: mana per second). Pure. The node sets the DRAIN, the focus sets the TIME.
//   A focus has a RUNG (focuses.ts › rungOf): worn = 1, the first crafted tier = 1 too (it only pays more XP), then 2, then 3.
//   Rung >= need: the node's own `mana` (a better focus than needed: ×BETTER per rung over, so quicker, never dearer).
//   One rung low: low[0]. Two low: low[1], more than the pool + all the regen of one cycle, so regen alone never finishes it.
// ★ THE RESET TIMER RUNS FROM THE FIRST TOUCH (channel.ts). Trees carry canon's prune cooldowns (shimmer-skilling.md › Node
//   Respawn: 3 / 8 / 15 / 30 min, the ones M136's numbers were agreed on). world/resources.ts' shorter 2 / 5 / 9 / 15 are the
//   voxel world's. At 9 min a Starwillow one rung low (300) could not be finished on the pool + regen (~296).
// Crystals mirror the trees; canon's respawns 2 / 10 / 20 / 45 min. Ather's two-low is higher because its cycle is longer.
import { ECON } from '../shared/vitals-economy'

export interface GatherDial { need: 1 | 2 | 3 | 4; drain: number; mana: number; low: readonly [number, number]; respawnMs: number }
const min = (m: number) => m * 60_000
export const TREE_DIAL = {
  goldwood:   { need: 1, drain: 2,  mana: 5,  low: [300, 900], respawnMs: min(3) },
  shimmeroak: { need: 1, drain: 3,  mana: 10, low: [300, 900], respawnMs: min(8) },
  starwillow: { need: 2, drain: 8,  mana: 20, low: [300, 900], respawnMs: min(15) },
  dawnwood:   { need: 3, drain: 10, mana: 30, low: [300, 900], respawnMs: min(30) },
  // M135 s1: Tensacia, rung 4 = the Starwillow Pruner with a Smithy edge (M134). M136's agreed 12/s 42 mana; one rung short (the bare
  // Starwillow) = 300, slow, doable; two short = past one cycle's pool + regen. Reset 45 min (Jin's, mirrors the Ather crystal) so
  // two-low is 1400, like that crystal's. A PLACED Tensacia (World Builder node) uses the piece's own wait instead.
  tensacia:   { need: 4, drain: 12, mana: 42, low: [300, 1400], respawnMs: min(45) },
} as const satisfies Record<string, GatherDial>
/** by crystal tier (prospecting.ts › TIER, canon's grade: XP, reset, dewls): [0] unused · raw · Aqual + Dinloid · pure · ather.
 *  The two high gems have their own dial (HIGH_GEM_DIAL) at the same grade: prospecting.ts › crystalDial picks.
 *  ★ M185 s1 (Alex 11-26, RULED c73ab4e): a node's NEED is the spike rung that works it at its own mana, and a spike's rung is
 *  one over the pruner's (focuses.ts): worn 1 (raw only; Aqual / Dinloid one low = SLOW, so the worn spike stays the weakest),
 *  Goldwood 2 (Aqual / Dinloid at their own mana; Fuli / Rhyloid one low = SLOW and dear: 300 mana, 60 s), Shimmeroak 3 (all
 *  four gems + pure), Starwillow 4 (ather). Two rungs low is past one cycle's pool + regen everywhere = TOO WEAK. */
export const CRYSTAL_DIAL: readonly GatherDial[] = [
  { need: 1, drain: 2,  mana: 7,  low: [300, 900],  respawnMs: 0 },
  { need: 1, drain: 2,  mana: 7,  low: [300, 900],  respawnMs: min(2) },
  { need: 2, drain: 3,  mana: 12, low: [90, 900],   respawnMs: min(10) },
  { need: 3, drain: 8,  mana: 24, low: [300, 900],  respawnMs: min(20) },
  { need: 4, drain: 10, mana: 36, low: [300, 1400], respawnMs: min(45) },
]
/** Fuli + Rhyloid (+ the hidden one, which may be either): the same grade as Aqual / Dinloid (canon's XP + reset), the next spike */
export const HIGH_GEM_DIAL: GatherDial = { need: 3, drain: 5, mana: 18, low: [300, 900], respawnMs: min(10) }
/** M185 s2: MANA SEEPS (prospecting.ts › SEEPS), canon's lowest grade. Small + medium take any spike (the worn one too, like raw);
 *  large wants the Goldwood (one rung low = SLOW, 120 mana: inside one cycle's pool + regen, so a worn spike still finishes it).
 *  Resets grow with the leak. Placeholder numbers (Jin's, 11-26). */
export const SEEP_DIAL = {
  seep_s: { need: 1, drain: 2, mana: 6,  low: [300, 900], respawnMs: min(2) },
  seep_m: { need: 1, drain: 2, mana: 10, low: [300, 900], respawnMs: min(5) },
  seep_l: { need: 2, drain: 3, mana: 16, low: [120, 900], respawnMs: min(10) },
} as const satisfies Record<string, GatherDial>
/** M185 s3: STONE (prospecting.ts › stoneChain), canon's lowest grade: any spike, cheap, quick back. Placeholder numbers (Jin's). */
export const STONE_DIAL: GatherDial = { need: 1, drain: 2, mana: 5, low: [300, 900], respawnMs: min(2) }
/** M223: VENIUM + EURLEEN seams (prospecting.ts METAL_KINDS): the Starwillow spike's rung (4), the Ather Crystal's numbers and its
 *  45 min reset (canon's top grade); one rung low = SLOW + dear, inside a cycle. Placeholder numbers (Jin's, 11-27). */
export const METAL_DIAL: GatherDial = { need: 4, drain: 10, mana: 36, low: [300, 1400], respawnMs: min(45) }
export const BETTER = 0.85
/** stay this close (m) to the node or it lets go: a little past the reach that started it */
export const HOLD_RANGE = 13
/** the beat of the light and the knock while a node is worked (ms between pulses, after each lands) */
export const PULSE_GAP_MS = 350

/** the whole mana this node takes with a focus of `rung` */
export const manaNeed = (d: GatherDial, rung: number): number => {
  const short = d.need - rung
  return short <= 0 ? d.mana * Math.pow(BETTER, -short) : d.low[Math.min(short, 2) - 1]
}
// ── M353 SKILLS PAY (Alex 12-01): each level of a node's own skill takes 0.15% off its mana, up to level 100 (15% off at the
//   cap; past 100 no more). Trees are Forestry's, every crystal kind (gems, seeps, stone, metal seams) Prospecting's: the two
//   node kinds channel.ts works. The whole node's mana shrinks (own and one/two-rungs-low alike); the drain does not, so it is
//   quicker too. Nodes do not SHOW it (M352 reads skillManaMult for the nametag's efficiency colour).
export const SKILL_CUT_PER_LEVEL = 0.0015
export const SKILL_CUT_CAP = 100
/** the share of a node's mana a keeper at `level` of its skill pays: 1 at level 0, 0.85 at 100 and beyond */
export const skillManaMult = (level: number): number => 1 - SKILL_CUT_PER_LEVEL * (Number.isFinite(level) ? Math.min(Math.max(0, level), SKILL_CUT_CAP) : 0)
/** a mana cost at `level` of its skill */
export const skillManaCost = (base: number, level: number): number => base * skillManaMult(level)
/** which open-world skill pays for which node kind (channel.ts › NodeKind) */
export const NODE_SKILL = { tree: 'forestry', crystal: 'prospecting' } as const
/** the node's dial at `level` of its skill: every mana figure cut, the drain + reset untouched */
export function skillDial<D extends GatherDial>(d: D, level: number): D {
  const m = skillManaMult(level)
  return m === 1 ? d : { ...d, mana: d.mana * m, low: [d.low[0] * m, d.low[1] * m] as const }
}
/** seconds of channelling for the whole node */
export const gatherSecs = (d: GatherDial, rung: number) => manaNeed(d, rung) / d.drain
/** the most mana a keeper can put in over one cycle on a full bar and regen alone (pauses ignored, so it is an upper bound) */
export const cycleBudget = (d: GatherDial, pool = 100) => pool + ECON.manaRegen * (d.respawnMs / 1000)
