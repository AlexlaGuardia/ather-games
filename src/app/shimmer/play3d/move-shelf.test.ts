// ── M406 THE VESSEL SHELF: 17 live tacticals, 12 live ultimates, the rest hidden (never deleted) ──
// Run: npx tsx src/app/shimmer/play3d/move-shelf.test.ts
// Alex 12-03: "too many moves too soon". One single-rune tactical per birth rune; the on-lane ultimates.

import { RUNES, runesOf, ELEMENTS } from './birth/runes.data'
import { KEEPER_MOVES, LIVE_KEEPER_MOVES, SHELVED_MOVES, isShelved, moveById, movesForRune, learnableMoves, MOVES_BY_RUNE } from './keeper-moves'
import { resolveLoadout, saveLoadout } from './loadout'
import { keeperBook, saveBook } from './book'
import { ALL_BANDS, laneRunes } from './cast'
import { TRADE_POOL, starterFor } from './scroll-market'
import { TEACHABLE, VESSEL_RACK_WORD_POOL } from './passage'
import { wordPool } from './vessel-drops'
import { baselineShelf } from '../open/shared/vessel-shelf'
import { saveStowed, loadStowed, grownLetters } from './vessels'
import { creationOptions } from './birth-pick'

let ok = 0, bad = 0
const chk = (n: string, c: boolean, x = '') => { c ? ok++ : (bad++, console.error('  FAIL:', n, x)) }

const store: Record<string, string> = {}
;(globalThis as unknown as { localStorage: unknown }).localStorage = {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => { store[k] = v },
  removeItem: (k: string) => { delete store[k] },
}
const wipe = () => { for (const k of Object.keys(store)) delete store[k] }

// M441 (Alex 12-05, Move Bench): Static Burst in, Forked Bolt to the shelf
const KEEP_TACTICAL = ['Quickform', 'Threshold', 'Firewall', 'Mend', 'Waymark', 'Static Burst', 'Squall', 'Gale Cutter', 'Enlighten',
  'Stonewall', 'Keenshard', 'Meltbore', 'Shackle', 'Ice Dart', 'Pressure Lance', 'Hush', 'Tidal Arms']
const KEEP_ULTIMATE = ['Pillar Tomb', 'Monolith', 'Shatterfield', 'Grey Arena', 'Overpressure', 'Firestorm', 'Pyroclast',
  'Healing Stream', 'Exhale', 'Gate', 'Chain Lightning', 'Stormbank', 'Flame Barrage',   // M453 s2: unshelved (Alex 12-05)
  // M406 s2 (moves.md re-letter, Alex in the Magii seat 2026-12-03): six came back on one state's column each
  'Living Fortress', 'Cyclone Cage', 'Healing Grove', 'Cordon', 'Vein Puppet', 'Monsoon Veil']
// the ruled letters, word for word from the moves.md block (sorted: order is not part of a requirement)
const RELETTER: Record<string, string[]> = {
  'living-fortress': ['barrier', 'gem'], 'cyclone-cage': ['tempest', 'star'], 'healing-grove': ['life', 'fluid'],
  'cordon': ['metalergy', 'illuminate'], 'vein-puppet': ['enchant', 'metalergy'], 'monsoon-veil': ['mist', 'lightning'],
}
const names = (tier: string) => LIVE_KEEPER_MOVES.filter((m) => m.tier === tier).map((m) => m.name).sort()
const stateOf = (r: string) => RUNES.find((x) => x.id === r)!.state
// ★ M441 (Alex 12-05): Forked Bolt went to the shelf for Static Burst (Static: a lost-state rune nobody is born with), so LIGHTNING is the
// one birth rune with no single-rune tactical of its own. Its creation list still holds the storm lane (Static Burst among them).
// Un-shelve Forked Bolt (or give Lightning a word) and this set must go empty, or C fails.
const NO_OWN = new Set(['lightning'])

console.log('\n── A. the live set is exactly Alex\'s keep list ──')
chk('★★ 17 live tacticals, exactly the keep list', names('tactical').join() === [...KEEP_TACTICAL].sort().join(), names('tactical').join())
chk('★★ 19 live ultimates, exactly the on-lane list + the six re-lettered', names('ultimate').join() === [...KEEP_ULTIMATE].sort().join(), names('ultimate').join())
chk('29 tacticals + 0 ultimates shelved (29)', KEEPER_MOVES.filter((m) => isShelved(m.id) && m.tier === 'tactical').length === 29
  && KEEPER_MOVES.filter((m) => isShelved(m.id) && m.tier === 'ultimate').length === 0 && SHELVED_MOVES.size === 29)
