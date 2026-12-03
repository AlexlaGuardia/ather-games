// Magi legal-deck rule + the deal from a built deck (BETA M390 s1) — run: npx tsx src/app/magii/lib/deck.test.ts
import { DECK, STARTER, HOUSE_IDS, ownedCounts, deckErrors, deckSize, buildDeckFromList, canonical, isDeckRef, builderRows } from './deck'
import { POOL } from './packets'
import { initGame } from './engine'
import { buildDeck, TAVERN_STANDARD } from './data'
import { makeRng } from './rng'

let failures = 0, passes = 0
const ok = (c: boolean, label: string) => { if (c) passes++; else { failures++; console.log(`  FAIL  ${label}`) } }

// the built game's numbers the rule is derived from
ok(buildDeck(TAVERN_STANDARD).length === DECK.size, `the built deck is ${DECK.size}`)
ok(HOUSE_IDS.size === 24 && STARTER.length === 24 && deckSize(STARTER) === DECK.size, 'starter = the house deck, 24 cards x 4 = 96')

// an EMPTY collection: the starter is legal, so anyone can host
const empty = ownedCounts([])
ok(deckErrors(STARTER, empty).length === 0, '★ empty collection: the starter deck is legal')
ok(builderRows(empty).length === 24, 'empty collection: the builder offers the 24 house cards')

// a non-house card you do not own is refused; owning it makes it legal
const wild = POOL.find(c => !HOUSE_IDS.has(c.id))!
const swap = [...STARTER.slice(1), { id: STARTER[0].id, n: 2 }, { id: wild.id, n: 2 }]
ok(deckSize(swap) === 96, 'swap deck is 96')
ok(deckErrors(swap, empty).some(e => e.includes(wild.id)), '★ an unowned card is refused')
const own2 = ownedCounts([{ id: wild.id, n: 2 }])
ok(deckErrors(swap, own2).length === 0, '★ owning 2 makes 2 copies legal')
ok(deckErrors(swap.map(c => c.id === wild.id ? { ...c, n: 3 } : c).concat(), own2).some(e => e.includes('you own 2')), '★ a forged count above what you own is refused')

// copies cap, size, shape
ok(ownedCounts([{ id: STARTER[0].id, n: 9 }]).get(STARTER[0].id) === DECK.maxCopies, 'owned + house capped at 4')
const five = [...STARTER.slice(2), { id: STARTER[0].id, n: 5 }, { id: STARTER[1].id, n: 3 }]
ok(deckErrors(five, ownedCounts([{ id: STARTER[0].id, n: 5 }])).some(e => e.includes('at most 4')), '★ more than 4 of a card is refused')
ok(deckErrors(STARTER.slice(1), empty).some(e => e.includes('96')), '★ a 92-card deck is refused')
ok(deckErrors([...STARTER, { id: STARTER[0].id, n: 1 }], empty).some(e => e.includes('twice')), 'a card listed twice is refused')
ok(deckErrors('nope', empty).length === 1 && deckErrors([{ id: 'x', n: 1 }], empty).length > 0, 'junk is refused')
ok(deckErrors(STARTER.map((c, i) => i === 0 ? { ...c, n: 3.5 } : c), empty).length > 0, 'a fractional count is refused')

// the deal: a built deck deals from its own cards, identically for the same seed + list, in any list order
const own = ownedCounts([{ id: wild.id, n: 4 }])
const deck = [...STARTER.slice(1), { id: wild.id, n: 4 }]
ok(deckErrors(deck, own).length === 0, 'deal deck legal')
const g1 = initGame({ name: 'mine', cards: deck }, 'seed-m390')
const g2 = initGame({ name: 'mine', cards: [...deck].reverse() }, 'seed-m390')
const all = (g: ReturnType<typeof initGame>) => [...g.players.flatMap(p => p.hand), ...g.deck]
ok(all(g1).length === 96, 'the table holds 96')
ok(JSON.stringify(all(g1).map(c => c.id)) === JSON.stringify(all(g2).map(c => c.id)), '★ same seed + same list (any order) = same deal')
ok(all(g1).filter(c => c.spirit === wild.spirit && c.rune === wild.rune && c.element === wild.element).length === 4, '★ the built deck is what gets dealt (4 of the swapped-in card)')
ok(!all(g1).some(c => c.id.startsWith(STARTER[0].id + '-')), 'the removed card is not in the deal')
ok(new Set(all(g1).map(c => c.id)).size === 96, 'every dealt card id is unique')
ok(buildDeckFromList(deck, makeRng('a')).length === 96 && canonical(deck)[0].id <= canonical(deck)[1].id, 'canonical order')

ok(isDeckRef('deck_abc123def456') && !isDeckRef('tavern') && !isDeckRef('deck_ABC123def456') && !isDeckRef('deck_abc'), 'deck refs')

console.log(failures ? `\n${failures} FAILED, ${passes} passed` : `\nALL PASS (${passes})`)
if (failures) process.exit(1)
