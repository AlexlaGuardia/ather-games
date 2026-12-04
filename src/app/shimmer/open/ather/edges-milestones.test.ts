// Run: npx tsx src/app/shimmer/open/ather/edges-milestones.test.ts   (BETA M417: edge durability milestones)
// +10% uses per 10 levels of the tool's skill (cap +50% at 50) · applied when the edge is FITTED (made) · a kept edge keeps its
// own number (save, swap, repair) · an edge made before M417 stays at the base · warn / break follow the edge's own number.
import { TOOL_DEFS, type EquippedTool } from '../../engine/tools'
import { EDGE, EDGE_MILESTONES, EDGE_TOOLS, edgeBonus, edgeMaxAt, edgeCap, nextMilestone, fitEdge, wearEdge, edgeOn, edgeLeft, edgeUses, adoptEdge, warnAt, repairCost, repairEdge, repairAllPlan, EDGE_TEXT, type EdgedTool } from './edges'
import { NODE_SKILL } from './gather-dials'
import { toolDial } from '../../ui/tool-stage'
import { newInv, give, type Inv } from '../shared/inventory'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const eq = (id: string): EquippedTool => ({ toolId: id, usesRemaining: TOOL_DEFS[id].durability, xpBonus: TOOL_DEFS[id].xpBonus, speedBonus: TOOL_DEFS[id].speedBonus })
const bag = (v = 12, e = 12): Inv => give(give(newInv(0), 'venium', v).inv, 'eurleen', e).inv
const fit = (t: EquippedTool, m: 'venium' | 'eurleen', lv: number, inv = bag()) => { const r = fitEdge(t, m, inv, lv); if (!r.ok) throw new Error(r.why); return r }
const wearN = (t: EquippedTool, n: number) => { let x = t; for (let i = 0; i < n; i++) x = wearEdge(x).tool; return x }

// ── the one table + which skill each tool reads ──
ok(EDGE_MILESTONES.map(s => s.level).join() === '10,20,30,40,50' && EDGE_MILESTONES.every(s => s.bonus === 0.1), 'table: +10% at 10/20/30/40/50')
ok((Object.keys(EDGE_TOOLS) as string[]).sort().join() === [NODE_SKILL.tree, NODE_SKILL.crystal].sort().join(), 'the edge tools key = the node skills (pruner Forestry, spike Prospecting)')
ok(edgeBonus(0) === 0 && edgeBonus(9) === 0 && edgeBonus(10) === 0.1 && Math.abs(edgeBonus(25) - 0.2) < 1e-9 && Math.abs(edgeBonus(50) - 0.5) < 1e-9 && Math.abs(edgeBonus(99) - 0.5) < 1e-9, 'bonus steps, capped at +50%')
ok(edgeBonus(NaN) === 0 && edgeBonus(-5) === 0, 'bad level = no bonus')
ok(edgeMaxAt('venium', 9) === 30 && edgeMaxAt('venium', 10) === 33 && edgeMaxAt('venium', 50) === 45 && edgeCap('venium') === 45, 'Venium 30 / 33 / 45')
ok(edgeMaxAt('eurleen', 9) === 50 && edgeMaxAt('eurleen', 10) === 55 && edgeMaxAt('eurleen', 30) === 65 && edgeCap('eurleen') === 75, 'Eurleen 50 / 55 / 65 / 75')
ok(nextMilestone(0)?.level === 10 && nextMilestone(12)?.level === 20 && Math.abs((nextMilestone(12)?.bonus ?? 0) - 0.2) < 1e-9 && nextMilestone(50) === null, 'next milestone')

// ── the done-check pair: Forestry 9 vs 10 fits Venium -> 30 vs 33 ──
const p9 = fit(eq('starwillow_blade'), 'venium', 9).tool, p10 = fit(eq('starwillow_blade'), 'venium', 10).tool
ok(edgeLeft(p9, 'venium') === 30 && edgeUses(p9, 'venium') === 30 && !(p9 as EdgedTool).edge!.max, 'Forestry 9: Venium 30 / 30, no max stored')
ok(edgeLeft(p10, 'venium') === 33 && edgeUses(p10, 'venium') === 33, 'Forestry 10: Venium 33 / 33')
const s50 = fit(eq('starwillow_spike'), 'eurleen', 50).tool
ok(edgeLeft(s50, 'eurleen') === 75 && edgeOn(s50) === 'eurleen', 'Prospecting 50: Eurleen spike tip 75')

