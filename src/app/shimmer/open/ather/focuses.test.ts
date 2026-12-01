import { existsSync, readFileSync } from 'node:fs'
// Run: npx tsx src/app/shimmer/open/ather/focuses.test.ts
// Blades + spikes (ather/focuses.ts, BETA M17): the engine's ladder at its bench, the rungs (M136; costs per node are channel.test's),
// the xpBonus, the bench's refusals at or below the tier in hand, and that nothing wears (M133).
import { FOCUSES, BENCH, rungOf, reachOf, bonusXp, makeFocus, ownedWhy, focusName, levelNeed, levelWhy, TIER_LEVEL, RIN_LEVEL } from './focuses'
import { makeRinstick, RINSTICKS } from './rinsticks'
import { TOOL_DEFS, ensureBasicTools, makeBasicTool } from '../../engine/tools'
import { freshWorks, type Works, type Room } from './rooms'
import { newInv, give, countOf, OPEN_ITEMS, type Inv } from '../shared/inventory'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const bag = (...xs: [string, number][]) => xs.reduce<Inv>((a, [id, n]) => give(a, id, n).inv, newInv(16))

ok(Object.entries(FOCUSES).every(([s, ids]) => ids.length === 3 && ids.every((id, i) => TOOL_DEFS[id]?.skillId === s && TOOL_DEFS[id].tier === i + 1 && !TOOL_DEFS[id].basic)), 'ladder: not the engine\'s three tiers per family')
ok(Object.values(FOCUSES).flat().every(id => TOOL_DEFS[id].recipe.every(c => !!OPEN_ITEMS[c.itemId])), 'reach: a recipe needs something the open world never gives')
const worn = makeBasicTool('forestry')!, gold = { toolId: 'goldwood_blade', usesRemaining: 50, xpBonus: 1.1 }, star = { toolId: 'starwillow_blade', usesRemaining: 9, xpBonus: 1.35 }
ok(rungOf(worn) === 1 && rungOf(undefined) === 1 && rungOf(gold) === 1 && rungOf(star) === 3, 'rung: worn and Goldwood 1, Starwillow 3 (M136)')
ok(reachOf(worn) === 2 && reachOf(gold) === 2 && reachOf(star) === 4, 'reach: rung 1 works tiers 1 and 2 cleanly, each rung one more (M136)')
// M185 s1 (Alex 11-26): a crafted spike is one rung over the worn one (worn 1, Goldwood 2, Shimmeroak 3, Starwillow 4), and a
// crystal's tier is its need, so a spike reaches its rung: the worn spike stays the weakest
const spk = (id: string) => ({ toolId: id, usesRemaining: 1, xpBonus: TOOL_DEFS[id].xpBonus })
ok(['worn_spike', 'goldwood_spike', 'shimmeroak_spike', 'starwillow_spike'].map(id => rungOf(spk(id))).join() === '1,2,3,4', 'rung: spikes worn 1, Goldwood 2, Shimmeroak 3, Starwillow 4')
ok(['worn_spike', 'goldwood_spike', 'shimmeroak_spike', 'starwillow_spike'].map(id => reachOf(spk(id))).join() === '1,2,3,4', 'reach: a spike reaches its rung')
ok(bonusXp(worn, 40) === 0 && bonusXp(gold, 40) === 4 && bonusXp(star, 40) === 14, 'xp: the bonus is the engine\'s xpBonus')
ok(focusName(undefined, 'prospecting') === 'Worn Spike' && focusName(gold, 'forestry') === 'Goldwood Pruner', 'names')

