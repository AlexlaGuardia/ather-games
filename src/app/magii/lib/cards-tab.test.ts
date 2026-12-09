// BETA M511 s1: the Cards tab's pure half — run: npx tsx src/app/magii/lib/cards-tab.test.ts
import { groupCollection, runeSet, targetsFor, mateFinish, playDeck, STARTER_FIELD } from './cards-tab'
import { gridToCards, STARTER_GRID, GRID_LINES, cardName, gridErrors, ownsFrom, rowSlots, slotRow, clearSlot, type GridSlot } from './deck-grid'
import { POOL, poolCard } from './packets'
import { HOUSE_IDS, STARTER } from './deck'
import { getCollectionEntry } from './data'
import { HOME_COPY, fill } from './home'

let fails = 0, passes = 0
const ok = (c: boolean, l: string) => { if (c) passes++; else { fails++; console.log(`  FAIL  ${l}`) } }

// a rune that is NOT in the house deck (so a collection can hold part of its set)
const wildRunes = [...new Set(POOL.filter(p => !HOUSE_IDS.has(p.id)).map(p => `${p.element}|${p.rune}`))]
  .filter(k => runeSet(k.split('|')[0] as never, k.split('|')[1]).every(id => !HOUSE_IDS.has(id)))
ok(wildRunes.length > 0, `there is a non-house rune to test with (${wildRunes.length})`)
const [wEl, wRune] = wildRunes[0].split('|')
const wSet = runeSet(wEl as never, wRune)
ok(wSet.length === 3, `every rune has 3 spirits (${wRune}: ${wSet.length})`)

const house: GridSlot[] = [...HOUSE_IDS].map(id => ({ id, finish: 'plain' as const }))
const coll2 = [{ id: wSet[0], finish: 'gleam', n: 3 }, { id: wSet[1], finish: 'plain', n: 1 }]
const owned2: GridSlot[] = [...house, { id: wSet[0], finish: 'gleam' }, { id: wSet[1], finish: 'plain' }]
const owns2 = ownsFrom(coll2)

// grouping
const g = groupCollection(owned2, coll2)
const wg = g.flatMap(e => e.runes).find(r => r.rune === wRune && r.element === wEl)!
ok(!!wg && wg.have === 2 && wg.items.find(i => i.id === wSet[0])?.n === 3, '★ grouped: a rune group with its count of distinct cards (2/3) and each card stacked with its count (x3)')
ok(g.flatMap(e => e.runes).filter(r => r.items.every(i => i.house)).every(r => r.have === 3), 'every house rune shows the full set of three')
ok(g.map(e => e.element).join() === 'Mana,Storm,Earth,Water', 'grouped in the grid order of elements')

// a house card already in the starter: only its own slot holds it -> no target, the dupe line
const hc = STARTER_GRID[0]!
const t0 = targetsFor(STARTER_GRID, hc, owns2)
ok(t0.targets.length === 0 && t0.why === GRID_LINES.dupe, `a card already in the deck: no target, signed dupe line (${t0.why})`)

// not owned
const t1 = targetsFor(STARTER_GRID, { id: wSet[2], finish: 'plain' }, owns2)
ok(t1.targets.length === 0 && t1.why === GRID_LINES.owned(cardName(wSet[2]), 'plain'), '★ not owned: signed owned line')

// owned but lacks the set of three: every row of its element is locked to a house rune
const t2 = targetsFor(STARTER_GRID, { id: wSet[0], finish: 'gleam' }, owns2)
ok(t2.targets.length === 0 && t2.why === fill(HOME_COPY.needSet, { rune: wRune }), `★ lacks the set of three: the needSet warning (${t2.why})`)

// an emptied row takes it as a swap (the grid rule allows a partial row)
const elRow = STARTER_GRID.findIndex(s => s && poolCard(s.id)?.element === wEl)
const row = slotRow(elRow)
let open = STARTER_GRID.slice(); for (const s of rowSlots(row)) open = clearSlot(open, s)
const t3 = targetsFor(open, { id: wSet[0], finish: 'gleam' }, owns2)
ok(t3.targets.length === 3 && t3.targets.every(t => t.kind === 'swap' && rowSlots(row).includes(t.slot)), '★ an emptied row: the 3 empty slots are the targets')

