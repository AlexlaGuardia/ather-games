// Run: npx tsx src/app/shimmer/open/shared/move-fx.test.ts
// BETA M292 s1: the moves JSON cleaner (every field in bounds, bad fields keep defaults), the key gate, the default families and
// the workbench collection (real moves, three groups, unique keys).
import { cleanEntry, cleanMoves, defaultEntry, defaultBaseFor, isMoveKey, savedMoveFx, MOVE_SHARED, MOVE_STATUS, baseKeyOf, variantKeyFor, copySettings, spiritCastsIn } from './move-fx'
import { HIT_FEEL } from './hit-feel'
import { benchElements, soundOptions } from '../../dev/editors/moves-bench/move-list'
import { FX_PRESETS } from './fx-pool-core'
import { benchMoves } from '../../dev/editors/moves-bench/move-list'
import { KEEPER_MOVES } from '../../play3d/keeper-moves'
import SAVED_JSON from './move-fx.json'
import SOUNDS_JSON from './sounds.json'
import { moveArea, shapeRadius, keeperShapeAt } from './move-fx'
import { castForMove } from '../../play3d/cast'
import { cleanShape, domeAlpha, inDome, puffSeat, ringAt, shapeKindsFor, shapeLife, shapeStart, DOME_MAX_PUFFS, DOME_MIN_PUFFS, SHAPE_DEFAULTS, SHAPE_PARAMS, type DomeShape, type RingShape } from './move-shape-core'
import { ALL_MOVES } from '../../engine/moves'
import { stateAoe } from '../../engine/arena-moves'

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
// the status is READ from sounds.json, never fixed here: 'needed' when 15ae2212 shipped, 'yay' after Alex's 11-30 votes
const SOUND_ROWS = SOUNDS_JSON as { id: string; status?: string }[]
const sbRow = SOUND_ROWS.find(r => r.id === 'move-static-burst-cast')
ok(!!sbRow?.status && so.some(o => o.id === 'move-static-burst-cast' && o.status === sbRow.status), 'sound slot lists the M298 move ids with their status')
ok(SOUND_ROWS.length > 0 && SOUND_ROWS.every(r => so.find(o => o.id === r.id)?.status === (r.status ?? '')), 'every sound slot carries its sounds.json status')