const carp: Room = { id: 'carpentry-1', kind: 'carpentry', x: 0, z: 0, q: 0, placedAt: 0, doneAt: 0, store: [{ id: 'goldwood_plank', n: 3 }] }
const mason: Room = { id: 'stonemason-1', kind: 'stonemason', x: 9, z: 0, q: 0, placedAt: 0, doneAt: 0, store: [] }
const W: Works = { ...freshWorks(), rooms: [carp, mason] }
const T0 = ensureBasicTools({})
ok(BENCH.forestry === 'carpentry' && BENCH.prospecting === 'carpentry', 'bench: M185 s1 (RULED c73ab4e) the spike shaft is wood, made at the carpenter')
const m = makeFocus(W, carp.id, bag(['goldwood_plank', 4], ['goldwood_bark', 3]), T0, 'goldwood_blade', 99)
ok(m.ok && m.tools.forestry?.toolId === 'goldwood_blade' && m.tools.forestry.usesRemaining === TOOL_DEFS.goldwood_blade.durability, 'make: no fresh Goldwood Blade equipped')
ok(m.ok && countOf(m.inv, 'goldwood_plank') === 2 && countOf(m.inv, 'goldwood_bark') === 0 && !m.works.rooms[0].store?.length, 'make: not store-first (3 planks from the room, 2 from the bag)')
ok(m.ok && m.tools.prospecting?.toolId === T0.prospecting?.toolId, 'make: a blade touched the spike slot')
ok(!makeFocus(W, mason.id, bag(['goldwood_plank', 9], ['goldwood_bark', 9]), T0, 'goldwood_blade', 99).ok, 'bench: a blade made at the Stonery')
ok(!makeFocus(W, carp.id, bag(['goldwood_plank', 1]), T0, 'goldwood_blade', 99).ok, 'make: short inputs not refused')
ok(!makeFocus(W, mason.id, bag(['goldwood_plank', 9], ['raw_mana_shard', 9]), T0, 'goldwood_spike', 99).ok, 'bench: a spike made at the Stonery (M185: the carpenter now)')
const s = makeFocus(W, carp.id, bag(['goldwood_plank', 4], ['raw_mana_shard', 6]), T0, 'goldwood_spike', 99)
ok(s.ok && s.tools.prospecting?.toolId === 'goldwood_spike' && countOf(s.inv, 'raw_mana_shard') === 0 && countOf(s.inv, 'goldwood_plank') === 3, 'make: the Goldwood Spike at the carpenter (shaft + raw mana shards)')
// M133: tools are permanent, so the bench refuses (spending nothing) a lower tier and the same one again; a higher one is made
const full = bag(['goldwood_plank', 9], ['goldwood_bark', 9])
const better = { ...T0, forestry: { toolId: 'shimmeroak_blade', usesRemaining: 4, xpBonus: 1.2 } }
const down = makeFocus(W, carp.id, full, better, 'goldwood_blade', 99)
ok(!down.ok && down.why === 'Your Shimmeroak Pruner is better.', 'M133: a lower tier is not plainly refused: ' + JSON.stringify(!down.ok && down.why))
const same = makeFocus(W, carp.id, full, { ...T0, forestry: gold }, 'goldwood_blade', 99)
ok(!same.ok && same.why === 'You already have the Goldwood Pruner.', 'M133: the same tier again is not refused as owned')
ok(ownedWhy(gold, 'shimmeroak_blade') === null && ownedWhy(worn, 'goldwood_blade') === null && ownedWhy(undefined, 'goldwood_blade') === null, 'M133: an upgrade refused')
const upIn = TOOL_DEFS.shimmeroak_blade.recipe.reduce<Inv>((a, c) => give(a, c.itemId, c.count).inv, newInv(16))
ok(makeFocus(W, carp.id, upIn, { ...T0, forestry: gold }, 'shimmeroak_blade', 99).ok, 'M133: the next tier up is not made over the one in hand')

// BETA M69 (Magii 43fef80 #5): the forestry tool is a PRUNER. Ids stay *_blade so saves keep their tool (no migration);
// every name a player reads says pruner, never blade.
import { ITEMS } from '../../sprites/items'
import { TAB_LABEL } from './bench-tabs'
const forestryTools = Object.values(TOOL_DEFS).filter(t => t.skillId === 'forestry')
ok(forestryTools.length >= 5 && forestryTools.every(t => /Pruner/.test(t.name) && !/blade/i.test(t.name)), 'M69: a forestry tool name still says blade: ' + forestryTools.map(t => t.name).join(', '))
ok(makeBasicTool('forestry')?.toolId === 'worn_blade' && TOOL_DEFS.worn_blade.name === 'Worn Pruner', 'M69: an old save\'s worn_blade must load as the Worn Pruner')
ok(focusName(undefined, 'forestry') === 'Worn Pruner', 'M69: the empty forestry slot names the Worn Pruner')
const forestryItems = ITEMS.filter(i => FOCUSES.forestry.includes(i.id))
ok(forestryItems.length === 3 && forestryItems.every(i => /Pruner/.test(i.name) && !/blade/i.test(i.name + ' ' + i.description)), 'M69: a pruner item still reads blade')
ok(TAB_LABEL.blades === 'Pruners', 'M69: the Carpentry bench tab still says Blades')

