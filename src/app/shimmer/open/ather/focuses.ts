// BLADES + SPIKES IN THE OPEN WORLD (BETA M17, Alex 11-18). The gathering FOCUSES (canon game/shimmer-skilling.md: channeling
// focuses, not implements; design-briefs/shimmer-gathering-focuses.md: the tier IS the material) get the way rinsticks.ts gave
// rinning its ladder. Names, recipes, durability, xpBonus = the engine's (engine/tools.ts › TOOL_DEFS), untouched.
//
// ★ WHAT A TIER DOES (M136, Alex 11-24; it replaced the double-mana penalty): a RUNG. The worn starter and the first crafted tier
//   are rung 1 (the first crafted tier only adds its xpBonus), the second rung 2, the third rung 3. gather-dials.ts says what a
//   node takes at each rung: a struggle one rung low, out of reach on regen alone two low. Plus the focus's xpBonus.
// ★ PERMANENT (M133, Alex 11-24): a focus is made once and never wears or breaks. `usesRemaining` stays in the save record
//   (the old voxel engine shares the type) but nothing in the open world counts it down or reads it.
// ★ WHICH BENCH: RULED-AFK 11-18 (Magii, athernyx 5626aaf, "a focus binds where its material is worked"): blades at the
//   CARPENTRY bench, spikes at the STONEMASON bench (the Stonery). One constant, BENCH.
import { TOOL_DEFS, type EquippedTool, type EquippedTools } from '../../engine/tools'
import { countOf, take, type Inv } from '../shared/inventory'
import { roomStore, type Works, type RoomKind } from './rooms'
import { edgeRung, edgeXp } from './edges'

export type FocusSkill = 'forestry' | 'prospecting'
export const FOCUSES: Record<FocusSkill, readonly string[]> = {
  forestry: ['goldwood_blade', 'shimmeroak_blade', 'starwillow_blade'],
  prospecting: ['goldwood_spike', 'shimmeroak_spike', 'starwillow_spike'],
}
/** PROPOSAL pending Magii (CANON_GAPS 11-18): which room's bench makes each family */
// RULED-AFK 11-18 (Magii, athernyx 5626aaf): a focus binds where its material is worked. ⚠ The Stonery is drawn up, not
// buildable yet (rooms.ts open:false): until it opens, no keeper can make a spike.
// ★ M185 s1 (RULED athernyx c73ab4e): the spike's SHAFT is wood now (Goldwood / Shimmeroak / Starwillow), so it is made at the
// CARPENTER beside the pruner; the metal tip (M134) will be the smith's.
export const BENCH: Record<FocusSkill, RoomKind> = { forestry: 'carpentry', prospecting: 'carpentry' }

const crafted = (t: EquippedTool | undefined) => !!t && !TOOL_DEFS[t.toolId]?.basic
const isSpike = (t: EquippedTool | undefined) => !!t && TOOL_DEFS[t.toolId]?.skillId === 'prospecting'
/** the focus's rung on the gather ladder (gather-dials.ts). Pruners: worn 1, then 1 / 2 / 3 (the first crafted tier only pays
 *  more XP). ★ SPIKES (M185 s1, Alex 11-26): every crafted spike is one rung over the worn one: worn 1, Goldwood 2, Shimmeroak 3,
 *  Starwillow 4, so the worn spike stays the weakest and the Goldwood spike is the one that opens Aqual + Dinloid. */
export const rungOf = (t: EquippedTool | undefined) => (crafted(t) ? Math.max(1, TOOL_DEFS[t!.toolId]?.tier ?? 1) + (isSpike(t) ? 1 : 0) + edgeRung(t) : 1)   // M134 s1: a fitted edge / tip of any metal = one rung more
/** the highest node tier this focus works at the node's own mana. Trees: rung 1 opens tiers 1 and 2, each rung after one more.
 *  Crystals (M185): a node's tier IS its need, so a spike reaches its rung. */
export const reachOf = (t: EquippedTool | undefined) => rungOf(t) + (isSpike(t) ? 0 : 1)
/** the extra XP the focus's xpBonus adds on top of the node's own (the node's XP lands in pruneCommit / mineCommit) */
export const bonusXp = (t: EquippedTool | undefined, xp: number) => Math.round(xp * edgeXp(t)) - xp   // M134 s1: a fitted edge pays its metal's (best) XP
export const focusName = (t: EquippedTool | undefined, skill: FocusSkill) => (t ? TOOL_DEFS[t.toolId]?.name ?? '' : skill === 'forestry' ? 'Worn Pruner' : 'Worn Spike')

/** M133: why the bench will not make tool `id` while `cur` is in hand (tools are permanent, so a lower tier or the same one again
 *  buys nothing); null = make it. Shared by the Rinnshop (rinsticks.ts). Words: placeholder, for @lark. */
