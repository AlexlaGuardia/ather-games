// BETA M453 s3: FLAME BARRAGE IS REACHABLE IN THE ULTIMATE SLOT. Run: npx tsx src/app/shimmer/play3d/flame-barrage-slot.test.ts
//
// s2 (4d877906) unshelved Flame Barrage as built (Alex 12-05, athernyx a61ca85): Star + Breeze, two different STATES, so no
// birth rune's state lane holds both letters. The build's lane fence (cast.ts eligibleMoves, held narrow by Alex 08-26) and
// the focus's gem fence (gems.ts bindLetters) both refused it, so a Star + Breeze save holding it loaded with an EMPTY
// ultimate slot ('dropped'). Canon (runes.md "WHAT OFF-LANE DEVELOPMENT GRANTS", RULED 08-26; moves.md:501) names it THE
// off-lane signature: Veyra is Star-born and Flame Barrage needs Breeze, developed. The fix is one ruled id
// (keeper-moves.ts RULED_OFF_LANE) passing the lane fence on canon's own gate: the keeper CARRIES every rune it is written in.
// Every other move keeps the lane rule exactly (section 3).
import { resolveLoadout, LOADOUT_KEY } from './loadout'
import { keeperBook } from './book'
import { canSlot, eligibleMoves } from './cast'
import { bindLetters, VESSELS_KEY, WORN_WORD_KEY, EMPTY_LETTERS } from './gems'
import { KEEPER_MOVES, LIVE_KEEPER_MOVES, RULED_OFF_LANE, moveById } from './keeper-moves'
import { RUNES } from './birth/runes.data'
import { keeperKey } from '@/lib/keeper-local'

let ok = 0, bad = 0
const chk = (name: string, cond: boolean, extra = '') => {
  if (cond) { ok++; console.log(`  ok   ${name}`) } else { bad++; console.log(`  FAIL: ${name} ${extra}`) }
}
const store: Record<string, string> = {}
;(globalThis as unknown as { localStorage: unknown }).localStorage = {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => { store[k] = v },
  removeItem: (k: string) => { delete store[k] },
}
const clear = () => { for (const k of Object.keys(store)) delete store[k] }
const ULT = 1   // ALL_BANDS = ['tactical', 'ultimate']
/** a save holding Flame Barrage on a worn focus, written in its two letters */
const saveHolding = (birth: string) => {
  clear()
  store[keeperKey(LOADOUT_KEY)] = JSON.stringify([null, 'flame-barrage'])
  store[keeperKey(WORN_WORD_KEY)] = JSON.stringify({ bracelet: null, focus: 'flame-barrage' })
  const letters = birth === 'breeze' ? ['breeze', 'star'] : ['star', 'breeze']
  store[keeperKey(VESSELS_KEY)] = JSON.stringify({ bracelet: [], focus: letters })
}
const load = (owned: string[], birth: string) => resolveLoadout(owned, birth, keeperBook(owned))

console.log('\n── 1. a Star + Breeze save holding Flame Barrage keeps it on load ──')
for (const birth of ['star', 'breeze']) {
  saveHolding(birth)
  const r = load(['star', 'breeze'], birth)
  chk(`★★ ${birth}-born, carries Star + Breeze: the ultimate slot is still Flame Barrage after a reload`,
    r.slots[ULT] === 'flame-barrage' && r.why[ULT] === null, `${JSON.stringify(r)}`)
  chk(`${birth}-born: canSlot says yes`, canSlot(['star', 'breeze'], birth, ULT, 'flame-barrage', keeperBook(['star', 'breeze'])))
  chk(`${birth}-born: a second reload agrees (nothing was rewritten away)`, load(['star', 'breeze'], birth).slots[ULT] === 'flame-barrage')
}
saveHolding('star')
chk('★ Veyra\'s own path: the focus takes the Breeze gem (bindLetters does not refuse the off-lane letter)',
  bindLetters({ bag: { star: 1, breeze: 1 }, vessels: { ...EMPTY_LETTERS.vessels } }, 'focus', moveById('flame-barrage')!, 'star') !== null)

console.log('\n── 2. canon\'s gate still holds: CARRY every rune, and only in the ultimate band ──')
saveHolding('star')
chk('★ Star-born WITHOUT Breeze: dropped (the move is written in a rune they do not carry)',
  load(['star'], 'star').slots[ULT] === null && load(['star'], 'star').why[ULT] === 'dropped')
saveHolding('breeze')
chk('★ Breeze-born WITHOUT Star: dropped', load(['breeze'], 'breeze').slots[ULT] === null)
chk('never in the tactical band', !canSlot(['star', 'breeze'], 'star', 0, 'flame-barrage', keeperBook(['star', 'breeze'])))
clear()
chk('a keeper who never learned it does not get it handed by the runes alone (the book still gates it)',
  !eligibleMoves(['star', 'breeze'], 'star', 'ultimate', keeperBook(['star', 'breeze'])).some((m) => m.id === 'flame-barrage'))
chk('★ the focus refuses a Breeze gem for any OTHER star-born ultimate (bindLetters fence intact)',
  bindLetters({ bag: { star: 1, breeze: 1, life: 1 }, vessels: { ...EMPTY_LETTERS.vessels } }, 'focus', moveById('exhale')!, 'star') === null)
chk('the bracelet never takes Flame Barrage\'s off-lane letters (only the focus does)',
  bindLetters({ bag: { star: 1, breeze: 1 }, vessels: { ...EMPTY_LETTERS.vessels } }, 'bracelet', moveById('flame-barrage')!, 'star') === null)

console.log('\n── 3. the lane rule is NOT loosened for any other move ──')
chk('★★ exactly ONE ruled off-lane id, and it is Flame Barrage', RULED_OFF_LANE.size === 1 && RULED_OFF_LANE.has('flame-barrage'))
// Every other ultimate, for every birth rune whose state lane does NOT hold all its letters: the keeper CARRIES every rune of
// it (birth + the move's runes, the very gate Flame Barrage passes on) and a save holds it. The lane fence must still drop it.
const stateOf = (id: string) => RUNES.find((r) => r.id === id)?.state
let probed = 0
const leaked: string[] = []
for (const m of KEEPER_MOVES.filter((x) => x.tier === 'ultimate' && x.id !== 'flame-barrage' && x.runes.length > 0)) {
  for (const b of RUNES.map((r) => r.id)) {
    if (m.runes.every((r) => stateOf(r) === stateOf(b))) continue   // on this birth's lane: not the question
    clear()
    store[keeperKey(LOADOUT_KEY)] = JSON.stringify([null, m.id])
    store[keeperKey(WORN_WORD_KEY)] = JSON.stringify({ bracelet: null, focus: m.id })
    probed++
    if (load([...new Set([b, ...m.runes])], b).slots[ULT] === m.id) leaked.push(`${m.id}@${b}`)
  }
}
chk(`★★ no other off-lane ultimate survives a load (${probed} probed)`, probed > 0 && leaked.length === 0, leaked.join())
chk('Flame Barrage is live (s2 unshelve stands)', LIVE_KEEPER_MOVES.some((m) => m.id === 'flame-barrage'))

console.log(`\n${ok} ok, ${bad} failed`)
if (bad) process.exit(1)
