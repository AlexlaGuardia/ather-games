// Run: npx tsx src/app/shimmer/open/ather/kitchen-grade.test.ts
// ★ M366 GRADES IN THE KITCHEN (canon CANON_GAPS 'GRADES WIN', Alex 12-02, athernyx 5d417fe): a dish's grade comes from its
// graded inputs, the dish carries the grade (bag name '<Dish> · <G>'), and the grade scales the bond. Formula (cooking.ts):
//   grade = floor(count-weighted mean score of the graded inputs) (D 1 .. S 5), none graded = D; bond x DISH_POTENCY, rounded.
import { readFileSync } from 'node:fs'
import { DISH_GRADES, DISH_POTENCY, dishGrade, inputGrade, dishGradeId, parseDishGrade, gradedBond, gradedFruitId, GRADED_GRILL, GRILL, GRILLED, HEARTH_JOBS, SPIRIT_MEAL, SPIRIT_MEAL_JOBS, DISHES, ROAST, SPICED, hearthRows, isDish, FRUITS, MOONBERRY, GRADED_DISH_IDS, foldHerbIn } from './cooking'
import { GRADES } from './farming'
import { POTENCY, ALC_POTIONS } from './alchemy-set'
import { POTION_DEFS } from '../../engine/alchemy'
import { fruitGradeId } from './planter-grade'
import { dishOf, feedDish, SPIRIT_DISH_IDS, isSpiritDish, RAW_FRUIT_BOND, handFeedOf } from './spirit-dishes'
import { freshWorks, craftAt, roomAccepts, type Works, type Room } from './rooms'
import { ALL_JOBS } from './station-queue'
import { newInv, give, countOf, itemDef, ITEM_GROUP } from '../shared/inventory'
import type { Pot } from './spirit-seeds'
import type { Species } from '../../spirits/spirit'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// canon: the ruling exists, and the grade scale is the farming one
const gaps = readFileSync('/root/athernyx/CANON/CANON_GAPS.md', 'utf8')
ok(/\[RULED\] GRADES WIN[^\n]*potions and cooking/.test(gaps), 'canon: CANON_GAPS rules GRADES WIN (potions and cooking)')
ok(/result carries a grade/.test(gaps), 'canon: the result carries a grade')
ok(DISH_GRADES.join() === GRADES.join(), 'scale: the kitchen grades are farming.ts GRADES (D..S)')
ok(GRADES.every(g => DISH_POTENCY[g] === POTENCY[g]), 'scale: the kitchen potency is the potion potency (one scale)')
ok(GRADES.every((g, i) => i === 0 || DISH_POTENCY[g] > DISH_POTENCY[GRADES[i - 1]]), 'scale: potency rises at every rung')

// the input grade
ok(inputGrade('crop:ather_wheat:B') === 'B' && inputGrade('fruit:moonberry:S') === 'S' && inputGrade(MOONBERRY) === 'D', 'input: crop / graded fruit / plain fruit carry D..S')
ok(inputGrade('shimmerscale') === null && inputGrade('shard_salt') === null && inputGrade('aqual_sauce') === null && inputGrade('crop:ather_wheat:X') === null, 'input: rinn, salt, sauce and junk carry no grade')
ok(fruitGradeId('sunfruit', 'A') === gradedFruitId('sunfruit', 'A') && FRUITS.every(f => GRADES.every(g => fruitGradeId(f, g) === gradedFruitId(f, g))), 'ids: the kitchen spells graded fruit as planter-grade does')

// THE FORMULA
ok(dishGrade([]) === 'D' && dishGrade([{ id: 'shimmerscale', n: 1 }, { id: 'shard_salt', n: 1 }]) === 'D', 'formula: nothing graded = D')
ok(GRADES.every(g => dishGrade([{ id: `crop:ather_wheat:${g}`, n: 2 }, { id: 'shimmerscale', n: 1 }]) === g), 'formula: one graded kind = its grade')
ok(dishGrade([{ id: 'fruit:moonberry:S', n: 1 }, { id: MOONBERRY, n: 1 }]) === 'B', 'formula: S + D -> mean 3 -> B')
ok(dishGrade([{ id: 'fruit:moonberry:A', n: 1 }, { id: 'fruit:moonberry:B', n: 1 }]) === 'B', 'formula: A + B -> 3.5 -> rounded DOWN to B')
ok(dishGrade([{ id: 'crop:ather_wheat:S', n: 1 }, { id: 'crop:ather_wheat:D', n: 3 }]) === 'C', 'formula: weighted by count (S + 3 D = 2.0 -> C)')

