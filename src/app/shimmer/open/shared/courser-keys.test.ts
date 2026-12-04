// BETA M422: courser keys are WORN; the worn keys pick the courser that comes; none worn = none comes.
//   npx tsx src/app/shimmer/open/shared/courser-keys.test.ts
import { KEYS_ITEM, keysFor, courserOfKeys, isKeys, keysCarried, wornKeys, wearKeys, besideKeeper } from './courser-keys'
import { COURSER_KEYS, YARD_MAIL, MAIL_KEYS } from './spine-yard-lines'
import { newInv, type Inv } from './inventory'
import { newLoadout } from './loadout'
import { DARTER_ID } from '../business/courser-lot'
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
ok(!canDrive(s2, true), 'acts 1-2 stay walked even with keys worn')
const at = { x: 10, z: 20, yaw: 1 }
const s2c = summonCourser(s2, at)
ok(JSON.stringify(s2c.courser) === JSON.stringify(at) && summonCourser(s2c, at) === s2c, 'summon: hers at the spot; the SAME spine when already there')
ok(summonCourser(s2c, { x: 50, z: 20, yaw: 1 }).courser?.x === 50, 'summon again elsewhere: it moves')
ok(spineLoadStart(s2c, false) === 'on-foot', 'acts 1-2 reload still on foot')
// beside the keeper: 3.5 m off, square to her facing
const b = besideKeeper({ x: 0, z: 0, yaw: 0.7 })
ok(Math.abs(Math.hypot(b.x, b.z) - 3.5) < 1e-9 && Math.abs(b.x * -Math.sin(0.7) + b.z * -Math.cos(0.7)) < 1e-9 && b.yaw === 0.7, 'beside: 3.5 m to her side, facing as she faces')

console.log(`courser-keys: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
