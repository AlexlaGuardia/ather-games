// BETA M422: courser keys are WORN; the worn keys pick the courser that comes; none worn = none comes.
//   npx tsx src/app/shimmer/open/shared/courser-keys.test.ts
import { KEYS_ITEM, keysFor, courserOfKeys, isKeys, keysCarried, wornKeys, wearKeys, besideKeeper, courserRows, wearCourserKeys, yardHoldsKeys, keysCourserName } from './courser-keys'
import { COURSER_KEYS, YARD_MAIL, MAIL_KEYS } from './spine-yard-lines'
import { newInv, give, move, quickMove, split, keysOffHotbar, isKeysItem, itemDef, countOf, HOTBAR, SLOTS, type Inv } from './inventory'
import { newLoadout } from './loadout'
import { DARTER_ID, newFleet, MODELS } from '../business/courser-lot'
import { freshSpine, summonCourser, canDrive, spineLoadStart, type Spine } from './spine'

let n = 0, fails = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }
const withItem = (inv: Inv, id: string): Inv => { const slots = [...inv.slots]; slots[slots.findIndex(s => !s)] = { id, n: 1 }; return { ...inv, slots } }

// the mailbox's keys are the shipyard courser's (the stock Darter), under the id M402 s2 shipped
ok(KEYS_ITEM === COURSER_KEYS && keysFor(DARTER_ID) === COURSER_KEYS, 'the act 2 mailbox keys open the Darter (Kael\'s shipyard courser)')
ok(YARD_MAIL.find(d => d.key === MAIL_KEYS)?.attach?.[0]?.id === keysFor(DARTER_ID), 'the mailbox hands those keys')
ok(courserOfKeys(COURSER_KEYS) === DARTER_ID, 'courser_keys -> darter')
ok(keysFor('vantor') === 'courser_keys:vantor' && courserOfKeys('courser_keys:vantor') === 'vantor', 'each courser its own keys (id carried)')
ok(courserOfKeys('courser_keys:') === null && courserOfKeys('repeater') === null && courserOfKeys(null) === null && !isKeys('bait'), 'not keys = null')

const bag0 = newInv(), bag = withItem(bag0, COURSER_KEYS), l0 = newLoadout()
ok(keysCarried(bag0).length === 0 && JSON.stringify(keysCarried(bag)) === '["courser_keys"]', 'keysCarried lists the keys in the bag')
ok(wornKeys(l0, bag) === null, 'a new keeper wears no keys (keys in the bag are not worn)')
const l1 = wearKeys(l0, bag, COURSER_KEYS)
ok(wornKeys(l1, bag) === COURSER_KEYS, 'wear the keys -> worn')
ok(wearKeys(l0, bag0, COURSER_KEYS) === l0, 'cannot wear keys not in the bag')
ok(wearKeys(l0, bag, 'repeater') === l0, 'cannot wear what is not keys')
ok(wornKeys(l1, bag0) === null, 'keys gone from the bag = none worn')
const l2 = wearKeys(l1, bag, null)
ok(wornKeys(l2, bag) === null && l2.keys === null, 'take them off -> none worn')

// the spine: keys worn decide the wheel; summoning makes the courser hers wherever it comes to
const s2: Spine = { ...freshSpine(), act: 2 }
ok(!canDrive({ ...freshSpine(), act: 3 }, false) && canDrive({ ...freshSpine(), act: 3 }, true), 'act 3: the wheel only with the keys worn')
ok(!canDrive({ ...freshSpine(), act: 1 }, true) && canDrive(s2, true) && !canDrive(s2, false), 'act 1 walked even with keys worn; M522 act 2 drives with them worn')
const at = { x: 10, z: 20, yaw: 1 }
const s2c = summonCourser(s2, at)
ok(JSON.stringify(s2c.courser) === JSON.stringify(at) && summonCourser(s2c, at) === s2c, 'summon: hers at the spot; the SAME spine when already there')
ok(summonCourser(s2c, { x: 50, z: 20, yaw: 1 }).courser?.x === 50, 'summon again elsewhere: it moves')
ok(spineLoadStart(s2, false) === 'on-foot' && spineLoadStart(s2c, false) === 'by-courser', 'act 2 reload: on foot with no courser stood; M522 s3: by her courser once it stands')   // M523 s4: was s2c -> on-foot (pre-M522 s3)