// M354 (Alex 12-01): the skill level unlocks crafting each tier, 5 = Goldwood, 10 = Shimmeroak, 20 = Starwillow (both families)
ok(TIER_LEVEL[1] === 5 && TIER_LEVEL[2] === 10 && TIER_LEVEL[3] === 20, 'M354: tier levels are 5 / 10 / 20')
for (const fam of ['blade', 'spike']) {
  const [g, sh, st] = ['goldwood', 'shimmeroak', 'starwillow'].map(w => `${w}_${fam}`)
  ok([g, sh, st].map(levelNeed).join() === '5,10,20', `M354: ${fam} level need not 5,10,20`)
  ok(levelWhy(g, 4) !== null && levelWhy(g, 5) === null, `M354: ${g} not locked at 4 / open at 5`)
  ok(levelWhy(sh, 9) !== null && levelWhy(sh, 10) === null, `M354: ${sh} not locked at 9 / open at 10`)
  ok(levelWhy(st, 19) !== null && levelWhy(st, 20) === null, `M354: ${st} not locked at 19 / open at 20`)
}
ok(levelWhy('goldwood_blade', 1) === 'Opens at Forestry 5' && levelWhy('starwillow_spike', 12) === 'Opens at Prospecting 20', 'M354: the locked hint reads lark 12-01c MAIN "Opens at <Skill> <level>"')
{ // M354: lark batch 12-01c (athernyx bc6769e) MAIN, word for word off the canon file; SKIP where the canon is not on the machine
  const C = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-01c.md'
  if (existsSync(C)) {
    const doc = readFileSync(C, 'utf8')
    const main = /- \*\*MAIN:\*\* `([^`]+)`/.exec(doc)?.[1]
    ok(main === 'Opens at {skill} {level}', `M354: canon 12-01c MAIN is the template [${main}]`)
    ok(!!main && levelWhy('goldwood_blade', 4) === main.replace('{skill}', 'Forestry').replace('{level}', '5'), 'M354: Goldwood hint = canon MAIN filled')
    ok(!!main && levelWhy('starwillow_spike', 19) === main.replace('{skill}', 'Prospecting').replace('{level}', '20'), 'M354: Starwillow Spike hint = canon MAIN filled')
    ok(doc.includes('`Opens at Forestry 5`') && doc.includes('`Opens at Prospecting 20`'), 'M354: canon filled examples match')
  }
}
const rich = bag(['goldwood_plank', 9], ['goldwood_bark', 9], ['shimmeroak_plank', 9], ['amber_sap', 9], ['starwillow_branch', 12], ['starwillow_sap', 9])
const at = (lvl: number, id: string) => makeFocus(W, carp.id, rich, T0, id, lvl)
const l4 = at(4, 'goldwood_blade')
ok(!l4.ok && l4.why === 'Opens at Forestry 5', 'M354: a level-4 keeper made the Goldwood Pruner')
ok(at(5, 'goldwood_blade').ok && !at(5, 'shimmeroak_blade').ok, 'M354: level 5 opens Goldwood only')
ok(at(10, 'shimmeroak_blade').ok && !at(10, 'starwillow_blade').ok, 'M354: level 10 opens Shimmeroak, not Starwillow')
ok(at(20, 'starwillow_blade').ok, 'M354: level 20 opens Starwillow')
ok(!l4.ok && countOf(rich, 'goldwood_plank') === 9, 'M354: a locked make spent something')

// M354 s2 (Alex 12-01: "yes gate rinsticks by Rinning level"): Basic open, Glowfin at Rinning 5, Moonkoi at Rinning 10 (canon names none)
ok(RINSTICKS.map(levelNeed).join() === '0,5,10' && RIN_LEVEL.glowfin_rinstick === 5 && RIN_LEVEL.moonkoi_rinstick === 10, `M354 s2: rinstick level need not 0,5,10 (${RINSTICKS.map(levelNeed)})`)
ok(levelWhy('basic_rinstick', 1) === null, 'M354 s2: the Basic Rinstick is gated')
ok(levelWhy('glowfin_rinstick', 4) === 'Opens at Rinning 5' && levelWhy('glowfin_rinstick', 5) === null, 'M354 s2: Glowfin not locked at 4 ("Opens at Rinning 5") / open at 5')
ok(levelWhy('moonkoi_rinstick', 9) === 'Opens at Rinning 10' && levelWhy('moonkoi_rinstick', 10) === null, 'M354 s2: Moonkoi not locked at 9 ("Opens at Rinning 10") / open at 10')
{ const shop: Room = { id: 'rinnshop-1', kind: 'rinnshop', x: 0, z: 0, q: 0, placedAt: 0, doneAt: 0, store: [] }
  const RW: Works = { ...freshWorks(), rooms: [shop] }
  const rinn = bag(['shimmerscale', 9], ['clickclaw', 9], ['glowfin', 9], ['ribboneel', 9], ['goldwood_plank', 9], ['moonkoi', 9], ['pearlshell', 9], ['crystal_rinn', 9])
  const mk = (lvl: number | undefined, id: string) => makeRinstick(RW, shop.id, rinn, T0, id, lvl)
  const g4 = mk(4, 'glowfin_rinstick')
  ok(!g4.ok && g4.why === 'Opens at Rinning 5' && countOf(rinn, 'glowfin') === 9, 'M354 s2: a Rinning-4 keeper made the Glowfin Rinstick (or it spent)')
  ok(mk(1, 'basic_rinstick').ok && mk(5, 'glowfin_rinstick').ok && !mk(5, 'moonkoi_rinstick').ok, 'M354 s2: Rinning 5 opens Glowfin, not Moonkoi')
  ok(mk(10, 'moonkoi_rinstick').ok, 'M354 s2: Rinning 10 opens Moonkoi')
  ok(!mk(undefined, 'glowfin_rinstick').ok, 'M354 s2: no level given opened a gated rinstick')
}

console.log(`focuses: ${pass} pass, ${fails.length} fail`); for (const f of fails) console.log('  FAIL ' + f)
process.exit(fails.length ? 1 : 0)