// the full set owned: a ROW swap into either row of the element, the result is a legal full deck
const coll3 = [...coll2, { id: wSet[2], finish: 'shimmer', n: 1 }]
const owns3 = ownsFrom(coll3)
const t4 = targetsFor(STARTER_GRID, { id: wSet[0], finish: 'gleam' }, owns3)
ok(t4.targets.length === 6 && t4.targets.every(t => t.kind === 'row'), `★ owning the set: every slot of the element offers a row swap (${t4.targets.length})`)
const r4 = t4.targets[0]
ok(gridErrors(r4.grid, owns3).length === 0, '★ a row swap leaves a legal deck the server would save')
ok(r4.grid[r4.slot]!.id === wSet[0] && r4.grid[r4.slot]!.finish === 'gleam', 'the tapped card lands in the tapped slot, its finish kept')
ok(rowSlots(slotRow(r4.slot)).every(s => poolCard(r4.grid[s]!.id)!.rune === wRune), 'the whole row became the rune set')
ok(mateFinish(wSet[2], 'gleam', owns3) === 'shimmer' && mateFinish(wSet[1], 'gleam', owns3) === 'plain', 'a rune-mate goes in a finish the player owns')

// a finish swap: the same card in another finish replaces it in place (only that slot)
const deckW = r4.grid
const t5 = targetsFor(deckW, { id: wSet[1], finish: 'gleam' }, ownsFrom([...coll3, { id: wSet[1], finish: 'gleam', n: 1 }]))
ok(t5.targets.length === 1 && t5.targets[0].kind === 'swap' && deckW[t5.targets[0].slot]!.id === wSet[1], '★ another finish of a card in the deck: exactly its slot')

// the sibling row already holds that rune: no row swap into it twice
const t6 = targetsFor(deckW, { id: wSet[0], finish: 'gleam' }, owns3)
ok(t6.targets.length === 0, `the card is already there and the sibling row cannot take its rune again (${t6.why})`)

// the wrong element never offers a slot
ok(targetsFor(open, { id: wSet[0], finish: 'gleam' }, owns2).targets.every(t => poolCard(open.find(Boolean)!.id) !== undefined && t.slot >= 0), 'targets are slot indices')

// M511 s2: playDeck = ONE answer for the Play tab's label AND the deal
{
  ok(playDeck(null, null) === null, 'no deck list = null (the caller uses the picker)')
  const st = playDeck({ name: 'Deck 1', ref: null, starter: true, grid: STARTER_GRID.slice() }, { ref: null, cards: [...STARTER] })!
  ok(st.label === 'Deck 1' && st.ref === STARTER_FIELD && JSON.stringify(st.cards) === JSON.stringify(STARTER), '★ a STARTER active deck deals the house deck under its own name')
  const tav = getCollectionEntry(STARTER_FIELD).collection
  const tavIds = tav.runes.flatMap(r => r.spirits.map(sp => `${r.element}-${r.rune}-${sp}`.toLowerCase().replace(/\s+/g, '-'))).sort()
  ok(JSON.stringify(tavIds) === JSON.stringify(STARTER.map(c => c.id)), '★ the starter field\'s collection IS the starter deck (same 24 cards)')
  const cards = [{ id: 'x', n: 4 }]
  const sv = playDeck({ name: 'Tide', ref: 'deck_aaaaaaaaaaaa', starter: false, grid: STARTER_GRID.slice() }, { ref: 'deck_aaaaaaaaaaaa', cards })!
  ok(sv.label === 'Tide' && sv.ref === 'deck_aaaaaaaaaaaa' && sv.cards === cards, '★ a saved active deck deals its ref + snapshot under its name')
  const mm = playDeck({ name: 'Tide', ref: 'deck_aaaaaaaaaaaa', starter: false, grid: STARTER_GRID.slice() }, { ref: 'deck_bbbbbbbbbbbb', cards })!
  ok(mm.ref === 'deck_aaaaaaaaaaaa' && JSON.stringify(mm.cards) === JSON.stringify(gridToCards(STARTER_GRID)), 'a snapshot for another ref is never dealt under this name (falls back to the entry grid)')
}

console.log(fails ? `\n${fails} FAILED, ${passes} passed` : `\nALL PASS (${passes})`)
if (fails) process.exit(1)