chk('★ Flame Barrage is OFF the shelf (M453 s2, Alex 12-05: unshelved as built) and live', !isShelved('flame-barrage') && LIVE_KEEPER_MOVES.some((m) => m.id === 'flame-barrage'))
for (const [id, want] of Object.entries(RELETTER))
  chk(`★★ ${id} carries the ruled letters`, [...(moveById(id)?.runes ?? [])].sort().join() === [...want].sort().join(), String(moveById(id)?.runes))
chk('★ Monsoon Veil no longer needs Vapor (a Scatter rune no keeper is born with)', !moveById('monsoon-veil')!.runes.includes('vapor'))
chk('every shelf entry is a real registry id (a typo would hide nothing)', [...SHELVED_MOVES].every((id) => !!moveById(id)))
chk('passives / traits / combos untouched', KEEPER_MOVES.filter((m) => !['tactical', 'ultimate'].includes(m.tier)).every((m) => !isShelved(m.id)))
chk('★ hidden, not deleted: the registry still holds every shelved move', KEEPER_MOVES.length === LIVE_KEEPER_MOVES.length + 29)
chk('every live tactical is one rune', LIVE_KEEPER_MOVES.filter((m) => m.tier === 'tactical').every((m) => m.runes.length === 1))
// M453 s2: Flame Barrage came back AS BUILT (Alex 12-05, moves.md:102), Star + Breeze, canon's own off-lane signature (moves.md:501,
// Veyra's "needs Breeze, developed"). It is the ONE live ultimate off a single state lane; any other is still a failure.
const OFF_LANE_RULED = new Set(['flame-barrage'])
chk('every live ultimate is on its state lane (all its runes share one state), but the ruled Flame Barrage',
  LIVE_KEEPER_MOVES.filter((m) => m.tier === 'ultimate' && !OFF_LANE_RULED.has(m.id)).every((m) => new Set(m.runes.map(stateOf)).size === 1))
chk('...and Flame Barrage keeps its ruled letters, Star + Breeze', [...moveById('flame-barrage')!.runes].sort().join() === 'breeze,star')

console.log('\n── B. nothing that OFFERS a move offers a shelved one ──')
const clean = (label: string, list: readonly { id: string }[]) => chk(`${label}: no shelved word`, list.every((m) => !isShelved(m.id)), list.filter((m) => isShelved(m.id)).map((m) => m.id).join())
clean('scroll rack pool (TRADE_POOL)', TRADE_POOL)
clean('the teacher (TEACHABLE)', TEACHABLE)
clean('the Passage vessel rack', VESSEL_RACK_WORD_POOL)
chk('the vessel counter shelf: no shelved word', baselineShelf().every((s) => !s.word || !isShelved(s.word)))
clean('the move book, every page', RUNES.flatMap((r) => MOVES_BY_RUNE[r.id] ?? []))
clean('movesForRune', RUNES.flatMap((r) => movesForRune(r.id)))
const birthable = ELEMENTS.flatMap((e) => runesOf(e.id))
for (const b of birthable) {
  clean(`${b.name}: learnable`, learnableMoves([b.id]))
  for (const tier of [0, 1, 2, 3] as const) { clean(`${b.name}: found bracelet t${tier}`, wordPool('bracelet', tier, b.id)); clean(`${b.name}: found glove t${tier}`, wordPool('focus', tier, b.id)) }
  const s = starterFor([b.id]); chk(`${b.name}: Gregory's starter is live`, NO_OWN.has(b.id) ? !s || !isShelved(s) : !!s && !isShelved(s), s)
}

console.log('\n── C. per birth rune: live tacticals on the element lane (>=3), live ultimates on the state lane ──')
const tIdx = ALL_BANDS.indexOf('tactical')
const perState: Record<string, number> = {}
for (const b of birthable) {
  const el = laneRunes(b.id, 'element'), st = laneRunes(b.id, 'state')
  const tac = LIVE_KEEPER_MOVES.filter((m) => m.tier === 'tactical' && m.runes.every((r) => el.has(r)))
  const ult = LIVE_KEEPER_MOVES.filter((m) => m.tier === 'ultimate' && m.runes.every((r) => st.has(r)))
  perState[b.state] = ult.length
  chk(`★ ${b.name}: >=3 live tacticals on its element lane (${tac.length})`, tac.length >= 3)
  const own = LIVE_KEEPER_MOVES.filter((m) => m.tier === 'tactical' && m.runes.join() === b.id)
  if (NO_OWN.has(b.id)) {
    chk(`★ ${b.name}: no live single-rune tactical of its own (M441)`, own.length === 0, own.map((m) => m.id).join())
    chk(`★ ${b.name}: Static Burst is on its creation list`, creationOptions(b.id, 'tactical').some((m) => m.id === 'static-burst'))
    continue
  }
  chk(`★ ${b.name}: exactly one live single-rune tactical of its own`, own.length === 1, own.map((m) => m.id).join())
  wipe()
  const seated = resolveLoadout([b.id], b.id, keeperBook([b.id])).slots[tIdx]
  chk(`★★ ${b.name}: a fresh keeper is born holding it (${seated})`, !!own[0] && seated === own[0].id)
}
console.log('  live ultimates per state lane:', Object.entries(perState).map(([s, n]) => `${s} ${n}`).join(' · '))
chk('every state lane has a live ultimate', Object.values(perState).every((n) => n >= 1))
// ★★ M406 s2 rule (Alex 12-03): every birth STATE keeps 3 ultimates from its own column. All six states present, each exactly 3.
const STATES = ['Solid', 'Compact', 'Ignite', 'Flow', 'Bind', 'Expanding']
chk('★★ six state lanes seen', STATES.every((st) => st in perState) && Object.keys(perState).length === 6, Object.keys(perState).join())
for (const st of STATES) chk(`★★ ${st}: exactly 3 live ultimates on its state lane (${perState[st]})`, perState[st] === 3)

