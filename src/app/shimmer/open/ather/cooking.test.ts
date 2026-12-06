// Run: npx tsx src/app/shimmer/open/ather/cooking.test.ts
// The cooking room's hearth + the Smokehouse (ather/cooking.ts, business/smokehouse.ts). Canon pins: the hearth ROASTS,
// Shimmerscale is the one rinn that roasts (Glowfin / Moonkoi are spirit food, never a roast row), the Smokehouse sells
// only the three farmed kinds, by the bundle, and nothing roasts a follower species.
import { DISHES, MEATS, ROAST, SMOKEHOUSE_STOCK, isDish, HEARTH_JOBS, GRILLED, SPIRIT_MEAL, SPIRIT_MEAL_JOBS, WHEAT_GRADES, hearthRows, DEWDROP, FRUITS, isFruit, SUNFRUIT, dishGradeId, GRADED_GRILL, GRILL, foldHerbIn } from './cooking'
import { GRADES } from './farming'
import { dishOf } from './spirit-dishes'
import { readFileSync } from 'node:fs'
import { advance, type Station } from './station-queue'   // M312
import { ROOMS, roomAccepts, freshWorks, craftAt, type Works, type Room } from './rooms'
import { buyBundle } from '../business/smokehouse'
import { FRONT_SHOPS } from '../business/doors'
import { OPEN_ITEMS, ITEM_GROUP, newInv, give, countOf, SLOTS } from '../shared/inventory'
import { NEW_LEDGER } from '../trade'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// canon
ok(ROAST.some(j => j.in[0].id === 'shimmerscale' && j.out.id === 'roast_rinn'), 'canon: 1 Shimmerscale → 1 Roast Rinn is missing')
ok(!ROAST.some(j => j.in.some(c => c.id === 'glowfin' || c.id === 'moonkoi')), 'canon: a spirit-food rinn roasts (Glowfin / Moonkoi stay raw)')
ok(Object.keys(MEATS).sort().join() === 'drifthorn_cut,hearthwing_eggs,tuskroot_cut', 'canon: the Smokehouse sells something other than the three farmed kinds')
ok(!Object.keys({ ...MEATS, ...DISHES }).some(id => /dustwhisker|sporeling/.test(id)), 'canon: a follower species is food')
ok(SMOKEHOUSE_STOCK.every(b => b.id in MEATS && b.n > 1), 'stock: a Smokehouse line is not a bundle of farmed meat')
ok(FRONT_SHOPS.smokehouse?.name === 'The Smokehouse', 'doors: no Smokehouse storefront')
// every roast job is 1 in → 1 dish out, every dish is made by a job. M234 s2 (meaning changed): a roast no longer HEALS the
// keeper, it gives a spirit BOND (spirit-dishes.test.ts holds the feeding); the ladder is kept on bond.
// M312 (meaning changed): every recipe takes a Shard Salt too, so a roast is 1 food + 1 salt → 1 dish
ok(ROAST.every(j => j.in.length === 2 && j.in[0].n === 1 && j.in[1].id === 'shard_salt' && j.in[1].n === 1 && j.out.n === 1 && isDish(j.out.id)), 'roast: a job is not 1 food + 1 Shard Salt → 1 dish')
// M112 s4 (meaning widened): the Simple Spirit Meal is a DISH made by a Cook job, not a roast, so "made by a job" = any hearth job
ok(Object.keys(DISHES).every(id => HEARTH_JOBS.some(j => j.out.id === id)), 'hearth: a dish nothing makes')
ok(Object.keys(DISHES).every(id => DISHES[id].bond > 0 && DISHES[id].bond < 10 && !('heal' in DISHES[id])), 'bond: a roast gives no bond, too much, or still heals')
const bondOfRoast = (id: string) => DISHES[id].bond
ok(bondOfRoast("roast_tuskroot") > bondOfRoast("roast_drifthorn") && bondOfRoast("roast_drifthorn") > bondOfRoast("roast_rinn") && bondOfRoast("roast_rinn") > bondOfRoast("roast_eggs"), 'bond: the ladder is out of order')
ok(!isDish('shimmerscale') && !isDish('drifthorn_cut') && !isDish(null), 'eat: raw food counts as a dish')
// bag rows + room
ok(Object.keys({ ...MEATS, ...DISHES }).every(id => OPEN_ITEMS[id] && ITEM_GROUP[id] === 'cooking'), 'items: a food is not a bag row in the cooking group')
ok(ROOMS.cooking.open, 'room: the cooking room is not buildable')
ok(roomAccepts('cooking', 'shimmerscale') && roomAccepts('cooking', 'tuskroot_cut') && roomAccepts('cooking', 'roast_rinn') && !roomAccepts('cooking', 'bait') && !roomAccepts('cooking', 'goldwood_log'), 'room: the cooking store keeps the wrong things')
// the hearth works from the room's store first, then the bag
const room: Room = { id: 'cooking-1', kind: 'cooking', x: 0, z: 0, q: 0, placedAt: 0, doneAt: 0, store: [{ id: 'drifthorn_cut', n: 2 }] }
const W: Works = { ...freshWorks(), rooms: [room] }
const j = ROAST.find(x => x.out.id === 'roast_drifthorn')!
const m = craftAt(W, room.id, give(give(newInv(12), 'drifthorn_cut', 1).inv, 'shard_salt', 1).inv, j)!
ok(!!m && countOf(m.inv, 'roast_drifthorn') === 1 && countOf(m.inv, 'drifthorn_cut') === 1 && countOf(m.inv, 'shard_salt') === 0 && m.works.rooms[0].store![0].n === 1, 'hearth: did not roast from the store first (the salt from the bag)')
// M312: no Shard Salt anywhere = the hearth refuses (an old bag with the food but no salt)
ok(!craftAt(W, room.id, give(newInv(12), 'drifthorn_cut', 1).inv, j), 'hearth: roasted with no Shard Salt')
ok(roomAccepts('cooking', 'shard_salt'), 'room: the cooking store does not keep Shard Salt')
// M312: an old save's run already in progress (its inputs were taken before salt existed) still finishes and pays its dish
{
  const st: Station = { store: [], out: [], work: { cur: 0, last: 0, run: { job: j.id, t: 0, f: true }, focus: { job: j.id, left: 1, of: 1 } } }
  const r = advance(st, 60_000, 1, ROAST)
  ok(r.made.some(x => x.id === 'roast_drifthorn' && x.n >= 1) && !r.station.work?.run, 'old save: a roast mid-run (no salt taken) finishes')
}
ok(craftAt({ ...W, rooms: [{ ...room, store: [] }] }, room.id, newInv(12), j) === null, 'hearth: roasted from nothing')
// the Smokehouse
const rich = { ...NEW_LEDGER, marks: 10_000 }, b = SMOKEHOUSE_STOCK.find(x => x.id === 'tuskroot_cut')!
const r = buyBundle(rich, newInv(12), 'tuskroot_cut')
ok(r.ok && r.ledger.marks === 10_000 - b.price && countOf(r.inv, 'tuskroot_cut') === b.n, 'buy: wrong Marks, or not the whole bundle')
ok(rich.marks === 10_000, 'buy: mutated the ledger it was given')
const poor = buyBundle({ ...NEW_LEDGER, marks: 10 }, newInv(12), 'tuskroot_cut')
ok(!poor.ok && /costs/.test(poor.why), 'buy: sold to a keeper who cannot pay')
ok(!buyBundle(rich, newInv(12), 'goldwood_log').ok, 'buy: sold something the Smokehouse does not stock')
const packed = { v: 1 as const, slots: Array(SLOTS).fill(null).map(() => ({ id: 'blankstone', n: 99 })) }
const full = buyBundle(rich, packed, 'tuskroot_cut')
ok(!full.ok && /room/.test(full.why), 'buy: took Marks for a bundle the bag could not hold')
ok(SMOKEHOUSE_STOCK.every(x => x.price >= 100 && x.price <= 2_000), 'stock: a price is off the scale (a run should buy a few bundles)')
// ── ★ M112 s4 (Magii #20482 RULED-AFK, athernyx 0e6a593): the SIMPLE SPIRIT MEAL + the DEWDROP ──
{
  const gaps = readFileSync('/root/athernyx/CANON/CANON_GAPS.md', 'utf8'), skill = readFileSync('/root/athernyx/CANON/game/shimmer-skilling.md', 'utf8')
  ok(/Simple Spirit Meal: settled, build it\.\*\* Spirit food.*no element and no Steep.*Shard Salt/.test(gaps), 'canon: the Spirit Meal ruling (no element, no Steep, salt)')
  ok(/\*\*Dewdrop: settled, build it\.\*\*.*\*\*dish ingredient\*\*.*no element/.test(gaps), 'canon: the Dewdrop ruling (dish ingredient, no element)')
  ok(/\| \*\*Simple Spirit Meal\*\* \| Ather Wheat ×2 \+ Shimmerscale ×1 \|/.test(skill), 'canon: the Spirit Meal recipe is Ather Wheat x2 + Shimmerscale')
  ok(WHEAT_GRADES.join() === GRADES.join(), 'meal: the wheat grades are farming.ts GRADES')
  ok(OPEN_ITEMS[SPIRIT_MEAL]?.name === 'Simple Spirit Meal' && ITEM_GROUP[SPIRIT_MEAL] === 'cooking' && isDish(SPIRIT_MEAL), 'meal: a cooking bag item named by canon, a dish')
  const d = dishOf(SPIRIT_MEAL)
  ok(!!d && d.steep.length === 0 && d.bond === DISHES[SPIRIT_MEAL].bond && !d.raw && d.bond > 1, 'meal: a spirit eats it for bond, no element (no Steep), more than raw fruit')
  ok(SPIRIT_MEAL_JOBS.length === GRADES.length && SPIRIT_MEAL_JOBS.every((j, k) => HEARTH_JOBS.includes(j) && j.out.id === dishGradeId(SPIRIT_MEAL, GRADES[k]) && j.out.n === 1 && j.in.length === 3
    && j.in[0].id === `crop:ather_wheat:${GRADES[k]}` && j.in[0].n === 2 && j.in[1].id === 'shimmerscale' && j.in[1].n === 1 && j.in[2].id === 'shard_salt' && j.in[2].n === 1), 'meal: (M366: the meal AT the wheat grade) one Cook row per wheat grade, 2 wheat + 1 Shimmerscale + 1 Shard Salt (last)')
  ok(new Set(HEARTH_JOBS.map(j => j.id)).size === HEARTH_JOBS.length, 'hearth: job ids unique')
  // the cooking room takes the wheat into its store, and the hearth cooks it (store first, then the bag)
  ok(GRADES.every(g => roomAccepts('cooking', `crop:ather_wheat:${g}`)), 'meal: the cooking room store takes Ather Wheat of every grade')
  const w0 = freshWorks(), room: Room = { id: 'ck', kind: 'cooking' } as Room, w = { ...w0, rooms: [...w0.rooms, room] } as Works
  let bag = give(give(give(newInv(12), 'crop:ather_wheat:B', 2).inv, 'shimmerscale', 1).inv, 'shard_salt', 1).inv
  const jB = SPIRIT_MEAL_JOBS.find(j => j.in[0].id === 'crop:ather_wheat:B')!
  const cooked = craftAt(w, 'ck', bag, jB)
  ok(!!cooked && countOf(cooked.inv, 'dish:simple_spirit_meal:B') === 1 && countOf(cooked.inv, SPIRIT_MEAL) === 0 && countOf(cooked.inv, 'crop:ather_wheat:B') === 0 && countOf(cooked.inv, 'shard_salt') === 0, 'meal: B wheat x2 + Shimmerscale + salt cooks one Simple Spirit Meal · B (M366)')
  bag = give(give(newInv(12), 'crop:ather_wheat:B', 2).inv, 'shimmerscale', 1).inv
  ok(craftAt(w, 'ck', bag, jB) === null, 'meal: no Shard Salt, no meal')
  // the hearth tab shows only the on-hand grades, or the D row once
  const have = (m: Record<string, number>) => (id: string) => m[id] ?? 0
  const mealRows = (m: Record<string, number>) => hearthRows(have(m)).filter(j => SPIRIT_MEAL_JOBS.includes(j)).map(j => j.in[0].id)
  ok(mealRows({}).join() === 'crop:ather_wheat:D', 'tab: no wheat = the D row, once')
  ok(mealRows({ 'crop:ather_wheat:A': 3, 'crop:ather_wheat:C': 1 }).join() === 'crop:ather_wheat:C,crop:ather_wheat:A', 'tab: the grades on hand, in grade order')
  ok(hearthRows(have({})).length === HEARTH_JOBS.length - GRADES.length + 1 - GRADED_GRILL.length - GRILL.filter(j => foldHerbIn(j.in)).length, 'tab: every other hearth job still shows (M204 s4: a herb-fold row waits for its herb)')
  // the Dewdrop: a raw berry bag item, a dish ingredient, never fed raw, no element
  ok(DEWDROP === 'dewdrop' && OPEN_ITEMS[DEWDROP]?.name === 'Nightbead' && ITEM_GROUP[DEWDROP] === 'cooking', 'dewdrop: a cooking bag item, named Nightbead (save id dewdrop)')
  ok(/the Dewdrop BERRY is renamed \*\*Nightbead\*\*/.test(gaps), 'canon: Alex 11-30 renames the berry Nightbead')
  const batch = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-11-30a.md', 'utf8'), main = (h: string) => new RegExp(`## ${h}[\\s\\S]*?\\*\\*MAIN:\\*\\* \`([^\`]+)\``).exec(batch)?.[1]
  ok(/SIGNED by Alex 2026-11-30/.test(batch), 'canon: batch 11-30a is signed')
  ok(!!main('4a') && DISHES[SPIRIT_MEAL].blurb.startsWith(main('4a')! + ' '), `meal: the signed line, word for word (${main('4a')})`)
  // MOVED (11-30c 2d amends the signed 4b: 'Feed it to a spirit, or cook it into a dish.'): the item speaks 4b + the amendment, pinned to 30c in lines-batch-30c.test.ts
  ok(!!main('4b') && OPEN_ITEMS[DEWDROP].blurb.startsWith(main('4b')!.replace(/ Cook it into a dish\.$/, '')) && OPEN_ITEMS[DEWDROP].blurb.endsWith('cook it into a dish.'), `nightbead: 4b amended by 11-30c (${OPEN_ITEMS[DEWDROP].blurb})`)
  ok(GRILLED.grilled_rinn_dewdrop?.name === 'Grilled Rinn with Nightbead', 'nightbead: the grill row carries the new name')
  // ★ M112 (Magii #20554 RULED-AFK 074b3c2, supersedes "never fed raw, no element"): Nightbead = MANA. Raw = a little bond like any
  //   fruit; the element comes through a cooked dish. MOVED asserts (their meaning changed with the ruling).
  ok(!FRUITS.includes(DEWDROP) && !isFruit(DEWDROP), 'dewdrop: not in the four-fruit roster (the planter box reads it)')
  ok(dishOf(DEWDROP)?.raw === true && dishOf(DEWDROP)?.bond === dishOf(SUNFRUIT)?.bond && !dishOf(DEWDROP)?.steep.length, 'nightbead: fed raw = a little bond like any fruit, no element raw')
  const dg = Object.entries(GRILLED).filter(([, g]) => g.in.some(c => c.id === DEWDROP))
  ok(dg.length >= 1 && dg.every(([id, g]) => g.in.at(-1)?.id === 'shard_salt' && g.bond > GRILLED.grilled_rinn.bond && g.steep.join() === [...GRILLED.grilled_rinn.steep, 'mana'].join() && HEARTH_JOBS.some(j => j.out.id === id)), 'nightbead: grilled into Grilled Rinn for a little more bond, Water + a touch of Mana, salted')
}
if (fails.length) { console.error(`cooking: ${pass} pass, ${fails.length} FAIL`); for (const f of fails) console.error('  ✗ ' + f); process.exit(1) }
console.log(`cooking: ${pass}/0`)
