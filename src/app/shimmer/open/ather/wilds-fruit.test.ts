// BETA M261: THE WILDS FRUIT ROSTER (world/cuisine.md, locked 11-28): where each fruit grows, what a pick gives, the recipe rows,
// and the RAW FEED: a little bond (about a third of a cooked dish), under the same daily cap, never counted as a meal.
// Run: npx tsx src/app/shimmer/open/ather/wilds-fruit.test.ts
import { readFileSync } from 'node:fs'
import { wildSpots, shoreSpots, FORAGE_GIVES, SUNFRUIT_ZONES, HIGHLAND, WOODLAND, type IndexTile } from './forage'
import { FRUITS, GRILLED, GRILL, DISHES, MOONBERRY, SUNFRUIT, STONEMELON, GREENSCALE_FRUIT, isFruit } from './cooking'
import { GREENSCALE } from './forestry'
import { dishOf, feedDish, bondRoom, isSpiritDish, handFeedOf, SPIRIT_DISH_IDS, RAW_FRUIT_BOND, BOND_DAY_CAP } from './spirit-dishes'
import { itemDef } from '../shared/inventory'
import { seedOf, type Pot } from './spirit-seeds'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// ── canon: the roster is these four names, read from the file ─────────────────────────────────────────────────────────────
const cuisine = readFileSync('/root/athernyx/CANON/world/cuisine.md', 'utf8')
const roster = cuisine.slice(cuisine.indexOf('THE WILDS FRUIT ROSTER'), cuisine.indexOf('ATHER FRUIT'))
for (const n of ['Sunfruit', 'Moonberry', 'Stonemelon', 'Greenscale']) ok(roster.includes(`**${n}**`), `canon roster names ${n}`)
ok(/Sunfruit\*\* \| meadow \+ basin/.test(roster) && /Moonberry\*\* \| woodland \+ shore/.test(roster) && /Stonemelon\*\* \| \*\*highland\*\*/.test(roster), 'canon grounds')
ok(roster.includes('Raw gives a little; a cooked dish gives more') && roster.includes('same per-spirit daily bond cap'), 'canon: raw < dish, one cap')
ok(FRUITS.length === 4 && GREENSCALE_FRUIT === GREENSCALE, 'four fruits; Greenscale is the Tensacia drop id')
for (const f of FRUITS) ok(isFruit(f) && ['Sunfruit', 'Moonberry', 'Stonemelon', 'Greenscale'].includes(itemDef(f).name), `item ${f} is named from canon (${itemDef(f).name})`)
for (const f of [SUNFRUIT, STONEMELON]) ok(itemDef(f).icon === `/open/icons/${f}.svg`, `${f} has its icon`)

// ── where they grow ───────────────────────────────────────────────────────────────────────────────────────────────────────
ok(SUNFRUIT_ZONES.join() === 'meadows,springs' && HIGHLAND.join() === 'trails' && WOODLAND.join() === 'thicket,trails', 'zone mapping')
const T = (zone: 'meadows' | 'thicket' | 'springs' | 'trails' | 'arid' | 'caverns'): IndexTile => ({ name: `t-${zone}`, tx: 0, ty: 0, nodes: [{ i: 2, j: 2, zone }] })
const kinds = (z: Parameters<typeof T>[0]) => new Set(wildSpots([T(z)]).map(s => s.kind))
ok(kinds('meadows').has('sunfruit') && kinds('springs').has('sunfruit'), 'sunfruit grows in meadow + basin')
for (const z of ['thicket', 'trails', 'arid', 'caverns'] as const) ok(!kinds(z).has('sunfruit'), `no sunfruit in ${z}`)
ok(kinds('trails').has('stonemelon'), 'stonemelon grows on the highland')
for (const z of ['meadows', 'thicket', 'springs', 'arid', 'caverns'] as const) ok(!kinds(z).has('stonemelon'), `no stonemelon in ${z}`)
// spots stay inside their square (the centre square of tile 0,0 spans -100..100)
for (const s of wildSpots([T('meadows'), T('trails')])) ok(s.x > -100 && s.x < 100 && s.z > -100 && s.z < 100, `${s.id} inside its square`)
// shore: water on x > 40 -> a moonberry bush on dry land within 6 m of it; none when there is no water; none in the Scald
const water = (x: number) => x > 40
const sh = shoreSpots([T('meadows')], water)
ok(sh.length === 1 && sh[0].kind === 'moonberry' && sh[0].x <= 40 && sh[0].x > 34 && sh[0].id.startsWith('fm:'), `a shore moonberry at the water's edge (${JSON.stringify(sh)})`)
ok(shoreSpots([T('meadows')], () => false).length === 0, 'no water, no shore')
ok(shoreSpots([T('arid')], water).length === 0 && shoreSpots([T('caverns')], water).length === 0, 'no shore bush in the Scald / caverns')
ok(JSON.stringify(shoreSpots([T('springs')], water)) === JSON.stringify(shoreSpots([T('springs')], water)), 'shore is deterministic')
// what a pick gives; the prompt; the bushes drawn
ok(FORAGE_GIVES.sunfruit[0].id === SUNFRUIT && FORAGE_GIVES.stonemelon[0].id === STONEMELON && FORAGE_GIVES.moonberry[0].id === MOONBERRY, 'picks give the fruit')
// ── recipe rows: every fruit grills into a dish at the hearth, which gives more bond than the fruit raw ───────────────────────
for (const f of FRUITS) {
  const row = Object.entries(GRILLED).find(([, d]) => d.in.some(i => i.id === f))
  ok(!!row && GRILL.some(j => j.out.id === row[0]), `${f} has a hearth recipe (${row?.[0]})`)
  ok(!!row && row[1].bond >= 3 * RAW_FRUIT_BOND && row[1].bond > GRILLED.grilled_rinn.bond, `${f}'s dish beats the plain grill and the raw fruit`)
}

