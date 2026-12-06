// BETA M490 FIX s2: the host's sleeve rides on the table's deck field. run: npx tsx src/app/magii/lib/host-sleeve.test.ts
import { bringDeck, splitHostDeck, serverClean, SERVER_MAX } from './host-sleeve'
import { SLEEVES } from './store'
let fail = 0, n = 0
const check = (m: string, c: boolean, d = '') => { n++; if (!c) { fail++; console.log(`FAIL ${m} ${d}`) } }
const REF = 'deck_abcdef123456'   // lib/deck REF_RE: deck_ + 12
// the joiner flow, end to end: the host sends bringDeck(...), the server cleans + keeps it, a joiner (any deck, any sleeve) gets it back
const table = (hostDeck: string, hostSleeve: string) => serverClean(bringDeck(hostDeck, hostSleeve))
for (const s of SLEEVES) for (const deck of ['tavern', 'wildwood', 'aeterna', REF]) {
  const got = splitHostDeck(table(deck, s.id))
  check(`a joiner reads the host's deck + sleeve (${deck}, ${s.id})`, got.collection === deck && got.sleeve === s.id, JSON.stringify(got))
}
check('classic sends the deck alone (what the table got before)', bringDeck('tavern', 'classic') === 'tavern' && bringDeck(REF, 'classic') === REF)
check('no sleeve / unknown sleeve = the deck alone', bringDeck('tavern', null) === 'tavern' && bringDeck('tavern', 'plaid') === 'tavern')
check('every sleeve fits the server param with a deck ref', SLEEVES.every(s => bringDeck(REF, s.id).length <= SERVER_MAX))
const long = 'x'.repeat(SERVER_MAX - 3)
check('a field that would not fit whole is sent without the sleeve (never cut)', bringDeck(long, 'crimson') === long)
check('an old table (no suffix) = classic, deck untouched', JSON.stringify(splitHostDeck('wildwood')) === '{"collection":"wildwood","sleeve":"classic"}')
check('null field stays null', splitHostDeck(null).collection === null && splitHostDeck(null).sleeve === 'classic')
check('an unknown tail is part of the deck, not a sleeve', splitHostDeck('tavern__plaid').collection === 'tavern__plaid' && splitHostDeck('tavern__plaid').sleeve === 'classic')
check('the server cleaning matches main.py (bad chars out, 32 max, empty = tavern)', serverClean('ta v!ern') === 'tavern' && serverClean('') === 'tavern' && serverClean('a'.repeat(40)).length === 32)
console.log(`host-sleeve: ${n - fail}/${n} pass`)
if (fail) process.exit(1)
