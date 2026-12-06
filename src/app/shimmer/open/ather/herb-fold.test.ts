// ★ M204 s4 THE HERB FOLD (canon alchemy.md › THE COOKING ROAD 35c83eb: Violetbloom + Tidepetal fold into other recipes; some
// dishes carry a hint of a SECOND element; recipes + partial amounts = Jin's). cooking.ts HERB_FOLD.
//  1. the dishes: each herb only into ANOTHER element's dish, adding exactly ONE slot (the touch) of its own element, LAST
//  2. the hearth: a row per dish, the herb as an ingredient + salt LAST; graded herb rows; rows hidden until the herb is on hand
//  3. feeding: her Steep gets the base element(s) then the touch; bond = the plain meal's / the grill's
//  4. the bag: named, the meal's own mochi icon, cooking group
//   npx tsx src/app/shimmer/open/ather/herb-fold.test.ts
import { GRILLED, GRILL, GRADED_GRILL, HEARTH_JOBS, HERBS, HERB_FOLD, HERB_MEAL_BOND, herbDishId, herbCrop, hearthRows, parseDishGrade, type FoldHerb } from './cooking'
import { feedDish, isSpiritDish, SPIRIT_DISH_IDS, MEAL_BOND } from './spirit-dishes'
import { HERB_OF, INFUSION, SHARD_SALT, mealsOf } from './infusions'
import { cropId } from './farming'
import { OPEN_ITEMS, ITEM_GROUP } from '../shared/inventory'
import { seedOf } from './seed-items'
import type { Pot } from './spirit-seeds'
import type { Species } from '../../spirits/spirit'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }

// ── 1. the dishes
const herbs = Object.keys(HERBS) as FoldHerb[]
ok(herbs.join() === 'violetbloom,tidepetal', 'the two fold herbs are canon\'s Violetbloom + Tidepetal')
ok(HERBS.violetbloom === 'mana' && HERBS.tidepetal === 'water' && HERB_OF.mana === 'violetbloom' && HERB_OF.water === 'tidepetal', 'their elements agree with infusions.ts HERB_OF')
ok(herbCrop('violetbloom') === cropId('violetbloom') && herbCrop('tidepetal', 'B') === cropId('tidepetal', 'B'), 'the herb ids agree with farming.ts cropId')
let dishes = 0
for (const h of herbs) for (const base of HERB_FOLD[h]) {
  const id = herbDishId(h, base), d = GRILLED[id]
  dishes++
  ok(!!d, `${id}: a dish`)
  if (!d) continue
  const touch = d.steep.filter(e => e === HERBS[h])
  ok(touch.length === 1 && d.steep.at(-1) === HERBS[h], `${id}: exactly one slot of ${HERBS[h]}, last (the touch)`)
  ok(d.steep.length >= 2 && d.steep.slice(0, -1).every(e => e !== HERBS[h]), `${id}: the dish's own element is a different one (a SECOND colour)`)
  ok(d.in.some(c => c.id === herbCrop(h)), `${id}: takes the herb`)
  ok(d.in.at(-1)?.id === SHARD_SALT, `${id}: salt last`)
  ok(new RegExp(`a touch of ${HERBS[h] === 'mana' ? 'Mana' : 'Water'}`).test(d.blurb), `${id}: the blurb names the touch`)
  if (base === 'grill') ok(d.steep.slice(0, 3).join() === 'water,water,water' && d.in.some(c => c.id === INFUSION.water.id) && d.bond === GRILLED.grilled_rinn.bond, `${id}: the grill keeps three Water + the grill's bond`)
  else ok(d.steep[0] === base && d.in[0].id === INFUSION[base].id && d.label === 'Cook' && d.bond === HERB_MEAL_BOND, `${id}: the ${base} meal (its infusion first), a Cook row, the meal bond`)
}
ok(dishes === 6, 'six fold dishes')
ok(HERB_MEAL_BOND === MEAL_BOND, 'the meal variants keep the plain meal\'s bond (spirit-dishes.ts MEAL_BOND)')

