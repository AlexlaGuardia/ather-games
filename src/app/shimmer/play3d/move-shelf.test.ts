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

let ok = 0, bad = 0
const chk = (n: string, c: boolean, x = '') => { c ? ok++ : (bad++, console.error('  FAIL:', n, x)) }

const store: Record<string, string> = {}
;(globalThis as unknown as { localStorage: unknown }).localStorage = {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => { store[k] = v },
  removeItem: (k: string) => { delete store[k] },
}
const wipe = () => { for (const k of Object.keys(store)) delete store[k] }

const KEEP_TACTICAL = ['Quickform', 'Threshold', 'Firewall', 'Mend', 'Waymark', 'Forked Bolt', 'Squall', 'Gale Cutter', 'Enlighten',
  'Stonewall', 'Keenshard', 'Meltbore', 'Shackle', 'Ice Dart', 'Pressure Lance', 'Hush', 'Tidal Arms']
const KEEP_ULTIMATE = ['Pillar Tomb', 'Monolith', 'Shatterfield', 'Grey Arena', 'Overpressure', 'Firestorm', 'Pyroclast',
  'Healing Stream', 'Exhale', 'Gate', 'Chain Lightning', 'Stormbank']
const names = (tier: string) => LIVE_KEEPER_MOVES.filter((m) => m.tier === tier).map((m) => m.name).sort()
const stateOf = (r: string) => RUNES.find((x) => x.id === r)!.state

console.log('\n── A. the live set is exactly Alex\'s keep list ──')
chk('★★ 17 live tacticals, exactly the keep list', names('tactical').join() === [...KEEP_TACTICAL].sort().join(), names('tactical').join())
chk('★★ 12 live ultimates, exactly the on-lane list', names('ultimate').join() === [...KEEP_ULTIMATE].sort().join(), names('ultimate').join())
chk('29 tacticals + 7 ultimates shelved (36)', KEEPER_MOVES.filter((m) => isShelved(m.id) && m.tier === 'tactical').length === 29
  && KEEPER_MOVES.filter((m) => isShelved(m.id) && m.tier === 'ultimate').length === 7 && SHELVED_MOVES.size === 36)
chk('every shelf entry is a real registry id (a typo would hide nothing)', [...SHELVED_MOVES].every((id) => !!moveById(id)))
chk('passives / traits / combos untouched', KEEPER_MOVES.filter((m) => !['tactical', 'ultimate'].includes(m.tier)).every((m) => !isShelved(m.id)))
chk('★ hidden, not deleted: the registry still holds every shelved move', KEEPER_MOVES.length === LIVE_KEEPER_MOVES.length + 36)
chk('every live tactical is one rune', LIVE_KEEPER_MOVES.filter((m) => m.tier === 'tactical').every((m) => m.runes.length === 1))
chk('every live ultimate is on its state lane (all its runes share one state)',
  LIVE_KEEPER_MOVES.filter((m) => m.tier === 'ultimate').every((m) => new Set(m.runes.map(stateOf)).size === 1))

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
  const s = starterFor([b.id]); chk(`${b.name}: Gregory's starter is live`, !!s && !isShelved(s), s)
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
  chk(`★ ${b.name}: exactly one live single-rune tactical of its own`, own.length === 1, own.map((m) => m.id).join())
  wipe()
  const seated = resolveLoadout([b.id], b.id, keeperBook([b.id])).slots[tIdx]
  chk(`★★ ${b.name}: a fresh keeper is born holding it (${seated})`, !!own[0] && seated === own[0].id)
}
console.log('  live ultimates per state lane:', Object.entries(perState).map(([s, n]) => `${s} ${n}`).join(' · '))
chk('every state lane has a live ultimate', Object.values(perState).every((n) => n >= 1))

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
saveBook({ learned: ['cordon'] })
saveLoadout(ALL_BANDS.map((k) => (k === 'ultimate' ? 'cordon' : null)))
let res2: ReturnType<typeof resolveLoadout> | null = null
try { res2 = resolveLoadout(['stone', 'metalergy'], 'stone', keeperBook(['stone', 'metalergy'])) } catch (e) { chk('resolve (shelved ultimate) does not throw', false, String(e)) }
chk('a save with a shelved ultimate (Cordon) resolves without a crash', !!res2 && res2.slots.length === ALL_BANDS.length)

console.log(`\nmove-shelf: ${ok} passed, ${bad} failed`)
process.exit(bad ? 1 : 0)
