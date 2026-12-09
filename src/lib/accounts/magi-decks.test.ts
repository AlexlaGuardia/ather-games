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

// ── M511 s1: several saved decks, one active ──
{
  const C2 = upsertGoogleAccount('g-deck-c', null, null).user_id
  // a pre-M511 account (one saved deck in magi_deck_current, no list yet) migrates to deck 1, active
  const pre = 'deck_pre000000000'
  accountsDb().prepare('INSERT INTO magi_decks (ref, user_id, cards, at, grid) VALUES (?, ?, ?, ?, ?)').run(pre.slice(0, 17), C2, JSON.stringify(STARTER), 1, JSON.stringify(STARTER_GRID))
  accountsDb().prepare('INSERT INTO magi_deck_current (user_id, ref) VALUES (?, ?)').run(C2, pre.slice(0, 17))
  const l0 = D.listDecks(C2)
  ok(l0.length === 1 && l0[0].n === 1 && l0[0].active && l0[0].ref === pre.slice(0, 17) && l0[0].name === 'Deck 1', '★ migration: the one existing deck becomes deck 1, active')
  ok(D.getMyDeck(C2).ref === pre.slice(0, 17), 'migration leaves the dealt deck unchanged')
  // a fresh account: deck 1 = starter, active
  const E = upsertGoogleAccount('g-deck-e', null, null).user_id
  const e0 = D.listDecks(E)
  ok(e0.length === 1 && e0[0].starter && e0[0].active && e0[0].grid.length === 24, 'a fresh account has deck 1 = the starter, active')
  const n2 = D.newDeck(E, 'Storm rush')
  ok(n2.ok && n2.value.length === 2 && n2.value[1].n === 2 && n2.value[1].name === 'Storm rush' && !n2.value[1].active, '★ new deck 2, named, not active')
  ok(!D.newDeck(E, '   ').ok && !D.newDeck(E, 'x'.repeat(21)).ok && !D.newDeck(E, 7).ok, 'blank / too long / non-string names refused')
  ok(D.cleanDeckName('  a\u0000b\u202e  c ') === 'ab c', 'control + bidi chars stripped from a name')
  // save into deck 2 (not active): current stays the starter
  const s2 = D.saveDeck(E, STARTER_GRID, 2)
  ok(s2.ok && D.getMyDeck(E).starter, 'saving a non-active deck does not change what the table deals')
  const a2 = D.setActiveDeck(E, 2)
  ok(a2.ok && a2.value.find(d => d.n === 2)!.active && !a2.value.find(d => d.n === 1)!.active, '★ set active: exactly one active deck')
  ok(s2.ok && D.getMyDeck(E).ref === s2.value.ref, '★ the active deck is what the table deals (magi_deck_current follows it)')
  ok(D.renameDeck(E, 2, 'Tide').ok && D.listDecks(E)[1].name === 'Tide', 'rename')
  ok(!D.renameDeck(E, 9, 'x').ok && !D.setActiveDeck(E, 9).ok && !D.setActiveDeck(E, '2').ok, 'unknown / non-integer deck refused')
  ok(!D.saveDeck(E, STARTER_GRID, 9).ok, 'save into a missing deck refused')
  // saving the active deck (no n) moves current with it
  const s3 = D.saveDeck(E, STARTER_GRID)
  ok(s3.ok && s3.value.n === 2 && D.getMyDeck(E).ref === s3.value.ref, 'a save with no n goes to the ACTIVE deck')
  ok(D.setActiveDeck(E, 1).ok && D.getMyDeck(E).starter, 'back to deck 1 (starter) = no current row = starter deals')
  // M511 s2: delete
  {
    const F = upsertGoogleAccount('g-deck-del', null, null).user_id
    ok(!D.deleteDeck(F, 1).ok && (D.deleteDeck(F, 1) as { errors: string[] }).errors[0] === 'last deck' && D.listDecks(F).length === 1, '★ the LAST deck cannot be deleted')
    D.newDeck(F); D.newDeck(F)
    const sv = D.saveDeck(F, STARTER_GRID, 2)
    ok(D.deleteDeck(F, 3).ok && D.listDecks(F).map(d => d.n).join() === '1,2' && D.listDecks(F)[0].active, '★ delete a non-active deck: gone, active unchanged')
    ok(!D.deleteDeck(F, 3).ok && !D.deleteDeck(F, '2').ok && !D.deleteDeck(F, 1.5).ok, 'unknown / non-integer deck refused')
    D.setActiveDeck(F, 2)
    ok(sv.ok && D.getMyDeck(F).ref === sv.value.ref, 'deck 2 active deals its ref')
    const dl = D.deleteDeck(F, 2)
    ok(dl.ok && dl.value.length === 1 && dl.value[0].n === 1 && dl.value[0].active && D.getMyDeck(F).starter, '★ delete the ACTIVE deck: another becomes active and is what deals (here the starter)')
    ok(sv.ok && D.getDeckByRef(sv.value.ref) !== null, 'the deleted deck\'s snapshot stays readable (tables dealt from it)')
    D.newDeck(F); const s5 = D.saveDeck(F, STARTER_GRID, 2); D.newDeck(F); D.setActiveDeck(F, 3)
    ok(D.deleteDeck(F, 3).ok && D.listDecks(F).find(d => d.active)?.n === 1, 'the LOWEST remaining deck becomes active')
    D.setActiveDeck(F, 2); D.deleteDeck(F, 1)
    ok(s5.ok && D.listDecks(F).length === 1 && D.listDecks(F)[0].active && D.getMyDeck(F).ref === s5.value.ref && !D.deleteDeck(F, 2).ok, 'deck 1 deleted, deck 2 stays active; now it is the last and refused')
    ok(!D.deleteDeck(E, 99).ok, 'another account\'s / missing deck refused')
  }
  for (let i = 0; i < 10; i++) D.newDeck(E)
  ok(D.listDecks(E).length === D.MAX_DECKS && !D.newDeck(E).ok, `at most ${D.MAX_DECKS} decks`)
  ok(D.listDecks(E)[2].name === 'Deck 3', 'a default name is Deck {n}')
  // a forged illegal grid into deck 2 is refused, deck 2 unchanged
  const before = D.listDecks(E)[1].ref
  const forged2 = STARTER_GRID.slice(); forged2[0] = forged2[6]
  ok(!D.saveDeck(E, forged2, 2).ok && D.listDecks(E)[1].ref === before, '★ a forged illegal grid into another deck is refused, nothing written')
}

try { accountsDb().close() } catch { /* */ }
try { unlinkSync(path) } catch { /* */ }
console.log(failures ? `\n${failures} FAILED, ${passes} passed` : `\nALL PASS (${passes})`)
if (failures) process.exit(1)
