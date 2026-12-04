// npx tsx src/app/shimmer/open/ather/keeper-shape-zone.test.ts
// M409 s3: a keeper move's SHAPE (ring / cloud dome, move-fx shapeRadius) is drawn at the radius the open world's combat sim
// actually applies its zone at (combat-casts runCast, cast.ts openAreaRadius: areaSize is a WIDTH). s2 drew Monsoon Veil at 7 m
// and Hush at 5 m while their zones were 3.5 / 2.5 (2x). One rule for every keeper shape: this reads both sides and asserts they match.
import { newCombat, type Terrain } from './combat'
import { runCast } from './combat-casts'
import { castForMove } from '../../play3d/cast'
import { KEEPER_MOVES } from '../../play3d/keeper-moves'
import { moveArea, savedMoveFx, shapeRadius } from '../shared/move-fx'
import { SHAPE_DEFAULTS } from '../shared/move-shape-core'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  ✗', m) } }
const T: Terrain = { heightAt: () => 0, walkable: () => true } as unknown as Terrain
const eye = { x: 0, y: 1.6, z: 0 }
const at = (z: number) => { const l = Math.hypot(1.6, z); return { x: 0, y: -1.6 / l, z: z / l } }

/** the radius the combat sim lays this move's zone at (null: not a disc, e.g. a bolt / line / terrain shape) */
function combatRadius(id: string): number | null {
  const spec = castForMove(id)
  if (spec.archetype !== 'status' && spec.archetype !== 'field') return null
  if (spec.line || spec.lane) return null
  const hit = runCast(newCombat(1), T, eye, at(-6), spec)
  return hit && hit.kind === 'area' ? hit.r : null
}

// every keeper move with a disc zone: the shape area (and the radius any saved shape plays at) = the combat zone radius
let discs = 0
for (const m of KEEPER_MOVES) {
  const area = moveArea(`keeper:${m.id}`), zone = combatRadius(m.id)
  if (zone === null) { ok(area === null || castForMove(m.id).archetype === 'terrain', `${m.id}: a shape area ${area} with no combat disc`); continue }
  discs++
  ok(area === zone, `${m.id}: shape area ${area} != combat zone r ${zone}`)
  for (const kind of ['ring', 'dome'] as const) ok(shapeRadius(`keeper:${m.id}`, { ...SHAPE_DEFAULTS[kind], radius: 99 }) === zone, `${m.id}: a ${kind} plays at ${zone}, not its knob`)
}
ok(discs >= 3, `only ${discs} keeper disc moves found`)

// the moves with a SAVED keeper shape today (Monsoon Veil, Hush, Grey Arena): the saved shape plays at the zone
const saved = KEEPER_MOVES.filter(m => savedMoveFx(`keeper:${m.id}`)?.shape)
for (const id of ['monsoon-veil', 'hush', 'grey-arena']) ok(saved.some(m => m.id === id), `${id}: no saved shape`)
for (const m of saved) {
  const sh = savedMoveFx(`keeper:${m.id}`)!.shape!, zone = combatRadius(m.id)
  ok(zone !== null && shapeRadius(`keeper:${m.id}`, sh) === zone, `${m.id}: saved ${sh.kind} plays at ${shapeRadius(`keeper:${m.id}`, sh)}, zone ${zone}`)
}
ok(combatRadius('monsoon-veil') === 3.5 && moveArea('keeper:monsoon-veil') === 3.5, `Monsoon Veil zone + cloud 3.5 m (${combatRadius('monsoon-veil')} / ${moveArea('keeper:monsoon-veil')})`)
ok(combatRadius('hush') === 2.5 && moveArea('keeper:hush') === 2.5, `Hush zone + cloud 2.5 m (${combatRadius('hush')} / ${moveArea('keeper:hush')})`)

console.log(`keeper-shape-zone: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
