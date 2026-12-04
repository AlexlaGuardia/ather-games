// THE SMITHY'S EDGES AND TIPS (BETA M134 s1, Alex 11-24 + 11-26; RULED athernyx 4d65536). Pure.
// On the TOP pruner (Starwillow Pruner) the keeper fits an EDGE, on the top spike (Starwillow Spike) a TIP, of a metal:
//   Venium (purple ring) = faster + the best XP · Eurleen (gold ring) = lasts longer, a little less mana, the same best XP.
// ★ Canon: an edge is a swappable FITTING the mana runs along, never a sharpened blade. Venium + Eurleen are the Ather's MANA-GROWN
//   metals (M223, RULED athernyx e3c310e: grown out of crystal, not ore), mined from seams (prospecting.ts METAL_KINDS), never bought.
// ★ What an edge of ANY metal does: one rung up (focuses.ts › rungOf), so the Starwillow Pruner reaches Tensacia's rung (4) and the
//   spike its equal (5). Tensacia itself is not in the game yet (M135 / M137).
// ★ ONLY THE EDGE WEARS (M133: tools are permanent). One finished node = one use. Below WARN_FRAC of its uses it warns; at 0 it
//   BREAKS AWAY: gone, a new one must be fitted; the tool and its tier stay. Each metal keeps its OWN wear (`left` per metal):
//   fitting a metal whose edge still has wear puts that one back (no metal spent); a broken or never-made one costs FIT_METAL.
// ★ The SPIKE's own ladder was 'to be set': our call (Jin, 11-27) = the pruner's numbers, mirrored.
// Numbers are placeholders to feel (🟨, Alex's queue). Words below = plain labels for @lark.
// The record rides on the tool's own save (open.tools.v1 › EquippedTool.edge), so no new key.
//
// s2 (Alex 11-24, this file): REPAIR before 0 (metal cost scales with the wear used, REPAIR_MAX at most: cheaper than a new edge
//   so mending early pays), REPAIR ALL (repairAllPlan: the total shown FIRST, then repairAll charges it whole or not at all), at 0
//   there is nothing to repair (it broke away; refit). SWAPS = fitEdge: the other metal's kept edge goes on free, else a new one for
//   FIT_METAL; the edge taken off keeps its wear. Metal itself is bought in bulk at the Nyx supplier (business/suppliers.ts).
import { TOOL_DEFS, type EquippedTool, type EquippedTools } from '../../engine/tools'
import type { GatherDial } from './gather-dials'
import { countOf, take, type Inv } from '../shared/inventory'

export type EdgeMetal = 'venium' | 'eurleen'
export const EDGE_METALS: readonly EdgeMetal[] = ['venium', 'eurleen']
/** `max` (M417): a kept edge's full uses, fixed when it was made (skill milestones at that moment); absent = the metal's base uses */
export type EdgeState = { on: EdgeMetal | null; left: Partial<Record<EdgeMetal, number>>; max?: Partial<Record<EdgeMetal, number>> }
export type EdgedTool = EquippedTool & { edge?: EdgeState }

/** per metal: uses, how much faster the mana runs (drain ×), how much of the mana it takes (×), the XP multiplier */
export const EDGE: Readonly<Record<EdgeMetal, { name: string; uses: number; speed: number; mana: number; xp: number }>> = {
  venium:  { name: 'Venium',  uses: 30, speed: 1.5, mana: 1,    xp: 1.5 },
  eurleen: { name: 'Eurleen', uses: 50, speed: 1,   mana: 0.85, xp: 1.5 },
}
/** metal pieces one new edge takes */
export const FIT_METAL = 3
/** warn when this share of an edge's uses (or less) is left */
export const WARN_FRAC = 0.2
export const warnAt = (m: EdgeMetal, max: number = EDGE[m].uses) => Math.ceil(max * WARN_FRAC)
/** the tools an edge fits: the top tier of each focus family. The KEY is also the keeper's skill that tool works (M417):
 *  the pruner = Forestry, the spike = Prospecting (the mining skill; gather-dials.ts › NODE_SKILL). */
export const EDGE_TOOLS = { forestry: 'starwillow_blade', prospecting: 'starwillow_spike' } as const
export type EdgeFamily = keyof typeof EDGE_TOOLS

