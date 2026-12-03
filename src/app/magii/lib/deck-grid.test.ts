// Magi deck GRID rule (BETA M390 s2) — run: npx tsx src/app/magii/lib/deck-grid.test.ts
import { readFileSync } from 'node:fs'
import { DECK_LINES, GRID, GRID_LINES, STARTER_GRID, clearSlot, emptyGrid, filled, gridErrors, gridFromCards, gridToCards, ownsFrom, place, placeError, rowRune, slotElement, type Grid } from './deck-grid'
import { STARTER, deckSize } from './deck'
import { buildDeckFromList } from './deck'
import { makeRng } from './rng'

let failures = 0, passes = 0
const ok = (c: boolean, label: string) => { if (c) passes++; else { failures++; console.log(`  FAIL  ${label}`) } }

const none = ownsFrom([])
// slot geometry: 4 panels x 2 rows x 3
ok(GRID.slots === 24 && slotElement(0) === 'Mana' && slotElement(6) === 'Storm' && slotElement(23) === 'Water', 'slots: Mana 0-5, Storm 6-11, Earth 12-17, Water 18-23')

// the starter: the house deck, legal for an empty collection, deals 96 = each x4
ok(filled(STARTER_GRID) === 24, 'starter fills all 24')
ok(gridErrors(STARTER_GRID, none).length === 0, `★ starter grid is legal for an empty collection: ${gridErrors(STARTER_GRID, none)[0] ?? ''}`)
const cards = gridToCards(STARTER_GRID)
ok(cards.length === 24 && cards.every(c => c.n === 4) && deckSize(cards) === 96, '★ grid -> play deck = 24 cards x4 = 96')
ok(JSON.stringify(cards) === JSON.stringify(STARTER), 'starter grid deals the same 96 as the s1 starter')
ok(buildDeckFromList(cards, makeRng('x')).length === 96, 'the deal from it is 96')

// row lock: the first card locks the row's rune
let g: Grid = emptyGrid()
ok(rowRune(g, 0) === null, 'an empty row is unlocked')
g = place(g, 0, { id: 'mana-barrier-turtle', finish: 'plain' })
ok(rowRune(g, 0) === 'Barrier', '★ placing a card locks its row to its rune')
ok(placeError(g, 1, { id: 'mana-enchant-fox', finish: 'plain' }) === 'This row takes only Barrier.', '★ a wrong-rune card is refused in a locked row')
ok(placeError(g, 1, { id: 'mana-barrier-owl', finish: 'plain' }) === null, 'a same-rune card fits the row')
ok(placeError(g, 1, { id: 'mana-barrier-turtle', finish: 'plain' }) !== null, '★ the same card twice is refused')
ok(placeError(g, 3, { id: 'mana-barrier-owl', finish: 'plain' }) !== null, '★ the other row of an element may not take the same rune')
ok(placeError(g, 3, { id: 'mana-enchant-fox', finish: 'plain' }) === null, 'the other row takes another rune')
ok(placeError(g, 1, { id: 'storm-lightning-fox', finish: 'plain' }) !== null, '★ a Storm card is refused in a Mana slot')
ok(placeError(g, 1, { id: 'mana-life-fox', finish: 'plain' }, none) !== null, '★ a card you do not own is refused')
ok(placeError(g, 1, { id: 'mana-barrier-owl', finish: 'gleam' }, none) !== null, '★ a finish you do not own is refused')
ok(placeError(g, 1, { id: 'mana-barrier-owl', finish: 'gleam' }, ownsFrom([{ id: 'mana-barrier-owl', finish: 'gleam', n: 1 }])) === null, 'an owned gleam fills a slot')
g = clearSlot(g, 0)
ok(rowRune(g, 0) === null && placeError(g, 1, { id: 'mana-enchant-fox', finish: 'plain' }) === null, '★ clearing the last card unlocks the row')

// a packet card owned once plays x4
const life: Grid = STARTER_GRID.slice()
;['firefly', 'fox', 'owl'].forEach((sp, c) => { life[c] = { id: `mana-life-${sp}`, finish: 'plain' } })
const ownsLife = ownsFrom(['firefly', 'fox', 'owl'].map(sp => ({ id: `mana-life-${sp}`, finish: 'plain', n: 1 })))
ok(gridErrors(life, ownsLife).length === 0, '★ owned Wildwood Life row (1 copy each) is legal')
ok(gridErrors(life, none).length === 3, 'the same grid without owning them: 3 errors')
ok(gridToCards(life).find(c => c.id === 'mana-life-fox')?.n === 4, '★ owned once -> x4 in play')

