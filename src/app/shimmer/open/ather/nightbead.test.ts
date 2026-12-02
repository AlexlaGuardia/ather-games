// ★ M112 NIGHTBEAD = MANA, WILD + JAM (Magii #20554/#20557 RULED-AFK, athernyx 074b3c2; dist-nightbead 11-30).
//  1. element routes: raw = a little bond like any fruit (no element), the grilled dish = Water x3 + a Mana slot, the Jam = Mana
//  2. the Jam: made at the Cauldron Nook, Nightbeads + a pinch of Shard Salt LAST, refused without salt, listed as a spirit dish
//  3. old saves: a bag holding `dewdrop` / `grilled_rinn_dewdrop` loads and feeds; an old pot takes the Jam
//  4. the wild vines: only where `shaded`, never on the Scald / caverns, <= NIGHTBEAD_PER_SQUARE per square, deterministic; a pick = Nightbeads
//   npx tsx src/app/shimmer/open/ather/nightbead.test.ts
import { DEWDROP, GRILLED, SUNFRUIT, FRUITS, HEARTH_JOBS } from './cooking'
import { dishOf, feedDish, handFeedOf, isSpiritDish, SPIRIT_DISH_IDS, RAW_FRUIT_BOND } from './spirit-dishes'
import { NIGHTBEAD_JAM, NIGHTBEAD_JAM_BERRIES, PRESERVES, preservesAt, preserveOf, recipeTake, SHARD_SALT, mealsOf } from './infusions'
import { NIGHTBEAD_JAM_BLURB } from './lines-30c'
import { nightbeadSpots, pickSpot, FORAGE_GIVES, NIGHTBEAD_PER_SQUARE, type IndexTile } from './forage'
import { OPEN_ITEMS, ITEM_GROUP, newInv, give, countOf } from '../shared/inventory'
import { POTTABLE_IDS } from './planter-box'
import { seedOf } from './seed-items'
import type { Pot } from './spirit-seeds'
import type { Species } from '../../spirits/spirit'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }

// ── 1. element routes
const raw = dishOf(DEWDROP)
ok(!!raw && raw.raw === true && raw.bond === RAW_FRUIT_BOND && raw.steep.length === 0, 'raw Nightbead: a little bond, no element, not a meal')
ok(raw?.bond === dishOf(SUNFRUIT)?.bond, 'raw Nightbead: the same little bond as a Wilds fruit')
ok(!FRUITS.includes(DEWDROP) && !POTTABLE_IDS.includes(DEWDROP), 'still not a planter-box fruit (the four-fruit roster)')
const g = GRILLED.grilled_rinn_dewdrop
ok(g.steep.join() === 'water,water,water,mana', 'Grilled Rinn with Nightbead: the Aqual Sauce\'s three Water + a touch of Mana')
ok(g.steep.join() === GRILLED.grilled_rinn_spicy.steep.join(), 'the Mana touch is the same one slot the Firewort kick gives')
ok(g.bond === GRILLED.grilled_rinn_sunfruit.bond, 'the dish keeps the fruit dish bond')
ok(/a touch of Mana/.test(g.blurb), 'the dish blurb says Mana')
const jam = dishOf(NIGHTBEAD_JAM)
ok(!!jam && !jam.raw && jam.steep.length > 0 && jam.steep.every(e => e === 'mana') && jam.bond > RAW_FRUIT_BOND, 'the Jam: a cooked dish carrying Mana, more bond than raw')

// ── 2. the Jam recipe
const J = preserveOf(NIGHTBEAD_JAM)!
ok(!!J && J.at === 'nook' && preservesAt('nook').includes(J) && !preservesAt('crusher').length && !preservesAt('still').length, 'the Jam is boiled at the Cauldron Nook only')
ok(J.in.at(-1)?.id === SHARD_SALT && J.in.at(-1)?.n === 1, 'a pinch of Shard Salt, LAST')
ok(J.in[0].id === DEWDROP && J.in[0].id === 'dewdrop' && J.in[0].n === NIGHTBEAD_JAM_BERRIES, 'Nightbeads first (save id dewdrop, the spelled-out id agrees with cooking.ts)')
ok(recipeTake(J, { dewdrop: 3 }) === null, 'refused without salt')
ok(recipeTake(J, { dewdrop: 2, shard_salt: 1 }) === null, 'refused short of berries')
ok(recipeTake(J, { dewdrop: 5, shard_salt: 2 })?.map(s => `${s.id}x${s.n}`).join() === 'dewdropx3,shard_saltx1', 'spends 3 Nightbeads + 1 salt')
ok(!HEARTH_JOBS.some(j => j.out.id === NIGHTBEAD_JAM), 'not a hearth job (one station)')
ok(SPIRIT_DISH_IDS.includes(NIGHTBEAD_JAM) && SPIRIT_DISH_IDS.includes(DEWDROP) && isSpiritDish(NIGHTBEAD_JAM), 'her panel lists the Jam + raw Nightbead')
ok(handFeedOf(NIGHTBEAD_JAM, { kind: 'spirit' }) === NIGHTBEAD_JAM && handFeedOf(DEWDROP, { kind: 'spirit' }) === DEWDROP, 'E feeds the Jam / a Nightbead from the hand')
ok(OPEN_ITEMS[NIGHTBEAD_JAM]?.name === 'Nightbead Jam' && ITEM_GROUP[NIGHTBEAD_JAM] === 'cooking' && PRESERVES.length === 1, 'a cooking bag item named Nightbead Jam')
ok(OPEN_ITEMS[NIGHTBEAD_JAM].blurb.startsWith(NIGHTBEAD_JAM_BLURB), 'its blurb is the signed 11-30c line (blurb + FEED)')

