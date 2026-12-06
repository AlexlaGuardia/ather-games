// The Magi store, Marks half (BETA M491 s1) — run: npx tsx src/lib/accounts/magi-store.test.ts
import { unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { _openAt, upsertGoogleAccount } from './db'
import * as P from './purse'
import * as C from './magi-collection'
import * as S from './magi-store'
import { STORE_PRICES, dayKey, dailySingles } from '../../app/magii/lib/store'

let failures = 0, passes = 0
const ok = (c: boolean, label: string) => { if (c) passes++; else { failures++; console.log(`  FAIL  ${label}`) } }

const path = join(tmpdir(), `magi-store-${process.pid}.db`)
_openAt(path)
const A = upsertGoogleAccount('g-store-a', null, null).user_id
const B = upsertGoogleAccount('g-store-b', null, null).user_id
const NOW = Date.UTC(2026, 11, 6, 18, 0)
const DAY = dayKey(NOW)

const v = S.getStore(A, NOW)
ok(v.day === DAY && v.singles.length === 10 && v.singles.every(s => !s.bought), 'a fresh store: 10 singles, none bought')
ok(JSON.stringify(v.singles.map(s => s.id)) === JSON.stringify(S.getStore(B, NOW).singles.map(s => s.id)), '★ A and B see the same singles')
ok(v.equipped === 'classic' && v.sleeves.find(s => s.id === 'classic')?.owned === true, 'everyone owns + wears classic')

const cheap = dailySingles(DAY).slice().sort((x, y) => x.price - y.price)[0]
// short purse: refused, nothing changes
P.migrate(A, 'magi:local', cheap.price - 1)
const short = S.buySingle(A, DAY, cheap.slot, NOW)
ok(!short.ok && P.getPurse(A).marks === cheap.price - 1 && C.getCollection(A).total === 0, '★ short purse: refused, purse + collection unchanged')

P.move(A, 1000)
const m0 = P.getPurse(A).marks
const r = S.buySingle(A, DAY, cheap.slot, NOW)
ok(r.ok && r.value.marks === m0 - cheap.price && P.getPurse(A).marks === m0 - cheap.price, '★ a single debits exactly its price from the one purse')
ok(r.ok && C.getCollection(A).cards.some(c => c.id === cheap.id && c.finish === cheap.finish && c.n === 1), '★ the single lands in the collection with its finish')
ok(S.getStore(A, NOW).singles[cheap.slot].bought && !S.getStore(B, NOW).singles[cheap.slot].bought, 'bought is per account')
const again = S.buySingle(A, DAY, cheap.slot, NOW)
ok(!again.ok && P.getPurse(A).marks === m0 - cheap.price, '★ one of each slot per day: the second buy is refused, no debit')
const stale = S.buySingle(A, '2026-12-05', 0, NOW)
ok(!stale.ok && P.getPurse(A).marks === m0 - cheap.price, '★ a stale day is refused (never sells a different card)')
ok(!S.buySingle(A, DAY, 10, NOW).ok && !S.buySingle(A, DAY, '0', NOW).ok, 'a bad slot is refused')
const tomorrow = NOW + 86_400_000
ok(!S.getStore(A, tomorrow).singles.some(s => s.bought), 'the next day the store is fresh')

// sleeves
const m1 = P.getPurse(A).marks
ok(!S.equipSleeve(A, 'crimson', NOW).ok, '★ cannot equip an unowned sleeve')
ok(!S.buySleeve(A, 'classic', NOW).ok && !S.buySleeve(A, 'nope', NOW).ok, 'classic / unknown are not for sale')
const sb = S.buySleeve(A, 'crimson', NOW)
ok(sb.ok && P.getPurse(A).marks === m1 - STORE_PRICES.sleeve, `★ a sleeve debits ${STORE_PRICES.sleeve}`)
ok(!S.buySleeve(A, 'crimson', NOW).ok && P.getPurse(A).marks === m1 - STORE_PRICES.sleeve, 'a sleeve is bought once')
ok(S.equipSleeve(A, 'crimson', NOW).ok && S.equippedSleeve(A) === 'crimson' && S.equippedSleeve(B) === 'classic', '★ equip an owned sleeve (per account)')
ok(S.equipSleeve(A, 'classic', NOW).ok && S.equippedSleeve(A) === 'classic', 'back to classic any time')
P.migrate(B, 'magi:local', 5)
ok(!S.buySleeve(B, 'tide', NOW).ok && P.getPurse(B).marks === 5 && !S.getStore(B, NOW).sleeves.find(s => s.id === 'tide')?.owned, '★ short purse sleeve: refused, not owned')

try { unlinkSync(path) } catch { /* scratch */ }
console.log(failures ? `\n${failures} FAILED, ${passes} passed` : `\nALL PASS (${passes})`)
process.exit(failures ? 1 : 0)