// ── M409: SHAPE LAYERS ──
{
  // a no-shape entry is unchanged: cleaning one never invents a shape (M409 s2: the two keeper clouds are the only saved shapes)
  for (const [k, raw] of Object.entries(SAVED_JSON as Record<string, Record<string, unknown>>)) {
    const c = cleanEntry(raw, k)
    ok(('shape' in raw) === ('shape' in c), `${k}: a saved shape kept, no saved shape -> no shape key`)
    if (!('shape' in raw)) ok(['keeper:monsoon-veil', 'keeper:hush'].every(x => x !== k), `${k}: no shape`)
    ok(JSON.stringify(cleanEntry(JSON.parse(JSON.stringify(c)))) === JSON.stringify(c), `${k}: re-clean is identical (no drift)`)
    ok(JSON.stringify(savedMoveFx(k)) === JSON.stringify(c), `${k}: the game reads it exactly as before`)
  }
  ok(!('shape' in cleanEntry({ base: 'puff', shape: { kind: 'cone' } })) && !('shape' in cleanEntry({ shape: [1] })) && !('shape' in cleanEntry({ shape: null })), 'unknown / bad shape -> no shape')
  // knobs clamp to their declared bounds, bad fields keep the default
  const R = cleanShape({ kind: 'ring', radius: 999, grow: -1, thickness: NaN, color: '#ABCDEF', rim: 'x', fade: 0, afterBeam: 'yes', delay: 9, junk: 1 }) as RingShape
  const rs = (k: string) => SHAPE_PARAMS.ring.find(p => p.key === k) as { min: number; max: number }
  ok(R.radius === rs('radius').max && R.grow === rs('grow').min && R.fade === rs('fade').min && R.delay === rs('delay').max, 'ring knobs clamp to declared bounds')
  ok(R.thickness === SHAPE_DEFAULTS.ring.thickness && R.rim === SHAPE_DEFAULTS.ring.rim && R.afterBeam === SHAPE_DEFAULTS.ring.afterBeam, 'ring bad fields keep defaults')
  ok(R.color === '#abcdef' && !('junk' in R), 'ring colour kept (lowercased), unknown dropped')
  const D = cleanShape({ kind: 'dome', density: 40.6, radius: 0, duration: 99, churn: -2, color: 'red', opacity: 2 }) as DomeShape
  ok(D.density === DOME_MAX_PUFFS && cleanShape({ kind: 'dome', density: 1 })!.kind === 'dome' && (cleanShape({ kind: 'dome', density: 1 }) as DomeShape).density === DOME_MIN_PUFFS, 'dome puffs clamp to 8..24 (M443)')
  ok(D.radius === 0.5 && D.duration === 20 && D.churn === 0 && D.opacity === 1 && D.color === SHAPE_DEFAULTS.dome.color, 'dome knobs clamp, bad colour keeps default')
  ok(Number.isInteger((cleanShape({ kind: 'dome', density: 9.4 }) as DomeShape).density), 'puff count is an int')
  for (const k of ['ring', 'dome'] as const) for (const p of SHAPE_PARAMS[k]) if (p.kind === 'num' || p.kind === 'int') {
    const dv = (SHAPE_DEFAULTS[k] as unknown as Record<string, number>)[p.key]
    ok(dv >= p.min && dv <= p.max, `${k}.${p.key} default inside its bounds`)
  }
  // an entry carries it through clean + copy
  const E = cleanEntry({ base: 'ring', shape: { kind: 'ring', radius: 3 } })
  ok(E.shape?.kind === 'ring' && E.shape.radius === 3, 'entry keeps a cleaned shape')
  ok(copySettings(E, cleanEntry({ base: 'puff' })).shape?.kind === 'ring', 'copy settings carries the shape (it is look)')
  ok(copySettings(cleanEntry({ base: 'puff' }), E).shape === undefined, 'copy from a no-shape move drops it')
  // ring timing: grows to radius, then fades; nothing before the beam lands
  const ring = { ...SHAPE_DEFAULTS.ring, grow: 0.5, fade: 0.5, afterBeam: true, delay: 0.25 }
  ok(ringAt(ring, 2, 0.2).a === 0, 'after beam: nothing before it lands')
  ok(ringAt(ring, 2, 0.25 + 0.25).r > 1 && ringAt(ring, 2, 0.25 + 0.25).r < 2, 'grows (ease-out: past half at half time)')
  ok(Math.abs(ringAt(ring, 2, 0.75).r - 2) < 1e-9 && ringAt(ring, 2, 0.75).a === 1, 'reaches the radius at grow')
  ok(ringAt(ring, 2, 1.0).a > 0 && ringAt(ring, 2, 1.0).a < 1 && ringAt(ring, 2, 1.3).a === 0, 'fades out, then gone')
  ok(ringAt({ ...ring, afterBeam: false }, 2, 0.01).a === 1, 'not after beam: starts at once')
  ok(shapeLife(ring) === 1 && shapeStart(ring) === 0.25, 'life + start')
  const dome = { ...SHAPE_DEFAULTS.dome, duration: 5, opacity: 0.5 }
  ok(domeAlpha(dome, 0) === 0 && domeAlpha(dome, 2) === 0.5 && domeAlpha(dome, 4.8) < 0.5 && domeAlpha(dome, 5.1) === 0, 'dome swells, lingers, fades')
  const seats = Array.from({ length: 12 }, (_, i) => puffSeat(i, 12))
  ok(seats.every(([x, y, z]) => y > 0 && y <= 1 && Math.hypot(x, z) <= 1), 'puffs sit in a unit dome')
  ok(new Set(seats.map(s => s.map(v => v.toFixed(3)).join())).size === 12, 'puffs do not overlap')
  // the ring IS the hit area: spirit moves with an engine area take THAT radius
  const expanding = Object.values(ALL_MOVES).filter(m => m.state === 'expanding')
  ok(expanding.length > 0 && expanding.every(m => moveArea(`spirit:${m.id}`) === stateAoe('expanding') && stateAoe('expanding') > 0), `expanding spirit moves have the arena area (${expanding.map(m => m.id).join(',')})`)
  ok(Object.values(ALL_MOVES).filter(m => m.state !== 'expanding').every(m => moveArea(`spirit:${m.id}`) === null), 'no other spirit state has an area')
  ok(moveArea('keeper:static-burst') === null && moveArea('spirit:nope') === null && moveArea('keeper:nope') === null, 'a keeper bolt / unknown: no area')
  ok(shapeRadius(`spirit:${expanding[0].id}~2`, R) === stateAoe('expanding'), 'a ring on an area move plays the area radius (variants too)')
  ok(shapeRadius('spirit:mana_shard', R) === R.radius && shapeRadius('keeper:static-burst', D) === D.radius, 'no area: its own knob')
  // ── M409 s2 (Alex 12-04): spirits = RING ONLY (a spirit move never hinders the player); the CLOUD is the keeper's ──
  ok(shapeKindsFor('spirit:mana_shard').join() === 'ring' && shapeKindsFor('spirit:mana_shard~3').join() === 'ring', 'a spirit move (and its variants) may carry the ring only')
  ok(shapeKindsFor('keeper:monsoon-veil').join() === 'ring,dome', 'a keeper move may carry ring or cloud')
  const sCloud = cleanEntry({ base: 'puff', shape: { kind: 'dome', radius: 4 } }, `spirit:${expanding[0].id}`)
  ok(!('shape' in sCloud), 'a cloud on a spirit entry is dropped by the cleaner')
  ok(cleanEntry({ base: 'puff', shape: { kind: 'ring' } }, 'spirit:mana_shard').shape?.kind === 'ring', 'a ring on a spirit entry is kept')
  const mv = cleanMoves({ 'spirit:mana_shard': { base: 'puff', shape: { kind: 'dome' } }, 'keeper:monsoon-veil': { base: 'puff', shape: { kind: 'dome', density: 99, opacity: 7, duration: 0 } } })
  ok(!('shape' in mv['spirit:mana_shard']), 'the moves file: a saved spirit cloud is stripped on read (the game never plays one)')
  const kc = mv['keeper:monsoon-veil'].shape as DomeShape
  ok(kc?.kind === 'dome' && kc.density === DOME_MAX_PUFFS && kc.opacity === 1 && kc.duration === 0.5, 'a keeper cloud is saved, clamped to its declared bounds')
  ok(copySettings(cleanEntry({ base: 'puff', shape: { kind: 'dome' } }, 'keeper:hush'), cleanEntry({ base: 'puff' }), 'spirit:mana_shard').shape === undefined, 'copying a keeper cloud onto a spirit move leaves the cloud behind')
  ok(copySettings(cleanEntry({ base: 'puff', shape: { kind: 'dome' } }, 'keeper:hush'), cleanEntry({ base: 'puff' }), 'keeper:monsoon-veil').shape?.kind === 'dome', 'keeper to keeper: the cloud copies')
  // the cloud dome is sized to the keeper's zone as the OPEN WORLD applies it (M409 s3: cast.ts openAreaRadius, areaSize is a WIDTH;
  // s2 read it as a radius and drew 2x). The combat-side equality is keeper-shape-zone.test.ts.
  for (const id of ['monsoon-veil', 'hush']) {
    const sp = castForMove(id), r = sp.areaSize / 2
    ok(sp.hides && sp.areaSize > 0 && moveArea(`keeper:${id}`) === r, `${id}: area = its zone (${sp.areaSize} across = ${r} m)`)
    ok(shapeRadius(`keeper:${id}`, D) === r && shapeRadius(`keeper:${id}`, R) === r, `${id}: dome + ring play at the zone radius, not the knob`)
  }
  ok(moveArea('keeper:monsoon-veil') === 3.5 && moveArea('keeper:hush') === 2.5, 'Monsoon Veil 3.5 m, Hush 2.5 m radius (7 / 5 across, M406 s2 numbers)')
  for (const id of ['monsoon-veil', 'hush']) ok(savedMoveFx(`keeper:${id}`)?.shape?.kind === 'dome', `${id}: the game reads a saved cloud dome`)
  ok(Object.keys(SAVED_JSON).filter(k => k.startsWith('spirit:')).every(k => savedMoveFx(k)?.shape?.kind !== 'dome'), 'no saved spirit move carries a cloud')
  // where it stands: the aim point on the ground (flattened forward, castRange out from the feet)
  const at = keeperShapeAt('monsoon-veil', { x: 1, z: 2 }, { x: 0, z: -3 }, 10)
  ok(Math.abs(at.x - 1) < 1e-9 && Math.abs(at.z - (2 - castForMove('monsoon-veil').castRange)) < 1e-9 && at.y === 10, 'keeper shape at castRange down the flattened aim, on the feet')
  const flat = keeperShapeAt('hush', { x: 4, z: 4 }, { x: 0, z: 0 }, 0)
  ok(flat.x === 4 && flat.z === 4, 'a straight-down look: at the feet')
  ok(inDome({ x: 0, z: 0, radius: 3 }, 1, 2) && !inDome({ x: 0, z: 0, radius: 3 }, 3, 1), 'inDome (the bench hide preview)')
}

console.log(fails.length ? `❌ ${pass} passed, ${fails.length} FAILED` : `✅ ${pass} passed`)
for (const f of fails) console.log(`   · ${f}`)
process.exit(fails.length ? 1 : 0)