// ── M417 EDGE DURABILITY MILESTONES (Alex 12-04; numbers = hub's default, Alex tunes HERE, the one table) ──
// A new edge made while the keeper's skill for that tool (Forestry for the pruner, Prospecting for the spike) has reached a
// milestone gets that many more uses. Fixed when it is FITTED (made): an edge already kept keeps its number; levelling later
// raises the next new one. Repair brings a kept edge back to its own number.
export const EDGE_MILESTONES: readonly { level: number; bonus: number }[] = [
  { level: 10, bonus: 0.1 }, { level: 20, bonus: 0.1 }, { level: 30, bonus: 0.1 }, { level: 40, bonus: 0.1 }, { level: 50, bonus: 0.1 },
]
/** the extra share of uses a new edge gets at `level` (0 below the first milestone; +50% at 50 and beyond) */
export const edgeBonus = (level: number): number => {
  const lv = Number.isNaN(level) ? 0 : level
  return EDGE_MILESTONES.reduce((b, s) => (lv >= s.level ? b + s.bonus : b), 0)
}
/** a new `m` edge's full uses at `level` of its tool's skill, e.g. Venium 30 -> 33 at 10 */
export const edgeMaxAt = (m: EdgeMetal, level: number): number => Math.round(EDGE[m].uses * (1 + edgeBonus(level)))
/** the most any edge of `m` can hold (every milestone) */
export const edgeCap = (m: EdgeMetal): number => edgeMaxAt(m, Infinity)
/** the next milestone above `level` (null = all reached) */
export const nextMilestone = (level: number): { level: number; bonus: number } | null => {
  const lv = Number.isNaN(level) ? 0 : level, n = EDGE_MILESTONES.find(s => lv < s.level)
  return n ? { level: n.level, bonus: edgeBonus(n.level) } : null
}

export const canTakeEdge = (t: EquippedTool | undefined): boolean => !!t && (Object.values(EDGE_TOOLS) as string[]).includes(t.toolId)
/** the metal on the tool now (null = no edge) */
export function edgeOn(t: EquippedTool | undefined): EdgeMetal | null {
  const e = (t as EdgedTool | undefined)?.edge
  if (!canTakeEdge(t) || !e || !e.on || !EDGE[e.on]) return null
  return (e.left[e.on] ?? 0) > 0 ? e.on : null
}
export const edgeLeft = (t: EquippedTool | undefined, m: EdgeMetal) => Math.max(0, (t as EdgedTool | undefined)?.edge?.left[m] ?? 0)
/** M417: the kept `m` edge's full uses (its own number; the base uses when it has none, e.g. an edge made before M417) */
export const edgeUses = (t: EquippedTool | undefined, m: EdgeMetal): number => maxOf((t as EdgedTool | undefined)?.edge, m)
const maxOf = (e: EdgeState | undefined, m: EdgeMetal): number => {
  const n = e?.max?.[m]
  return typeof n === 'number' && Number.isFinite(n) ? Math.min(edgeCap(m), Math.max(EDGE[m].uses, Math.floor(n))) : EDGE[m].uses
}
/** the state with `m`'s own number dropped (it broke away: the next one is made fresh) */
const dropMax = (max: EdgeState['max'], m: EdgeMetal): EdgeState['max'] => {
  if (!max || !(m in max)) return max
  const n = { ...max }; delete n[m]; return Object.keys(n).length ? n : undefined
}
const withMax = (e: EdgeState, max: EdgeState['max']): EdgeState => (max && Object.keys(max).length ? { ...e, max } : { on: e.on, left: e.left })

/** a save's edge, cleaned (unknown metals, bad numbers dropped; a fitted metal with nothing left is off) */
export function adoptEdge(v: unknown): EdgeState | undefined {
  if (!v || typeof v !== 'object') return undefined
  const o = v as { on?: unknown; left?: unknown; max?: unknown }, left: Partial<Record<EdgeMetal, number>> = {}, max: Partial<Record<EdgeMetal, number>> = {}
  if (o.left && typeof o.left === 'object') for (const m of EDGE_METALS) {
    const n = (o.left as Record<string, unknown>)[m]
    if (!(typeof n === 'number' && Number.isFinite(n) && n > 0)) continue
    const mx = o.max && typeof o.max === 'object' ? (o.max as Record<string, unknown>)[m] : undefined
    const full = maxOf({ on: null, left: {}, max: typeof mx === 'number' ? { [m]: mx } : undefined }, m)
    if (full > EDGE[m].uses) max[m] = full
    left[m] = Math.min(full, Math.floor(n))
  }
  const on = typeof o.on === 'string' && (EDGE_METALS as string[]).includes(o.on) && (left[o.on as EdgeMetal] ?? 0) > 0 ? o.on as EdgeMetal : null
  if (!on && !Object.keys(left).length) return undefined
  return withMax({ on, left }, max)
}

export type Fit = { ok: true; tool: EdgedTool; inv: Inv; spent: number } | { ok: false; why: string }
/** Fit `metal` on the tool. Its own kept edge (wear left) goes back on for nothing; else a new edge takes FIT_METAL from the bag.
 *  M417: a NEW edge's uses = edgeMaxAt(metal, `level`), `level` = the keeper's skill for this tool (EDGE_TOOLS key). */