// ── 2. the hearth
const allHerbIds = herbs.flatMap(h => HERB_FOLD[h].map(b => herbDishId(h, b)))
for (const id of allHerbIds) {
  ok(GRILL.some(j => j.out.id === id && j.in === GRILLED[id].in) && HEARTH_JOBS.some(j => j.out.id === id), `${id}: a hearth row`)
  ok(GRADED_GRILL.filter(j => j.out.id === `dish:${id}:C`).length === 1, `${id}: a graded (C) row`)
}
const cRow = GRADED_GRILL.find(j => j.out.id === `dish:${herbDishId('tidepetal', 'storm')}:C`)
ok(!!cRow && cRow.in.some(c => c.id === 'crop:tidepetal:C') && !cRow.in.some(c => c.id === 'crop:tidepetal:D') && cRow.label === 'Cook', 'a C Tidepetal cooks the C dish (the herb is the graded input)')
ok(parseDishGrade(`dish:${herbDishId('violetbloom', 'grill')}:A`)?.grade === 'A', 'a graded fold dish parses')
const none = hearthRows(() => 0).map(j => j.out.id)
ok(!allHerbIds.some(id => none.includes(id)) && !none.some(id => id.startsWith('dish:') && allHerbIds.some(h => id.includes(h))), 'no herb on hand: no fold rows (the hearth stays as it was)')
ok(none.includes('grilled_rinn') && none.includes('mana_meal'), 'the other rows still show')
const withD = hearthRows(id => (id === 'crop:tidepetal:D' ? 1 : 0)).map(j => j.out.id)
ok(HERB_FOLD.tidepetal.every(b => withD.includes(herbDishId('tidepetal', b))) && !withD.includes(herbDishId('violetbloom', 'grill')), 'a D Tidepetal on hand: its three rows, not Violetbloom\'s')
const withB = hearthRows(id => (id === 'crop:violetbloom:B' ? 1 : 0)).map(j => j.out.id)
ok(withB.includes(`dish:${herbDishId('violetbloom', 'storm')}:B`) && !withB.includes(herbDishId('violetbloom', 'storm')) && !withB.includes(`dish:${herbDishId('violetbloom', 'storm')}:C`), 'a B Violetbloom on hand: the B row only')

// ── 3. feeding
const sp: Species = 'axolotl', low = () => 0, D = 100
const pot: Pot = { seed: seedOf(sp), at: 1, bloomed: true, meals: ['earth'] }
const f = feedDish(pot, sp, herbDishId('tidepetal', 'storm'), low, D)
ok(f.ok && mealsOf(f.pot).join() === 'earth,storm,water' && (f.pot.bond ?? 0) === MEAL_BOND, 'Storm Meal with Tidepetal: Storm then a touch of Water on her Steep, the meal bond')
const g = feedDish(pot, sp, herbDishId('violetbloom', 'grill'), low, D)
ok(g.ok && mealsOf(g.pot).join() === 'earth,water,water,water,mana', 'Grilled Rinn with Violetbloom: three Water + a touch of Mana')
const nine: Pot = { ...pot, meals: Array(9).fill('earth') }
const h = feedDish(nine, sp, herbDishId('tidepetal', 'mana'), low, D)
ok(h.ok && mealsOf(h.pot).length === 10 && mealsOf(h.pot).at(-1) === 'mana', 'one slot left: the dish\'s own element takes it, the touch is dropped (Steep sets at 10)')
for (const id of allHerbIds) ok(SPIRIT_DISH_IDS.includes(id) && isSpiritDish(id), `${id}: her panel lists it`)

// ── 4. the bag
for (const h of herbs) for (const base of HERB_FOLD[h]) {
  const id = herbDishId(h, base)
  ok(OPEN_ITEMS[id]?.name === GRILLED[id].name && ITEM_GROUP[id] === 'cooking', `${id}: a cooking bag item`)
  ok(OPEN_ITEMS[id]?.icon === `/open/icons/meal-${base === 'grill' ? 'water' : base}.svg`, `${id}: its meal's mochi icon`)
}

console.log(`herb-fold: ${n - fails}/${n} pass${fails ? `, ${fails} FAIL` : ''}`)
if (fails) process.exit(1)
