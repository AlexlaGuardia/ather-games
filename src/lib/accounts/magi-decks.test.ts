// Magi deck saves on the server (BETA M390 s1) — run: npx tsx src/lib/accounts/magi-decks.test.ts
import { unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { _openAt, upsertGoogleAccount, accountsDb } from './db'
import * as P from './purse'
import * as C from './magi-collection'
import * as D from './magi-decks'
import { STARTER, HOUSE_IDS, deckSize } from '../../app/magii/lib/deck'
import { makeRng } from '../../app/magii/lib/rng'

let failures = 0, passes = 0
const ok = (c: boolean, label: string) => { if (c) passes++; else { failures++; console.log(`  FAIL  ${label}`) } }

const path = join(tmpdir(), `magi-decks-${process.pid}.db`)
_openAt(path)
const A = upsertGoogleAccount('g-deck-a', null, null).user_id
const B = upsertGoogleAccount('g-deck-b', null, null).user_id

// empty collection: the starter
const s0 = D.getMyDeck(A)
ok(s0.starter && s0.ref === null && deckSize(s0.cards) === 96, '★ no saved deck = the starter (96)')

// open packets until A owns a non-house card
P.migrate(A, 'magi:local', 2000)
let wild: string | null = null
for (let i = 0; i < 30 && !wild; i++) {
  C.openPacket(A, makeRng(`m390-${i}`))
  wild = C.getCollection(A).cards.find(c => !HOUSE_IDS.has(c.id))?.id ?? null
}
ok(!!wild, 'A owns a non-house card')
const n = Math.min(4, C.getCollection(A).cards.filter(c => c.id === wild).reduce((s, c) => s + c.n, 0))
const deck = [...STARTER.slice(1), { id: STARTER[0].id, n: 4 - n }, { id: wild!, n }].filter(c => c.n > 0)

// B (owns nothing) cannot save A's deck: the server checks B's own collection
const rb = D.saveDeck(B, deck)
ok(!rb.ok && D.getMyDeck(B).starter, '★ a deck with cards you do not own is refused, nothing saved')
// forged count: one more than owned
const forged = deck.map(c => c.id === wild ? { ...c, n: n + 1 } : c.id === STARTER[1].id ? { ...c, n: 3 } : c)
const rf = D.saveDeck(A, forged)
ok(!rf.ok && rf.errors.some(e => e.includes('you own') || e.includes('at most')), `★ forged count refused: ${!rf.ok && rf.errors[0]}`)
ok(D.getMyDeck(A).starter, 'refused save left the starter')

// legal save
const ra = D.saveDeck(A, deck)
ok(ra.ok && /^deck_[a-z0-9]{12}$/.test(ra.value.ref), '★ a legal deck saves under a ref')
const mine = D.getMyDeck(A)
ok(!mine.starter && mine.ref === (ra.ok ? ra.value.ref : '') && mine.cards.some(c => c.id === wild), '★ reload keeps it')
ok(JSON.stringify(D.getDeckByRef(mine.ref!)) === JSON.stringify(mine.cards), 'the ref serves the same snapshot to any seat')

// a second save makes a NEW ref; the old snapshot still deals for a table already using it
const ra2 = D.saveDeck(A, STARTER)
ok(ra2.ok && ra2.value.ref !== mine.ref && D.getDeckByRef(mine.ref!) !== null, 'snapshots are immutable: a re-save mints a new ref')
D.resetDeck(A)
ok(D.getMyDeck(A).starter, 'reset = back to the starter')
ok(D.getDeckByRef('deck_zzzzzzzzzzzz') === null && D.getDeckByRef("x' OR 1=1") === null, 'unknown / junk ref = null')

try { accountsDb().close() } catch { /* */ }
try { unlinkSync(path) } catch { /* */ }
console.log(failures ? `\n${failures} FAILED, ${passes} passed` : `\nALL PASS (${passes})`)
if (failures) process.exit(1)