// ── 3. old saves + feeding
const sp: Species = 'axolotl', low = () => 0, D = 100
const oldPot: Pot = { seed: seedOf(sp), at: 1, bloomed: true, meals: ['water', 'water'] }
const f1 = feedDish(oldPot, sp, NIGHTBEAD_JAM, low, D)
ok(f1.ok && f1.steep.every(e => e === 'mana') && mealsOf(f1.pot).filter(e => e === 'mana').length === jam!.steep.length && mealsOf(f1.pot).slice(0, 2).join() === 'water,water', 'an old pot takes the Jam: Mana appended, her old Steep kept')
ok(f1.ok && (f1.pot.bond ?? 0) === jam!.bond && (f1.pot.mealsEaten ?? 0) === 1, 'the Jam: bond + counts as a meal')
const f2 = feedDish(oldPot, sp, DEWDROP, low, D)
ok(f2.ok && f2.steep.length === 0 && (f2.pot.bond ?? 0) === RAW_FRUIT_BOND && !f2.pot.mealsEaten, 'raw Nightbead: bond only, not a meal')
const f3 = feedDish(oldPot, sp, 'grilled_rinn_dewdrop', low, D)
ok(f3.ok && f3.steep.join() === 'water,water,water,mana', 'an old bag\'s Grilled Rinn with Nightbead now gives the Mana touch too')
let bag = give(newInv(), DEWDROP, 4).inv; bag = give(bag, 'grilled_rinn_dewdrop', 1).inv
ok(countOf(bag, DEWDROP) === 4 && countOf(bag, 'grilled_rinn_dewdrop') === 1 && OPEN_ITEMS[DEWDROP].name === 'Nightbead', 'old bag ids unchanged (no migration)')

// ── 4. the wild vines
const T = (name: string, tx: number, ty: number, zone: string): IndexTile => ({ name, tx, ty, nodes: [0, 1, 2, 3, 4].flatMap(i => [0, 1, 2, 3, 4].map(j => ({ i, j, zone: zone as never }))) })
const tiles = [T('a', 0, 0, 'thicket'), T('b', 1, 0, 'arid'), T('c', 0, 1, 'caverns')]
const shadeAll = () => true
const all = nightbeadSpots(tiles, shadeAll)
ok(all.length === 25 * NIGHTBEAD_PER_SQUARE && all.every(s => s.kind === 'nightbead' && s.id.startsWith('fn:a:')), `every green square grows ${NIGHTBEAD_PER_SQUARE}, never the Scald / caverns (${all.length})`)
ok(new Set(all.map(s => s.id)).size === all.length, 'ids unique')
ok(JSON.stringify(nightbeadSpots(tiles, shadeAll)) === JSON.stringify(all), 'deterministic')
ok(all.every(s => s.x >= -500 && s.x <= 500 && s.z >= -500 && s.z <= 500), 'inside its tile')
ok(nightbeadSpots(tiles, () => false).length === 0, 'no shade, no vines')
// shade only in the west half of the tile: every vine is there
const west = nightbeadSpots(tiles, x => x < 0)
ok(west.length > 0 && west.every(s => s.x < 0), 'vines only where it is shaded')
ok(FORAGE_GIVES.nightbead.length === 1 && FORAGE_GIVES.nightbead[0].id === DEWDROP && FORAGE_GIVES.nightbead[0].n >= 1, 'a pick gives Nightbeads (save id dewdrop)')
const pk = pickSpot({}, all[0], 1000)
ok(!!pk && pk.give === FORAGE_GIVES.nightbead && pickSpot(pk.picks, all[0], 2000) === null, 'picked, then growing back')

if (fails) { console.error(`nightbead.test: ${fails} FAIL of ${n}`); process.exit(1) }
console.log(`nightbead.test ${n} ok`)