export function ownedWhy(cur: EquippedTool | undefined, id: string): string | null {
  if (!crafted(cur)) return null
  const have = TOOL_DEFS[cur!.toolId], want = TOOL_DEFS[id]
  if (!have || !want || want.tier > have.tier) return null
  return want.tier === have.tier ? `You already have the ${have.name}.` : `Your ${have.name} is better.`
}

// ★ M354 (Alex 12-01): the skill's LEVEL unlocks crafting each tier: 5 = Goldwood, 10 = Shimmeroak, 20 = Starwillow. The gate is
//   the focus's OWN skill (a pruner reads Forestry, a spike Prospecting). Keyed by the engine's tier, so both ladders share it.
export const TIER_LEVEL: Readonly<Record<number, number>> = { 1: 5, 2: 10, 3: 20 }
/** ★ M354 s2 (Alex 12-01: "yes gate rinsticks by Rinning level"; canon game/shimmer-skilling.md names no rinstick levels, so Jin's
 *  default): the RINNSHOP's ladder by RINNING level. The Basic Rinstick (the engine's tier 1) is open; Glowfin 5, Moonkoi 10.
 *  By id, not by tier: the rinstick tiers sit one over the focuses' (basic 1 / glowfin 2 / moonkoi 3), so TIER_LEVEL would ask 5/10/20. */
export const RIN_LEVEL: Readonly<Record<string, number>> = { glowfin_rinstick: 5, moonkoi_rinstick: 10 }
/** the skill level a keeper needs to make tool `id` (0 = no gate) */
export const levelNeed = (id: string) => (TOOL_DEFS[id]?.skillId === 'rinning' ? RIN_LEVEL[id] ?? 0 : TIER_LEVEL[TOOL_DEFS[id]?.tier ?? 0] ?? 0)
export const SKILL_LABEL: Record<FocusSkill | 'rinning', string> = { forestry: 'Forestry', prospecting: 'Prospecting', rinning: 'Rinning' }
/** M354: the locked line when `level` is short of tool `id`'s gate, else null. Text = lark batch 12-01c MAIN `Opens at {skill} {level}`
 *  (athernyx bc6769e, UNSIGNED; focuses.test reads it off the canon file). */
export function levelWhy(id: string, level: number): string | null {
  const need = levelNeed(id), skill = TOOL_DEFS[id]?.skillId as FocusSkill | 'rinning'
  return level >= need ? null : `Opens at ${SKILL_LABEL[skill] ?? skill} ${need}`
}

export type Make = { ok: true; works: Works; inv: Inv; tools: EquippedTools } | { ok: false; why: string }
/** Make + equip a focus at its bench: inputs from the room's store first, then the bag (like makeRinstick). Refused,
 *  spending nothing, at or below the tier in hand (ownedWhy), or below the tier's skill level (`level` = the focus's skill, M354). */
export function makeFocus(w: Works, roomId: string, inv: Inv, tools: EquippedTools, id: string, level: number): Make {
  const def = TOOL_DEFS[id], r = w.rooms.find(x => x.id === roomId)
  const skill = def?.skillId as FocusSkill
  if (!def || def.basic || !(skill in FOCUSES) || !FOCUSES[skill].includes(id) || !r || r.kind !== BENCH[skill]) return { ok: false, why: '' }
  const cur = tools[skill]
  const owned = ownedWhy(cur, id)
  if (owned) return { ok: false, why: owned }
  const locked = levelWhy(id, level)   // M354: the skill level unlocks the tier (spend path; the greyed Make is only a display)
  if (locked) return { ok: false, why: locked }
  let stacks = roomStore(r).stacks.map(s => ({ ...s })), bag: Inv | null = inv
  for (const c of def.recipe) {
    const inStore = stacks.reduce((a, s) => a + (s.id === c.itemId ? s.n : 0), 0)
    if (inStore + countOf(inv, c.itemId) < c.count) return { ok: false, why: `Needs ${c.count} ${c.itemId.replace(/_/g, ' ')}.` }
    let need = c.count
    for (const s of stacks) if (need > 0 && s.id === c.itemId) { const t = Math.min(need, s.n); s.n -= t; need -= t }
    stacks = stacks.filter(s => s.n > 0)
    if (need > 0) { bag = bag && take(bag, c.itemId, need); if (!bag) return { ok: false, why: '' } }
  }
  const fresh: EquippedTool = { toolId: id, usesRemaining: def.durability, speedBonus: def.speedBonus, xpBonus: def.xpBonus }
  return { ok: true, works: { ...w, rooms: w.rooms.map(x => (x.id === roomId ? { ...x, store: stacks } : x)) }, inv: bag!, tools: { ...tools, [skill]: fresh } }
}
