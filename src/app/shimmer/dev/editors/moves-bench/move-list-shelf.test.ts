// Run: npx tsx src/app/shimmer/dev/editors/moves-bench/move-list-shelf.test.ts
// BETA M426 split (Alex 12-05): the Workbench's IN GAME / ON THE SHELF groups. The oracle here walks the CAST PATHS the game runs
// (casting.ts press() for a keeper word a keeper can get on a vessel; clash-fight bondedMove for a spirit), not liveMoveKeys,
// so a move filed in the wrong group fails here.
import { benchMoves, liveMoveKeys, shelfOf, SHELVES, SHELF_LABEL, BENCH_FORMS } from './move-list'
import { creationOptions } from '../../../play3d/birth-pick'
import { RUNES } from '../../../play3d/birth/runes.data'
import { baselineShelf } from '../../../open/shared/vessel-shelf'
import { press, freshClock } from '../../../open/shared/casting'
import { castForMove } from '../../../play3d/cast'
import { bondedMove, KNOWN_ALL_LEVEL } from '../../../open/ather/clash-fight'
import { SPECIES_SIGNATURES } from '../../../engine/moves'
import type { Species } from '../../../spirits/spirit'

let pass = 0
const fails: string[] = []
const ok = (c: unknown, m: string) => { if (c) pass++; else fails.push(m) }

// ── the oracle: can a live caster cast it? ──
const obtainable = new Set<string>()
for (const r of RUNES) for (const k of ['tactical', 'ultimate'] as const) for (const m of creationOptions(r.id, k)) obtainable.add(m.id)
for (const it of baselineShelf()) if (it.word) obtainable.add(it.word)
const keeperCasts = (id: string) => obtainable.has(id) && press('tactical', id, freshClock(castForMove(id)), 1e12, 1e9).ok
const SPECIES = Object.keys(SPECIES_SIGNATURES) as Species[]
const spiritThrows = (id: string) => SPECIES.some(sp => ['base', 'mana', 'storm', 'earth', 'water'].some(f => bondedMove(sp, f as never, KNOWN_ALL_LEVEL, { id, twist: 0 }).id === id))
const reallyLive = (key: string) => { const [side, id] = key.split(':'); return side === 'keeper' ? keeperCasts(id) : spiritThrows(id) }

const L = benchMoves()
// every move in the right group, both ways
for (const m of L) ok(m.inGame === reallyLive(m.key), `${m.key} filed ${m.inGame ? 'In game' : 'On the shelf'} but the cast path says ${reallyLive(m.key) ? 'live' : 'not live'}`)
// the two groups partition the whole list
const by = SHELVES.map(s => L.filter(m => shelfOf(m) === s).length)
ok(by[0] + by[1] === L.length && by[0] > 0 && by[1] > 0, `groups ${by.join('+')} != ${L.length}`)
ok(SHELVES[0] === 'in-game' && SHELF_LABEL['in-game'] === 'In game' && SHELF_LABEL.shelf === 'On the shelf', 'in game first, Alex\'s words')
// every form the game has is walked
ok(BENCH_FORMS.length === 5, 'all five forms')
// pinned samples (a reading of today's wiring: Firewall is a creation tactical; Ember Trail has no sim shape; Freeze Lance is
// the water HIGH tier at lv 45, past the level the Clash reads a known list at)
const at = (k: string) => L.find(m => m.key === k)
ok(at('keeper:firewall')?.inGame === true, 'firewall in game')
ok(at('keeper:ember-trail')?.inGame === false, 'ember-trail on the shelf (unbuilt)')
ok(at('spirit:mana_pulse')?.inGame === true, 'mana pulse in game')
ok(at('spirit:freeze_lance')?.inGame === false, 'freeze lance on the shelf')
// derived, not listed: wiring a move (adding it to the live set) moves it group by itself
const live = liveMoveKeys()
const moved = benchMoves(new Set([...live, 'keeper:ember-trail'])).find(m => m.key === 'keeper:ember-trail')
ok(moved?.inGame === true, 'a newly live key moves to In game')
const dropped = benchMoves(new Set([...live].filter(k => k !== 'keeper:firewall'))).find(m => m.key === 'keeper:firewall')
ok(dropped?.inGame === false, 'a key no longer live moves to the shelf')

console.log(`move-list-shelf: ${pass} pass, ${fails.length} fail · in game ${by[0]} / on the shelf ${by[1]} / total ${L.length}`)
for (const f of fails.slice(0, 20)) console.log('  FAIL', f)
if (fails.length) process.exit(1)