console.log('\n── D. a save that holds a shelved move loads clean (kept castable: learned stays learned) ──')
wipe()
saveBook({ learned: ['flame-infusion', 'firewall'] })
const slots = ALL_BANDS.map((k) => (k === 'tactical' ? 'flame-infusion' : null))
saveLoadout(slots)
let res: ReturnType<typeof resolveLoadout> | null = null
try { res = resolveLoadout(['star'], 'star', keeperBook(['star'])) } catch (e) { chk('resolve does not throw', false, String(e)) }
chk('★★ a Star save binding Flame Infusion (shelved) keeps it seated', res?.slots[tIdx] === 'flame-infusion', String(res?.slots[tIdx]))
chk('...the slot is not blanked and carries no drop reason', !!res && res.why[tIdx] === null)
chk('...and every slot is a string or null (nothing undefined)', !!res && res.slots.length === ALL_BANDS.length && res.slots.every((s) => s === null || typeof s === 'string'))
chk('...while the move book still hides it', !MOVES_BY_RUNE.star.some((m) => m.id === 'flame-infusion') && !!moveById('flame-infusion'))
wipe()
saveBook({ learned: ['flame-barrage'] })
saveLoadout(ALL_BANDS.map((k) => (k === 'ultimate' ? 'flame-barrage' : null)))
let res2: ReturnType<typeof resolveLoadout> | null = null
try { res2 = resolveLoadout(['star', 'breeze'], 'star', keeperBook(['star', 'breeze'])) } catch (e) { chk('resolve (Flame Barrage save) does not throw', false, String(e)) }
chk('a save holding Flame Barrage (shelved until M453 s2) resolves without a crash', !!res2 && res2.slots.length === ALL_BANDS.length)

console.log('\n── E. a save holding a RE-LETTERED ultimate under its OLD letters still works (same id) ──')
// Cordon was Stone + Metalergy until 12-03. A keeper who learned it then, with only the old letters, keeps it.
wipe()
saveBook({ learned: ['cordon'] })
saveLoadout(ALL_BANDS.map((k) => (k === 'ultimate' ? 'cordon' : null)))
const uIdx = ALL_BANDS.indexOf('ultimate')
let res3: ReturnType<typeof resolveLoadout> | null = null
try { res3 = resolveLoadout(['stone', 'metalergy'], 'stone', keeperBook(['stone', 'metalergy'])) } catch (e) { chk('resolve (old-letter Cordon) does not throw', false, String(e)) }
chk('★ an old-letter Cordon save resolves without a crash', !!res3 && res3.slots.length === ALL_BANDS.length && uIdx >= 0)
// the vessel: a bracelet CUT for the old word is stored by id, so it still names a real move with the new letters
wipe()
saveStowed([{ kind: 'focus', gems: ['stone', 'metalergy'], move: 'cordon', tier: 1 }])
const back = loadStowed().find((v) => v.move === 'cordon')
chk('★★ a vessel cut for Cordon under the old letters still loads, still cut for Cordon', !!back, JSON.stringify(loadStowed()))
chk('★★ ...and its word resolves (moveById) to the live, re-lettered move', !!moveById('cordon') && !isShelved('cordon'))
const grown = grownLetters('cordon', 'metalergy')
chk('...its grown letters are the NEW ones (derived from the word, never stored)', grown.length > 0 && grown.every((r) => ['metalergy', 'illuminate'].includes(r)), grown.join())
for (const id of Object.keys(RELETTER)) chk(`${id}: a saved id resolves`, !!moveById(id) && LIVE_KEEPER_MOVES.some((m) => m.id === id))

console.log(`\nmove-shelf: ${ok} passed, ${bad} failed`)
process.exit(bad ? 1 : 0)
