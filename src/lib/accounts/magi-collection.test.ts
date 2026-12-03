// The Magi collection + packet purchase (BETA M389 s1) — run: npx tsx src/lib/accounts/magi-collection.test.ts
import { unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { _openAt, upsertGoogleAccount } from './db'
import * as P from './purse'
import * as C from './magi-collection'
import { PACKET } from '../../app/magii/lib/packets'
import { makeRng } from '../../app/magii/lib/rng'

let failures = 0, passes = 0
const ok = (c: boolean, label: string) => { if (c) passes++; else { failures++; console.log(`  FAIL  ${label}`) } }

const path = join(tmpdir(), `magi-coll-${process.pid}.db`)
_openAt(path)
const A = upsertGoogleAccount('g-coll-a', null, null).user_id
const B = upsertGoogleAccount('g-coll-b', null, null).user_id

ok(C.getCollection(A).total === 0, 'a new account owns no cards')

// short purse: refused, nothing changes
P.migrate(A, 'magi:local', PACKET.price - 1)
const short = C.openPacket(A, makeRng('x'))
ok(!short.ok && P.getPurse(A).marks === PACKET.price - 1 && C.getCollection(A).total === 0 && C.getCollection(A).packets === 0, '★ too few Marks: refused, purse and collection unchanged')

// enough: purse drops by the price, N cards land
P.move(A, 100)
const before = P.getPurse(A).marks
const r = C.openPacket(A, makeRng('m389-open'))
ok(r.ok && r.value.marks === before - PACKET.price && P.getPurse(A).marks === before - PACKET.price, `★ a packet debits exactly ${PACKET.price}`)
ok(r.ok && r.value.cards.length === PACKET.cards && C.getCollection(A).total === PACKET.cards && C.getCollection(A).packets === 1, `★ ${PACKET.cards} cards land in the collection`)
const r2 = C.openPacket(A, makeRng('m389-open'))   // same rng = same cards: owned counts stack
ok(r2.ok && C.getCollection(A).total === PACKET.cards * 2 && C.getCollection(A).cards.every(c => c.n % 2 === 0), 'a repeat card stacks its count (per card + finish)')
ok(C.getCollection(B).total === 0, "B's collection is B's")

// the grant failing rolls the debit back (atomic): an rng that yields NaN picks no pool card
const m0 = P.getPurse(A).marks, t0 = C.getCollection(A).total
let threw = false
try { C.openPacket(A, () => NaN) } catch { threw = true }
ok(threw && P.getPurse(A).marks === m0 && C.getCollection(A).total === t0, '★ a failed grant rolls the debit back (debit + grant are one transaction)')

// the live roll is the server's (crypto) and lands real pool cards
const live = C.openPacket(A)
ok(live.ok && live.value.cards.length === PACKET.cards, 'the server rng opens a packet')

try { unlinkSync(path) } catch { /* scratch */ }
console.log(failures ? `\n${failures} FAILED, ${passes} passed` : `\nALL PASS (${passes})`)
process.exit(failures ? 1 : 0)