// ids
ok(dishGradeId('roast_rinn', 'D') === 'roast_rinn' && dishGradeId('grilled_rinn_moonberry', 'A') === 'dish:grilled_rinn_moonberry:A', 'ids: D dish = plain id, C..S = dish:<id>:<G>')
ok(parseDishGrade('dish:grilled_rinn_moonberry:A')?.grade === 'A' && parseDishGrade('grilled_rinn')?.grade === 'D' && parseDishGrade(SPIRIT_MEAL)?.grade === 'D', 'ids: parse graded + plain dish ids')
ok(parseDishGrade('dish:grilled_rinn:D') === null && parseDishGrade('dish:nope:A') === null && parseDishGrade('dish:roast_rinn:Z') === null && parseDishGrade('shimmerscale') === null, 'ids: reject a D-suffixed id, an unknown dish, a bad grade, a non-dish')

// the effect: bond scaled, steep not
ok(gradedBond(7, 'D') === 7 && gradedBond(7, 'C') === 8 && gradedBond(7, 'B') === 9 && gradedBond(7, 'A') === 11 && gradedBond(7, 'S') === 12, 'bond: 7 -> 7/8/9/11/12 across D..S')
ok(gradedBond(1, 'S') === 2 && gradedBond(1, 'C') === 1, 'bond: a raw fruit 1 -> S 2')
const gm = dishOf('dish:grilled_rinn_moonberry:S'), dm = dishOf('grilled_rinn_moonberry')
ok(!!gm && !!dm && gm.bond === gradedBond(dm.bond, 'S') && gm.bond > dm.bond && gm.steep.join() === dm.steep.join(), 'feed: an S Moonberry grill gives more bond, same Steep')
ok(dishOf('dish:simple_spirit_meal:A')?.bond === gradedBond(DISHES[SPIRIT_MEAL].bond, 'A') && isDish('dish:simple_spirit_meal:A') && !isDish('dish:grilled_rinn:A'), 'feed: a graded Spirit Meal is a dish with its bond scaled (isDish = roasts/meals only)')
const rf = dishOf('fruit:sunfruit:S')
ok(!!rf && rf.raw === true && rf.bond === gradedBond(RAW_FRUIT_BOND, 'S') && rf.bond > RAW_FRUIT_BOND && !rf.steep.length, 'feed: a graded fruit feeds raw like its base fruit, bond scaled')
ok(isSpiritDish('fruit:moonberry:C') && handFeedOf('fruit:moonberry:C', { kind: 'spirit' }) === 'fruit:moonberry:C', 'feed: a graded fruit in hand feeds by hand')
ok(GRADED_DISH_IDS.every(id => SPIRIT_DISH_IDS.includes(id)) && SPIRIT_DISH_IDS.includes('fruit:moonberry:S'), 'panel: graded dishes and graded fruit list in her panel')
// under the day cap still
{
  const pot = { bloomed: true, meals: [], bond: 0 } as unknown as Pot, sp = { id: 'x' } as unknown as Species
  const r = feedDish(pot, sp, 'dish:simple_spirit_meal:S', () => 0, 1)
  ok(r.ok && r.bond === gradedBond(DISHES[SPIRIT_MEAL].bond, 'S'), `feed: an S meal lands its scaled bond (${JSON.stringify(r.ok && r.bond)})`)
}

// the jobs
ok(SPIRIT_MEAL_JOBS.every(j => j.out.id === dishGradeId(SPIRIT_MEAL, dishGrade(j.in))), 'jobs: the Spirit Meal rows out the formula grade')
const fruitGrills = Object.entries(GRILLED).filter(([, d]) => d.in.some(c => FRUITS.includes(c.id)))
// M204 s4 (bb90f44bd): GRADED_GRILL also carries the herb-fold grade rows (herb-fold.test owns those); every other row is a fruit grill's
const fruitRows = GRADED_GRILL.filter(j => j.in.some(c => c.id.startsWith('fruit:')))
ok(fruitGrills.length === 4 && fruitRows.length === fruitGrills.length * 4 && fruitGrills.every(([id]) => DISH_GRADES.filter(g => g !== 'D').every(g => fruitRows.some(j => j.id === `grill-${id}-${g}`))) && GRADED_GRILL.every(j => fruitRows.includes(j) !== (foldHerbIn(j.in) !== null)), 'jobs: four fruit grills x four graded rungs (C..S)')
ok(GRADED_GRILL.every(j => HEARTH_JOBS.includes(j) && ALL_JOBS.some(x => x.id === j.id) && j.out.id === dishGradeId(parseDishGrade(j.out.id)!.dish, dishGrade(j.in)) && j.in.at(-1)?.id === 'shard_salt'), 'jobs: graded grills on the hearth + the queue, out = the formula grade, salted last')
ok(new Set(HEARTH_JOBS.map(j => j.id)).size === HEARTH_JOBS.length, 'jobs: ids unique')
ok(ROAST.every(j => j.out.id in DISHES) && SPICED.every(j => !j.out.id.startsWith('dish:')) && GRILL.every(j => j.out.id in GRILLED), 'jobs: ungraded recipes still make the plain dish (D)')
// the tab shows a graded grill only while that fruit grade is on hand
const have = (m: Record<string, number>) => (id: string) => m[id] ?? 0
ok(!hearthRows(have({})).some(j => GRADED_GRILL.includes(j)), 'tab: no graded fruit = no graded grill rows')
ok(hearthRows(have({ 'fruit:moonberry:A': 1 })).filter(j => GRADED_GRILL.includes(j)).map(j => j.id).join() === 'grill-grilled_rinn_moonberry-A', 'tab: an A Moonberry on hand shows its A grill row')