// ── the ring reads the edge's own number ──
ok(toolDial({ forestry: wearN(p10, 3) }, 'forestry').ringPct === 30 / 33, 'the dial ring = left / its own uses')

// ── fixed at fit: a kept edge keeps its number; save / reload keeps it ──
const back = adoptEdge(JSON.parse(JSON.stringify((p10 as EdgedTool).edge)))
ok(back?.left.venium === 33 && back?.max?.venium === 33, 'save / reload keeps 33 / 33')
const old = adoptEdge({ on: 'venium', left: { venium: 30 } })
ok(old?.left.venium === 30 && !old?.max, 'an edge made before M417 keeps 30')
ok(adoptEdge({ on: 'venium', left: { venium: 40 } })?.left.venium === 30, 'no max = clamped to the base (no free uses)')
ok(adoptEdge({ on: 'venium', left: { venium: 99 }, max: { venium: 999 } })?.left.venium === 45, 'a forged max is capped at every milestone')
ok(adoptEdge({ on: 'venium', left: { venium: 10 }, max: { venium: 3 } })?.max === undefined, 'a max below the base = the base')
// swap to Eurleen at a higher level and back: Venium keeps its 33-edge
const sw = fit(fit(p10, 'eurleen', 30).tool, 'venium', 40)
ok(sw.spent === 0 && edgeLeft(sw.tool, 'venium') === 33 && edgeUses(sw.tool, 'venium') === 33 && edgeUses(sw.tool, 'eurleen') === 65, 'swap back: the kept Venium is still 33 (no re-roll), Eurleen 65')

// ── warn / break follow the edge's own number ──
ok(warnAt('venium', 33) === 7 && warnAt('venium') === 6, 'warn at 20% of its own uses')
const w = wearEdge(wearN(p10, 33 - 8))
ok(w.event === 'warn' && w.left === 7, `33-edge warns at 7 (${w.event} ${w.left})`)
const br = wearEdge(wearN(p10, 32))
ok(br.event === 'broke' && edgeOn(br.tool) === null && !(br.tool as EdgedTool).edge?.max?.venium, 'breaks after 33 uses; its number goes with it')
const re = fit(br.tool, 'venium', 0)
ok(edgeLeft(re.tool, 'venium') === 30 && re.spent > 0, 'a new edge after a break is made at the level NOW')

// ── repair: back to its own number, cost scaled on it ──
const worn = wearN(p10, 13)
const r = repairEdge(worn, 'venium', bag())
ok(r.ok && edgeLeft(r.tool, 'venium') === 33 && r.spent === repairCost('venium', 20, 33), 'repair: back to 33')
ok(repairCost('venium', 33, 33) === 0 && repairCost('venium', 30, 33) === 1, 'repair cost on the own number (whole at 33)')
const plan = repairAllPlan({ forestry: worn }, bag())
ok(plan.lines.length === 1 && plan.lines[0].cost === repairCost('venium', 20, 33), 'repair all plans on the own number')

// ── the words (placeholder, @lark) ──
ok(EDGE_TEXT.milestone('Forestry', 12) === 'Forestry 12: new edges last 10% longer. Next: 20% at 20.', EDGE_TEXT.milestone('Forestry', 12))
ok(EDGE_TEXT.milestone('Prospecting', 3) === 'Prospecting 3: new edges last their usual uses. Next: 10% at 10.', EDGE_TEXT.milestone('Prospecting', 3))
ok(EDGE_TEXT.milestone('Forestry', 60) === 'Forestry 60: new edges last 50% longer.', 'all reached: no next')
ok(EDGE.venium.uses === 30 && EDGE.eurleen.uses === 50, 'base uses unchanged')

console.log(`edges-milestones: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
