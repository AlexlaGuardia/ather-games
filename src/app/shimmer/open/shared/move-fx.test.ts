// Run: npx tsx src/app/shimmer/open/shared/move-fx.test.ts
// BETA M292 s1: the moves JSON cleaner (every field in bounds, bad fields keep defaults), the key gate, the default families and
// the workbench collection (real moves, three groups, unique keys).
import { cleanEntry, cleanMoves, defaultEntry, defaultBaseFor, isMoveKey, savedMoveFx, MOVE_SHARED, MOVE_STATUS, baseKeyOf, variantKeyFor, copySettings, spiritCastsIn } from './move-fx'
import { HIT_FEEL } from './hit-feel'
import { benchElements, soundOptions } from '../../dev/editors/moves-bench/move-list'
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

// ── s2 ──
// variants
ok(isMoveKey('keeper:static-burst~2') && isMoveKey('spirit:veil_strike~99'), 'variant keys accepted')
ok(!isMoveKey('keeper:x~0') && !isMoveKey('keeper:x~100') && !isMoveKey('keeper:x~') && !isMoveKey('keeper:x~2~3'), 'bad variant keys refused')
ok(baseKeyOf('keeper:static-burst~7') === 'keeper:static-burst' && baseKeyOf('spirit:a') === 'spirit:a', 'baseKeyOf strips the variant')
ok(variantKeyFor('keeper:a', {}) === 'keeper:a~2', 'first variant is ~2')
ok(variantKeyFor('keeper:a~2', { 'keeper:a~2': 1, 'keeper:a~3': 1 }) === 'keeper:a~4', 'next free variant, from a variant too')
ok(savedMoveFx('keeper:static-burst~2') === null, 'the game never reads a variant key')
// hit feel on an entry
const h = cleanEntry({ base: 'puff', hit: { stopMs: 9999, shakePx: -3, flash: 0, junk: 1 } })
ok(!!h.hit && h.hit.stopMs === 120 && h.hit.shakePx === 0 && h.hit.flash === 0, 'entry hit feel cleaned in bounds; flash 0 = off kept')
ok(h.hit!.shakeMs === HIT_FEEL.shakeMs, 'missing hit knobs keep the global table')
ok(cleanEntry({ base: 'puff' }).hit === undefined && cleanEntry({ hit: [1] }).hit === undefined, 'no hit object = no per-move feel')
// copy settings
const A = cleanEntry({ status: 'locked', note: 'A', base: 'ring', scale: 2, dur: 3, at: 'target', sound: 'a-snd', hit: { stopMs: 80 } })
const B = cleanEntry({ status: 'tuned', note: 'B', base: 'puff', scale: 0.4, sound: 'b-snd' })
const C2 = copySettings(A, B)
ok(C2.base === 'ring' && C2.scale === 2 && C2.dur === 3 && C2.at === 'target' && C2.hit?.stopMs === 80, 'copy takes the look + hit feel')
ok(C2.status === 'tuned' && C2.note === 'B' && C2.sound === 'b-snd', 'copy keeps the target move status, note, sound')
ok(copySettings(B, A).hit === undefined, 'copying from a move without hit feel drops it')
ok(C2.fx !== A.fx, 'copy does not share the preset object')
// spirit casts in a clash log
const log = [{ kind: 'start', side: 0 as const, move: 'melee' }, { kind: 'start', side: 1 as const, move: 'bonded', moveId: 'ember' }, { kind: 'hit', side: 1 as const, move: 'bonded', moveId: 'ember' }, { kind: 'start', side: 0 as const, move: 'bonded', moveId: 'gust' }]
const casts = spiritCastsIn(log, 0)
ok(casts.length === 2 && casts[0].key === "spirit:ember" && casts[0].side === 1 && casts[1].key === "spirit:gust", 'bonded starts only, in order, with side')
ok(spiritCastsIn(log, 2).length === 1 && spiritCastsIn(log, 4).length === 0, 'reads only from the new part of the log')
// chips + sound slot
const els = benchElements(benchMoves())
ok(els[0] === 'keeper' && els.length >= 4 && new Set(els).size === els.length, `element chips unique, keeper first (${els.join(',')})`)
ok(benchMoves().every(m => els.includes(m.element)), 'every move falls under a chip')
const so = soundOptions()
ok(so.some(o => o.id === 'move-static-burst-cast' && o.status === 'needed'), 'sound slot lists the M298 move ids with their status')

console.log(fails.length ? `❌ ${pass} passed, ${fails.length} FAILED` : `✅ ${pass} passed`)
for (const f of fails) console.log(`   · ${f}`)
process.exit(fails.length ? 1 : 0)