// the server rule refuses each broken grid
const breakAt = (i: number, v: unknown) => { const x = STARTER_GRID.slice() as unknown[]; x[i] = v; return x }
ok(gridErrors(STARTER_GRID.slice(0, 23), none).length > 0, '23 slots refused')
ok(gridErrors(breakAt(5, null), none).length > 0, '★ an empty slot refused (save needs 24)')
ok(gridErrors(breakAt(1, { id: 'mana-enchant-fox', finish: 'plain' }), none).length > 0, '★ wrong rune in a locked row refused')
ok(gridErrors(breakAt(1, STARTER_GRID[0]), none).length > 0, '★ duplicate card refused')
const sameRune = STARTER_GRID.slice(); sameRune[3] = STARTER_GRID[0]; sameRune[4] = STARTER_GRID[1]; sameRune[5] = STARTER_GRID[2]
ok(gridErrors(sameRune, none).length > 0, '★ both rows of one element on one rune refused')
ok(gridErrors(breakAt(0, { id: 'storm-lightning-fox', finish: 'plain' }), none).length > 0, '★ wrong element refused')
ok(gridErrors(breakAt(0, { id: 'mana-barrier-turtle', finish: 'shimmer' }), none).length > 0, '★ unowned finish refused')
ok(gridErrors(breakAt(0, { id: 'mana-barrier-turtle', finish: 'plain', n: 4 }), none).length > 0, 'extra field refused')
ok(gridErrors(breakAt(0, { id: 'nope', finish: 'plain' }), none).length > 0, 'unknown card refused')
ok(gridErrors('x', none).length > 0 && gridErrors(null, none).length > 0, 'junk refused')

// an s1 saved list maps back to a grid when it fits
ok(JSON.stringify(gridToCards(gridFromCards(STARTER)!)) === JSON.stringify(STARTER), 's1 starter list -> grid')
ok(gridFromCards([{ id: STARTER[0].id, n: 96 }]) === null, 'an s1 list that does not fit -> null')

// SIGNED lines word for word (athernyx 0b505e0)
{
  const canon = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03g.md', 'utf8')
  const row = (id: string) => canon.split('\n').find(l => l.startsWith(`| \`${id}\``))?.split('|').map(c => c.trim()) ?? []
  ok(row('deck.err.notsaved')[4] === DECK_LINES.notSaved, `★ signed: ${DECK_LINES.notSaved}`)
  ok(row('deck.err.total')[4] === DECK_LINES.total(0, 0).replace('0 cards', '{size} cards').replace('has 0', 'has {n}'), `★ signed: ${row('deck.err.total')[4]}`)
  ok(row('deck.err.unknown')[4] === DECK_LINES.unknown, `★ signed: ${DECK_LINES.unknown}`)
  ok(row('deck.build')[4] === 'Build a deck', 'signed: Build a deck')
  ok(gridErrors(breakAt(5, null), none)[0] === 'A deck is 24 cards. This one has 23.', 'the empty-slot error is the signed total line')
}

// SIGNED grid lines word for word (athernyx f1240c9, batch 12-03h MAIN; deck.err.owned / deck.err.max RETIRED)
{
  const canon = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03h.md', 'utf8')
  ok(/SIGNED by Alex 2026-12-03: MAIN ships/.test(canon), 'batch 12-03h is signed')
  const main = (id: string) => canon.split('\n').find(l => l.startsWith(`| \`${id}\``))?.split('|').map(c => c.trim())[4] ?? '<missing>'
  const L = GRID_LINES
  const pairs: [string, string][] = [
    ['grid.copies', L.copies(-1).replace('-1', '{n}')],
    ['grid.pick', L.pick], ['grid.close', L.close], ['grid.hint', L.hint],
    ['grid.err.rune', L.rune('{rune}')], ['grid.err.runetaken', L.runeTaken('{rune}')],
    ['grid.err.element', L.element('{el}')], ['grid.err.dupe', L.dupe],
    ['grid.err.owned', L.owned('{card}', '{finish}')], ['grid.err.finish', L.finish],
    ['grid.err.slot', L.slot(-1, '{why}').replace('-1', '{n}')],
    ['grid.err.badcard', L.badCard(-1).replace('-1', '{n}')], ['grid.err.field', L.badCard(-1).replace('-1', '{n}')],
  ]
  for (const [id, line] of pairs) ok(main(id) === line, `★ signed ${id}: ${line}`)
  // the lines as the grid really fires them: words, never raw ids
  const g2 = place(emptyGrid(), 0, { id: 'mana-barrier-turtle', finish: 'plain' })
  ok(placeError(g2, 1, { id: 'mana-enchant-fox', finish: 'plain' }) === 'This row takes only Barrier.', 'fired: rune line')
  ok(placeError(g2, 3, { id: 'mana-barrier-owl', finish: 'plain' }) === 'Barrier already has a row here.', 'fired: rune-taken line')
  ok(placeError(g2, 1, { id: 'mana-barrier-owl', finish: 'gleam' }, none) === 'You do not have the gleam Barrier · Owl.', `fired: owned line (${placeError(g2, 1, { id: 'mana-barrier-owl', finish: 'gleam' }, none)})`)
  ok(placeError(g2, 1, { id: 'mana-barrier-owl', finish: 'gold' as never }) === 'That finish is not in the game.', 'fired: finish line')
  ok(gridErrors(breakAt(0, { id: 'mana-barrier-turtle', finish: 'plain', n: 4 }), none)[0] === 'Slot 1 does not hold a card.', 'fired: field line')
  ok(gridErrors(breakAt(1, STARTER_GRID[0]), none)[0] === 'Slot 2. That card is already in the deck.', `fired: slot prefix (${gridErrors(breakAt(1, STARTER_GRID[0]), none)[0]})`)
  ok(!/[a-z]+-[a-z]+-[a-z]+/.test(gridErrors(breakAt(0, { id: 'mana-barrier-turtle', finish: 'shimmer' }), none).join(' ')), 'no raw card id in a refusal')
}

console.log(failures ? `\n${failures} FAILED, ${passes} passed` : `\nALL PASS (${passes})`)
if (failures) process.exit(1)