// ── M422 FIX (Alex 12-06 "lets not clutter the hotbar"): keys never on the hotbar; the shipyard lists the coursers ──
{
  const hot = (inv: Inv) => inv.slots.slice(0, HOTBAR).filter(s => s && isKeysItem(s.id)).length
  const g = give(newInv(), COURSER_KEYS, 1)
  ok(g.left === 0 && hot(g.inv) === 0 && countOf(g.inv, COURSER_KEYS) === 1, 'the mailbox keys land in the BAG, not the hotbar (hotbar has room)')
  ok(give(newInv(), 'bait', 1).inv.slots[1]?.n === 11 && give(newInv(), 'mast', 1).inv.slots[2]?.id === 'mast', 'other items still fill the hotbar first')
  const full: Inv = { ...newInv(), slots: newInv().slots.map((s, i) => s ?? (i >= HOTBAR ? { id: 'mast', n: 1 } : null)) }
  const gf = give(full, COURSER_KEYS, 1)
  ok(gf.left === 0 && countOf(gf.inv, COURSER_KEYS) === 1, 'a full bag: the keys still land (hotbar as a last resort) - never lost')
  const at = g.inv.slots.findIndex(s => s?.id === COURSER_KEYS)
  ok(move(g.inv, at, 3) === g.inv, 'dragging keys onto a hotbar slot is refused')
  ok(move(g.inv, 0, at) === g.inv, 'a hotbar stack dropped on the keys (a swap) is refused')
  ok(move(g.inv, at, at + 1).slots[at + 1]?.id === COURSER_KEYS, 'keys move within the bag')
  ok(quickMove(g.inv, at) === g.inv, 'shift-click does not send keys to the hotbar')
  ok(split(g.inv, at) === g.inv, 'split never puts keys on the hotbar')
  // an older bag: keys on the hotbar move once to the bag
  const old: Inv = { ...newInv(), slots: newInv().slots.map((s, i) => (i === 2 ? { id: COURSER_KEYS, n: 1 } : s)) }
  const m = keysOffHotbar(old)
  ok(JSON.stringify(m.moved) === '["courser_keys"]' && hot(m.inv) === 0 && countOf(m.inv, COURSER_KEYS) === 1 && m.inv.slots[2] === null, 'old save: hotbar keys move to the bag, count kept')
  ok(keysOffHotbar(m.inv).moved.length === 0 && keysOffHotbar(m.inv).inv === m.inv, 'migration runs once (a second pass is a no-op)')
  const oldFull: Inv = { ...old, slots: old.slots.map((s, i) => s ?? (i >= HOTBAR ? { id: 'mast', n: 1 } : null)) }
  const mf = keysOffHotbar(oldFull)
  ok(mf.moved.length === 0 && countOf(mf.inv, COURSER_KEYS) === 1, 'old save with a full bag: keys stay put (never lost)')
  ok(old.slots.length === SLOTS && m.inv.slots.length === SLOTS, 'save shape kept (slot count)')
  // names + the shipyard rows
  const dray = MODELS[0].id
  ok(itemDef(keysFor(dray)).name === `${MODELS[0].name} keys` && itemDef(keysFor(dray)).stack === 1 && keysCourserName(COURSER_KEYS) === 'Darter', 'a bought courser\'s keys carry its name; the mailbox keys open the Darter')
  const fleet = { ...newFleet(), owned: [DARTER_ID, dray] }
  const rows0 = courserRows(fleet, newInv(), newLoadout())
  ok(rows0.length === 2 && rows0[0].id === DARTER_ID && !rows0[0].carried && !rows0[0].worn, 'the shipyard lists every owned courser, the Darter first, none worn')
  ok(!yardHoldsKeys(fleet, newInv(), DARTER_ID) && wearCourserKeys(newLoadout(), newInv(), fleet, DARTER_ID) === null, 'the Darter\'s keys never come from the yard (the act 2 mailbox only)')
  ok(yardHoldsKeys(fleet, newInv(), dray) && !yardHoldsKeys(newFleet(), newInv(), dray), 'a bought courser\'s keys wait at the yard; not owned = none')
  const w = wearCourserKeys(newLoadout(), newInv(), fleet, dray)!
  ok(!!w && w.loadout.keys === keysFor(dray) && countOf(w.inv, keysFor(dray)) === 1 && hot(w.inv) === 0, 'wear a bought courser\'s keys at the yard: into the bag (not the hotbar) and worn')
  ok(courserRows(fleet, w.inv, w.loadout)[1].worn && !courserRows(fleet, w.inv, w.loadout)[0].worn, 'its row reads worn')
  const w2 = wearCourserKeys(w.loadout, g.inv.slots.some(s => s?.id === COURSER_KEYS) ? give(w.inv, COURSER_KEYS, 1).inv : w.inv, fleet, DARTER_ID)!
  ok(!!w2 && w2.loadout.keys === COURSER_KEYS && countOf(w2.inv, keysFor(dray)) === 1, 'switch to the Darter at the yard: its keys worn, the other pair stays in the bag')
}
// beside the keeper: 3.5 m off, square to her facing
const b = besideKeeper({ x: 0, z: 0, yaw: 0.7 })
ok(Math.abs(Math.hypot(b.x, b.z) - 3.5) < 1e-9 && Math.abs(b.x * -Math.sin(0.7) + b.z * -Math.cos(0.7)) < 1e-9 && b.yaw === 0.7, 'beside: 3.5 m to her side, facing as she faces')

console.log(`courser-keys: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