export function fitEdge(t: EquippedTool | undefined, metal: EdgeMetal, inv: Inv, level = 0): Fit {
  if (!t || !canTakeEdge(t)) return { ok: false, why: 'Only a Starwillow Pruner or Starwillow Spike takes an edge.' }
  const cur = adoptEdge((t as EdgedTool).edge) ?? { on: null, left: {} }
  if (cur.on === metal) return { ok: false, why: `The ${EDGE[metal].name} edge is already on.` }
  if ((cur.left[metal] ?? 0) > 0) return { ok: true, tool: { ...t, edge: { ...cur, on: metal } }, inv, spent: 0 }
  if (countOf(inv, metal) < FIT_METAL) return { ok: false, why: `Needs ${FIT_METAL} ${EDGE[metal].name}.` }
  const bag = take(inv, metal, FIT_METAL)
  if (!bag) return { ok: false, why: `Needs ${FIT_METAL} ${EDGE[metal].name}.` }
  const full = edgeMaxAt(metal, level), max = dropMax(cur.max, metal)
  return { ok: true, tool: { ...t, edge: withMax({ on: metal, left: { ...cur.left, [metal]: full } }, full > EDGE[metal].uses ? { ...max, [metal]: full } : max) }, inv: bag, spent: FIT_METAL }
}

export type Wear = { tool: EdgedTool; event: 'none' | 'worn' | 'warn' | 'broke'; metal: EdgeMetal | null; left: number }
/** One finished node: the fitted edge loses a use (the tool itself never). At 0 the edge breaks away. */
export function wearEdge(t: EquippedTool): Wear {
  const m = edgeOn(t)
  if (!m) return { tool: t, event: 'none', metal: null, left: 0 }
  const e = (t as EdgedTool).edge!, n = (e.left[m] ?? 0) - 1
  if (n <= 0) {
    const left = { ...e.left }; delete left[m]
    return { tool: { ...t, edge: withMax({ on: null, left }, dropMax(e.max, m)) }, event: 'broke', metal: m, left: 0 }
  }
  return { tool: { ...t, edge: withMax({ on: m, left: { ...e.left, [m]: n } }, e.max) }, event: n <= warnAt(m, maxOf(e, m)) ? 'warn' : 'worn', metal: m, left: n }
}

/** the node's dial with the fitted edge: Venium runs the mana faster (same total), Eurleen takes a little less */
export function edgeDial<D extends GatherDial>(d: D, t: EquippedTool | undefined): D {
  const m = edgeOn(t)
  if (!m) return d
  const e = EDGE[m]
  return { ...d, drain: d.drain * e.speed, mana: d.mana * e.mana, low: [d.low[0] * e.mana, d.low[1] * e.mana] as const }
}
/** the rung an edge adds (any metal) */
export const edgeRung = (t: EquippedTool | undefined) => (edgeOn(t) ? 1 : 0)
/** the XP multiplier with the edge on (else the tool's own) */
export const edgeXp = (t: EquippedTool | undefined) => { const m = edgeOn(t); return m ? EDGE[m].xp : t?.xpBonus ?? 1 }
/** M417: how long the wear warning / break stays up as a centre toast (the prompt stack), ms */
export const EDGE_CALL_MS = 4500
/** words (placeholders, @lark) */
export const EDGE_TEXT = {
  warn: (m: EdgeMetal, n: number) => `Your ${EDGE[m].name} edge is wearing thin: ${n} ${n === 1 ? 'use' : 'uses'} left.`,
  broke: (m: EdgeMetal) => `Your ${EDGE[m].name} edge broke away. Fit a new one at the Smith Pad.`,
  fitted: (m: EdgeMetal) => `${EDGE[m].name} edge fitted.`,
  /** M417 (placeholder, @lark): the Edges tab's milestone line for one tool's skill, e.g. 'Forestry 12: new edges last 10% longer. Next: 20% at 20.' */
  milestone: (skill: string, level: number) => {
    const b = Math.round(edgeBonus(level) * 100), n = nextMilestone(level)
    const now = b > 0 ? `${skill} ${level}: new edges last ${b}% longer.` : `${skill} ${level}: new edges last their usual uses.`
    return n ? `${now} Next: ${Math.round(n.bonus * 100)}% at ${n.level}.` : now
  },
}
// ── s2: REPAIR + REPAIR ALL ──
/** the most metal one repair takes (a nearly-broken edge); a new edge is FIT_METAL, so repairing before 0 is always cheaper */
export const REPAIR_MAX = FIT_METAL - 1
/** metal to bring `metal`'s edge back to full (`max`, its own number) from `left` uses: ceil(REPAIR_MAX x the share worn).
 *  Full or broken (0) = 0. */