// ── the raw feed ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const pot = (o: Partial<Pot> = {}): Pot => ({ seed: seedOf('axolotl'), at: 1, bloomed: true, ...o } as Pot)
const statOf = () => 0
for (const f of FRUITS) ok(isSpiritDish(f) && dishOf(f)?.bond === RAW_FRUIT_BOND && dishOf(f)?.steep.length === 0 && dishOf(f)?.raw === true && SPIRIT_DISH_IDS.includes(f), `${f} feeds raw: bond only`)
ok(handFeedOf(SUNFRUIT, { kind: 'spirit' }) === SUNFRUIT && handFeedOf(SUNFRUIT, { kind: 'forage' }) === null, 'a fruit in hand, aimed at her, feeds')
// "about a third of a cooked dish": against the hearth's dishes (roasts + grill), raw is 1/5..1/2 of each
const cooked = [...Object.values(DISHES).map(d => d.bond), ...Object.values(GRILLED).map(d => d.bond)]
const avg = cooked.reduce((a, b) => a + b, 0) / cooked.length
ok(RAW_FRUIT_BOND > 0 && RAW_FRUIT_BOND >= avg / 5 && RAW_FRUIT_BOND <= avg / 2, `raw ${RAW_FRUIT_BOND} ~ a third of a cooked dish (avg ${avg.toFixed(2)})`)
ok(cooked.every(b => b > RAW_FRUIT_BOND), 'every cooked dish gives more than a raw fruit')
const day = 100
const r1 = feedDish(pot({ bond: 10 }), 'axolotl', STONEMELON, statOf, day)
ok(r1.ok && r1.bond === RAW_FRUIT_BOND && r1.pot.bond === 10 + RAW_FRUIT_BOND && r1.pot.bondToday === RAW_FRUIT_BOND && r1.steep.length === 0, `raw stonemelon: bond +${RAW_FRUIT_BOND}`)
ok(r1.ok && (r1.pot.mealsEaten ?? 0) === 0, 'a raw fruit is not a meal (mealsEaten unchanged)')
const d1 = feedDish(pot({ bond: 10 }), 'axolotl', 'grilled_rinn_sunfruit', statOf, day)
ok(d1.ok && d1.ok && r1.ok && d1.bond > r1.bond, `the sunfruit dish (+${d1.ok ? d1.bond : '?'}) gives more than raw (+${RAW_FRUIT_BOND})`)
// the cap: feed raw until refused; the total never passes BOND_DAY_CAP, and a cooked dish then is refused too (bond only, full bar)
let p = pot({ bond: 0, meals: Array(10).fill('water') } as Partial<Pot>), fed = 0
for (let k = 0; k < 40; k++) { const r = feedDish(p, 'axolotl', MOONBERRY, statOf, day); if (!r.ok) break; p = r.pot; fed += r.bond }
ok(fed === BOND_DAY_CAP && bondRoom(p, day) === 0, `raw fruit stops at the day cap (${fed}/${BOND_DAY_CAP})`)
const refused = feedDish(p, 'axolotl', SUNFRUIT, statOf, day)
ok(!refused.ok && refused.why === 'full', 'past the cap a raw fruit is refused (it stays in the bag)')
const dishPast = feedDish(p, 'axolotl', 'roast_rinn', statOf, day)
ok(!dishPast.ok, 'the cap is shared: a dish is refused too once raw fruit spent it')
const nextDay = feedDish(p, 'axolotl', SUNFRUIT, statOf, day + 1)
ok(nextDay.ok && nextDay.bond === RAW_FRUIT_BOND, 'a new day, a new cap')
// shared the other way: dishes first, then raw fruit only fills what is left
let q = pot({ bond: 0, meals: Array(10).fill('water') } as Partial<Pot>)
for (const id of ['roast_tuskroot', 'roast_drifthorn']) { const r = feedDish(q, 'axolotl', id, statOf, day); if (r.ok) q = r.pot }
const left = bondRoom(q, day), r2 = feedDish(q, 'axolotl', GREENSCALE_FRUIT, statOf, day)
ok(left === BOND_DAY_CAP - 9 && r2.ok && r2.bond === Math.min(RAW_FRUIT_BOND, left), `after two roasts the raw fruit fits the room left (${left})`)

console.log(`wilds-fruit: ${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL ' + f); process.exit(1) }
