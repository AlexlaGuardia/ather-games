// Run: npx tsx src/app/shimmer/open/shared/move-fx.test.ts
// BETA M292 s1: the moves JSON cleaner (every field in bounds, bad fields keep defaults), the key gate, the default families and
// the workbench collection (real moves, three groups, unique keys).
import { cleanEntry, cleanMoves, defaultEntry, defaultBaseFor, isMoveKey, savedMoveFx, MOVE_SHARED, MOVE_STATUS } from './move-fx'
import { FX_PRESETS } from './fx-pool-core'
import { benchMoves } from '../../dev/editors/moves-bench/move-list'
import { KEEPER_MOVES } from '../../play3d/keeper-moves'

let pass = 0
const fails: string[] = []
const ok = (c: unknown, m: string) => { if (c) pass++; else fails.push(m) }

// keys
ok(isMoveKey('keeper:gale-step') && isMoveKey('spirit:veil_strike'), 'keeper/spirit keys accepted')
ok(!isMoveKey('keeper:../x') && !isMoveKey('gun:x') && !isMoveKey('keeper:') && !isMoveKey(3), 'bad keys refused')

// cleaner
const e = cleanEntry({ status: 'locked', note: 'ok\nline', base: 'ring', fx: { count: 9999, life: [3, 1], color: ['#ff0000', 'nope'], dist: 'even', junk: 1 }, scale: 99, dur: -1, at: 'target', sound: 'cast-1' })
ok(e.status === 'locked', 'status kept')
ok(e.note === 'ok line', 'control chars stripped from note')
ok(e.base === 'ring' && e.fx.id === 'ring', 'base kept, fx id = base')
ok(e.fx.count === 256, 'count clamped to its declared max')
ok(e.fx.life[0] === 1 && e.fx.life[1] === 3, 'range sorted')
ok(e.fx.color[0] === FX_PRESETS.ring.color[0], 'bad colour pair keeps the base')
ok(e.fx.dist === 'even' && !('junk' in e.fx), 'enum kept, unknown dropped')
const sc = MOVE_SHARED.find(s => s.key === 'scale')!, du = MOVE_SHARED.find(s => s.key === 'dur')!
ok(sc.kind === 'num' && e.scale === sc.max, 'scale clamped to its declared max')
ok(du.kind === 'num' && e.dur === du.min, 'dur clamped to its declared min')
ok(e.at === 'target' && e.sound === 'cast-1', 'at + sound kept')
const bad = cleanEntry({ status: 'untuned', base: 'nope', at: 'moon', sound: 'a b<c>', scale: NaN })
ok(bad.status === 'tuned', 'a saved entry is never untuned (untuned = nothing saved)')
ok(bad.base === 'burst' && bad.at === 'hand' && bad.sound === '' && bad.scale === 0.6, 'bad fields keep defaults')
ok(cleanEntry(null).fx.count === FX_PRESETS.burst.count, 'null -> burst defaults')
ok(MOVE_STATUS.join() === 'untuned,tuned,locked', 'the three pills')
const m = cleanMoves({ 'keeper:x': { base: 'puff' }, 'bad key': {}, 'spirit:y': 5 })
ok(Object.keys(m).join() === 'keeper:x,spirit:y', 'cleanMoves keeps only valid keys')
ok(cleanMoves([1]) && Object.keys(cleanMoves([1])).length === 0, 'array -> empty')

// defaults
ok(defaultBaseFor('keeper:a', 'projectile') === 'sparks' && defaultBaseFor('spirit:a', 'flow') === 'swirl', 'default families by archetype/state')
ok(defaultBaseFor('keeper:a', 'nonsense') === 'burst', 'unknown tag -> burst')
const d = defaultEntry('keeper:a', 'projectile')
ok(d.status === 'untuned' && d.at === 'target' && d.fx.count === FX_PRESETS.sparks.count, 'default entry from the family')
ok(d.fx !== FX_PRESETS.sparks && d.fx.life !== FX_PRESETS.sparks.life, 'default entry is a copy (editing never mutates the preset)')
ok(savedMoveFx('keeper:definitely-not-saved') === null, 'unsaved -> null (game plays what it did)')

// collection
const L = benchMoves()
const keys = new Set(L.map(x => x.key))
ok(keys.size === L.length, 'unique keys')
ok(L.every(x => isMoveKey(x.key)), 'every key passes the save gate')
const tac = L.filter(x => x.group === 'tacticals'), sig = L.filter(x => x.group === 'signatures'), sp = L.filter(x => x.group === 'spirits')
ok(tac.length === KEEPER_MOVES.filter(k => k.tier === 'tactical').length && tac.length > 5, `tacticals = registry tacticals (${tac.length})`)
ok(sig.length === KEEPER_MOVES.filter(k => k.tier === 'ultimate').length && sig.length > 0, `signatures = registry ultimates (${sig.length})`)
ok(sp.length >= 8 && sp.every(x => x.list && x.element !== 'keeper'), `spirit movelists by species (${sp.length})`)
ok(L.filter(x => x.group !== 'spirits').every(x => KEEPER_MOVES.some(k => `keeper:${k.id}` === x.key && k.name === x.name)), 'keeper names are the registry names')

console.log(fails.length ? `❌ ${pass} passed, ${fails.length} FAILED` : `✅ ${pass} passed`)
for (const f of fails) console.log(`   · ${f}`)
process.exit(fails.length ? 1 : 0)