// cook one: an A Moonberry grills into Grilled Rinn with Moonberry · A
{
  const w0 = freshWorks(), room = { id: 'ck', kind: 'cooking' } as Room, w = { ...w0, rooms: [...w0.rooms, room] } as Works
  let bag = newInv(12)
  for (const [id, n] of [['shimmerscale', 1], ['aqual_sauce', 1], ['fruit:moonberry:A', 1], ['shard_salt', 1]] as const) bag = give(bag, id, n).inv
  const j = GRADED_GRILL.find(x => x.id === 'grill-grilled_rinn_moonberry-A')!
  const c = craftAt(w, 'ck', bag, j)
  ok(!!c && countOf(c.inv, 'dish:grilled_rinn_moonberry:A') === 1 && countOf(c.inv, 'fruit:moonberry:A') === 0 && countOf(c.inv, MOONBERRY) === 0, 'cook: A Moonberry -> one Grilled Rinn with Moonberry · A')
  ok(itemDef('dish:grilled_rinn_moonberry:A').name === 'Grilled Rinn with Moonberry · A' && itemDef('dish:simple_spirit_meal:S').name === 'Simple Spirit Meal · S', 'bag: the grade shows in the name')
  ok(itemDef('dish:grilled_rinn_moonberry:A').blurb === itemDef('grilled_rinn_moonberry').blurb && itemDef('dish:grilled_rinn_moonberry:A').icon === itemDef('grilled_rinn_moonberry').icon, 'bag: base dish line + icon')
  ok(GRADED_DISH_IDS.every(id => ITEM_GROUP[id] === 'cooking' && roomAccepts('cooking', id)), 'bag: graded dishes are cooking items the cooking room keeps')
  ok(roomAccepts('cooking', 'fruit:moonberry:A'), 'room: the cooking store takes a graded fruit')
}

// ★ M366 (3) STARWELL ELIXIR (Alex 12-02, shimmer-skilling.md + glossary): the HIGH-tier mana potion (Pure Mana Core + Starbloom +
// Starwillow Sap) is the Starwell Elixir; the starter keeps 'Mana Elixir'. The build has NO high-tier mana potion yet, so nothing
// renames: these pin that the starter is the Mana Elixir and that no build potion with the high-tier recipe wears the old name.
{
  const skill = readFileSync('/root/athernyx/CANON/game/shimmer-skilling.md', 'utf8')
  ok(/~~Mana Elixir~~ \*\*Starwell Elixir\*\*[^\n]*Pure Mana Core[^\n]*Starbloom[^\n]*Starwillow Sap/.test(skill), 'canon: the high tier is the Starwell Elixir')
  ok(ALC_POTIONS.mana.name === 'Mana Elixir' && ALC_POTIONS.mana.steps.some(s => s.in.some(c => c.id === 'raw_mana_shard')) && POTION_DEFS.mana_draught.name === 'Mana Elixir' && POTION_DEFS.mana_draught.tier === 1, 'starter: the Mana Elixir keeps its name (both kitchens)')
  const high = (ids: string[]) => ids.includes('pure_mana_core') && ids.some(i => /starbloom/.test(i)) && ids.includes('starwillow_sap')
  const alcIds = (p: typeof ALC_POTIONS[string]) => p.steps.flatMap(s => s.in.map(c => c.id))
  ok(Object.values(ALC_POTIONS).every(p => !high(alcIds(p)) || p.name === 'Starwell Elixir') && Object.values(POTION_DEFS).every(d => !high(d.recipe.map(r => r.itemId)) || d.name === 'Starwell Elixir'), 'high tier: any build potion on the high-tier recipe is named Starwell Elixir')
}

console.log(`kitchen-grade: ${pass}/${fails.length}`)
if (fails.length) { for (const f of fails) console.log('  ✗ ' + f); process.exit(1) }
