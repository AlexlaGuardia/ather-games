// Magi deck saves on the server (BETA M390 s1) — run: npx tsx src/lib/accounts/magi-decks.test.ts
import { unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { _openAt, upsertGoogleAccount, accountsDb } from './db'
import * as P from './purse'
import * as C from './magi-collection'
import * as D from './magi-decks'
import { STARTER, HOUSE_IDS, deckSize } from '../../app/magii/lib/deck'
import { STARTER_GRID, ELEMENT_ORDER, ownsFrom, rowRune, GRID_LINES, cardName, type Grid, type GridSlot } from '../../app/magii/lib/deck-grid'
import { POOL, poolCard } from '../../app/magii/lib/packets'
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
P.migrate(A, 'magi:local', 4000)
let wild: { id: string; finish: string } | null = null
for (let i = 0; i < 60 && !wild; i++) {
  C.openPacket(A, makeRng(`m390-${i}`))
  wild = C.getCollection(A).cards.find(c => !HOUSE_IDS.has(c.id)) ?? null
}
ok(!!wild, 'A owns a non-house card')
// put the wild card's rune row in place of the house row of its element (row 0 or 1, whichever rune it differs from)
const w = poolCard(wild!.id)!
const ei = ELEMENT_ORDER.indexOf(w.element)
const ownsA = ownsFrom(C.getCollection(A).cards)
const grid: Grid = STARTER_GRID.slice()
const rowOf = (r: number) => ei * 6 + r * 3
const row = rowRune(grid, ei * 2) === w.rune ? 0 : 1
for (let c = 0; c < 3; c++) grid[rowOf(row) + c] = null
grid[rowOf(row)] = { id: wild!.id, finish: wild!.finish as GridSlot['finish'] }
// fill the rest of the row from what A owns of that rune; else fall back to a 1-card test of refusal only
const mates = POOL.filter(p => p.element === w.element && p.rune === w.rune && p.id !== wild!.id)
let full = true
mates.forEach((m, k) => {
  const f = (['plain', 'gleam', 'shimmer'] as const).find(f => ownsA(m.id, f))
  if (f) grid[rowOf(row) + 1 + k] = { id: m.id, finish: f }; else full = false
})
const other = rowRune(grid, ei * 2 + (1 - row))
if (other === w.rune) full = false

// B (owns nothing) cannot save A's grid: the server checks B's own collection
const rb = D.saveDeck(B, grid)
ok(!rb.ok && D.getMyDeck(B).starter, '★ a grid with cards you do not own is refused, nothing saved')
// forged finish: a shimmer of a house card nobody owns
const forged = STARTER_GRID.slice(); forged[0] = { ...forged[0]!, finish: 'shimmer' }
const rf = D.saveDeck(A, forged)
// the refusal reads the SIGNED owned line (M390 s2b 23852811a retired the old 'do not own' wording)
const forgedLine = GRID_LINES.slot(1, GRID_LINES.owned(cardName(forged[0]!.id), 'shimmer'))
ok(!rf.ok && rf.errors.includes(forgedLine) && D.getMyDeck(A).starter, `★ forged finish refused with the signed line, nothing saved: ${!rf.ok && rf.errors[0]}`)
ok(D.getMyDeck(A).starter && D.getMyDeck(A).grid?.length === 24, 'refused save left the starter (with its grid)')

// a legal save: the starter grid always; A's own grid when its packets made a full row
const legal = full ? grid : STARTER_GRID
const ra = D.saveDeck(A, legal)
ok(ra.ok && /^deck_[a-z0-9]{12}$/.test(ra.value.ref), '★ a legal grid saves under a ref')
const mine = D.getMyDeck(A)
ok(!mine.starter && mine.ref === (ra.ok ? ra.value.ref : '') && JSON.stringify(mine.grid) === JSON.stringify(legal), '★ reload keeps the grid')
ok(deckSize(mine.cards) === 96 && mine.cards.length === 24 && mine.cards.every(c => c.n === 4), '★ the saved play deck = 24 x4 = 96')
if (full) ok(mine.cards.some(c => c.id === wild!.id && c.n === 4), '★ a packet card owned once plays x4')
ok(JSON.stringify(D.getDeckByRef(mine.ref!)) === JSON.stringify(mine.cards), 'the ref serves the same snapshot to any seat')

// a second save makes a NEW ref; the old snapshot still deals for a table already using it
const ra2 = D.saveDeck(A, STARTER_GRID)
ok(ra2.ok && ra2.value.ref !== mine.ref && D.getDeckByRef(mine.ref!) !== null, 'snapshots are immutable: a re-save mints a new ref')
ok(!D.saveDeck(A, STARTER).ok, 'the s1 card-list shape is refused now (grid only)')
D.resetDeck(A)
ok(D.getMyDeck(A).starter, 'reset = back to the starter')
ok(D.getDeckByRef('deck_zzzzzzzzzzzz') === null && D.getDeckByRef("x' OR 1=1") === null, 'unknown / junk ref = null')
ok(D.ownedFinishes(B).length === 24 && D.ownedFinishes(A).length > 24, 'owned list: house 24 + packet cards')

try { accountsDb().close() } catch { /* */ }
try { unlinkSync(path) } catch { /* */ }
console.log(failures ? `\n${failures} FAILED, ${passes} passed` : `\nALL PASS (${passes})`)
if (failures) process.exit(1)