export function repairCost(metal: EdgeMetal, left: number, max: number = EDGE[metal].uses): number {
  const u = max, l = Math.floor(left)
  if (!(l > 0) || l >= u) return 0
  return Math.ceil(REPAIR_MAX * (u - l) / u)
}
export type Repair = { ok: true; tool: EdgedTool; inv: Inv; spent: number } | { ok: false; why: string }
/** Mend one kept edge (fitted or not) of `metal` to full, paying its own metal. Nothing left = it broke away: refit, not repair. */
export function repairEdge(t: EquippedTool | undefined, metal: EdgeMetal, inv: Inv): Repair {
  if (!t || !canTakeEdge(t)) return { ok: false, why: 'Only a Starwillow Pruner or Starwillow Spike takes an edge.' }
  const cur = adoptEdge((t as EdgedTool).edge), left = cur?.left[metal] ?? 0
  if (!cur || left <= 0) return { ok: false, why: `No ${EDGE[metal].name} edge to repair. Fit a new one.` }
  const full = maxOf(cur, metal), cost = repairCost(metal, left, full)
  if (!cost) return { ok: false, why: `The ${EDGE[metal].name} edge is whole.` }
  const bag = countOf(inv, metal) >= cost ? take(inv, metal, cost) : null
  if (!bag) return { ok: false, why: `Needs ${cost} ${EDGE[metal].name}.` }
  return { ok: true, tool: { ...t, edge: { ...cur, left: { ...cur.left, [metal]: full } } }, inv: bag, spent: cost }
}
export type RepairLine = { fam: EdgeFamily; metal: EdgeMetal; left: number; cost: number }
export type RepairPlan = { lines: RepairLine[]; total: Partial<Record<EdgeMetal, number>>; short: Partial<Record<EdgeMetal, number>> }
/** what REPAIR ALL would mend and cost, every worn kept edge on both tools; `short` = metal missing from the bag (empty = can pay) */
export function repairAllPlan(tools: EquippedTools, inv: Inv): RepairPlan {
  const lines: RepairLine[] = [], total: Partial<Record<EdgeMetal, number>> = {}, short: Partial<Record<EdgeMetal, number>> = {}
  for (const fam of Object.keys(EDGE_TOOLS) as EdgeFamily[]) {
    const t = tools[fam]
    if (!canTakeEdge(t)) continue
    const e = adoptEdge((t as EdgedTool).edge)
    for (const metal of EDGE_METALS) {
      const left = e?.left[metal] ?? 0, cost = repairCost(metal, left, maxOf(e, metal))
      if (cost) { lines.push({ fam, metal, left, cost }); total[metal] = (total[metal] ?? 0) + cost }
    }
  }
  for (const m of EDGE_METALS) { const need = total[m] ?? 0, have = countOf(inv, m); if (need > have) short[m] = need - have }
  return { lines, total, short }
}
/** the plan's cost in words, e.g. "2 Venium + 1 Eurleen" (placeholder, @lark) */
export const costText = (total: Partial<Record<EdgeMetal, number>>) => EDGE_METALS.filter(m => total[m]).map(m => `${total[m]} ${EDGE[m].name}`).join(' + ')
export type RepairAll = { ok: true; tools: EquippedTools; inv: Inv; total: Partial<Record<EdgeMetal, number>>; mended: number } | { ok: false; why: string }
/** REPAIR ALL, after the keeper saw repairAllPlan's total: every worn edge to full, the whole cost or nothing changes */
export function repairAll(tools: EquippedTools, inv: Inv): RepairAll {
  const plan = repairAllPlan(tools, inv)
  if (!plan.lines.length) return { ok: false, why: 'Nothing to repair.' }
  if (Object.keys(plan.short).length) return { ok: false, why: `Needs ${costText(plan.total)}.` }
  let bag = inv; const next: EquippedTools = { ...tools }
  for (const l of plan.lines) {
    const r = repairEdge(next[l.fam], l.metal, bag)
    if (!r.ok) return { ok: false, why: r.why }
    next[l.fam] = r.tool; bag = r.inv
  }
  return { ok: true, tools: next, inv: bag, total: plan.total, mended: plan.lines.length }
}
export const REPAIR_TEXT = {
  repaired: (m: EdgeMetal) => `${EDGE[m].name} edge repaired.`,
  all: (n: number, total: Partial<Record<EdgeMetal, number>>) => `${n} ${n === 1 ? 'edge' : 'edges'} repaired for ${costText(total)}.`,
}
export const isTopTool = (id: string) => !!TOOL_DEFS[id] && (Object.values(EDGE_TOOLS) as string[]).includes(id)
