// npx tsx src/app/shimmer/open/ather/grey-arena.test.ts
// M407 s3 GREY ARENA (RULED athernyx b4c76b7): a grey dome, ~10 s. Inside: foes slowed + take more damage (Hollows), a foe keeper
// refills no mana (PvP). The caster's side is untouched. Leave the dome and it is over.
import { newCombat, spawnHollow, stepCombat, fxOn, applyNetHit, FX, type Terrain } from './combat'
import { runCast, stepFields, regenMultAt } from './combat-casts'
import { castForMove, isBuilt } from '../../play3d/cast'
import { KEEPER_MOVES } from '../../play3d/keeper-moves'
import { DEMO_POOL } from '../../play3d/birth-pick'
import { moveArea, savedMoveFx, shapeRadius } from '../shared/move-fx'   // M407 s4: the dome's saved shape
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  ✗', m) } }
const T: Terrain = { heightAt: () => 0, walkable: () => true } as unknown as Terrain
const eye = { x: 0, y: 1.6, z: 0 }
const at = (z: number) => { const l = Math.hypot(1.6, z); return { x: 0, y: -1.6 / l, z: z / l } }   // aim down at (0, 0, z)
const spec = castForMove('grey-arena')
const far = { x: 80, y: 0, z: 80 }   // the keeper stands well away so no Hollow notices them
const step = (c: ReturnType<typeof newCombat>, secs: number, dt = 0.05) => { for (let t = 0; t < secs - 1e-9; t += dt) { stepFields(c, T, far); stepCombat(c, T, far, dt) } }

// the move is built, from existing blocks, and still offered at creation
ok(isBuilt('grey-arena') && spec.archetype === 'status' && spec.linger && spec.holds && spec.drainsRegen, `grey arena: not a built holding status cloud (${spec.archetype})`)
ok(spec.statuses.includes('slowed') && spec.statuses.includes('vulnerable'), 'grey arena: does not slow AND soften')
ok(spec.areaSecs >= 9 && spec.areaSecs <= 11, `grey arena: lasts ${spec.areaSecs}s, want ~10`)
ok(spec.areaSize >= 6 && spec.areaSize <= 8, `grey arena: ${spec.areaSize} across, out of line with Monsoon Veil (7) / Shatterfield (6)`)
ok(DEMO_POOL.has('grey-arena'), 'grey arena: fell out of the creation pool')
const card = KEEPER_MOVES.find(m => m.id === 'grey-arena')!
ok(card.effect === 'A grey dome. Everything inside it slows and softens. Your side stands untouched.' && !card.needs, 'grey arena: card line / needs')

// a Hollow inside: slowed and takes more damage, for as long as the dome stands (~10 s)
{
  const c = newCombat(1); c.clock = 0
  const h = spawnHollow(c, T, 0, -6); h.state = 'wander'
  const hit = runCast(c, T, eye, at(-6), spec)
  ok(!!hit && hit.kind === 'area' && hit.hit === 1, `cast: did not catch the Hollow at the aim (${JSON.stringify(hit)})`)
  ok(fxOn(h, 'slowed') && fxOn(h, 'vulnerable'), 'cast: Hollow inside not slowed + vulnerable at once')
  const f = c.fields?.[0]
  ok(!!f && f.dome === true && f.side === 'me' && Math.abs((f.until ?? 0) - spec.areaSecs) < 1e-9, `dome: placed wrong (${JSON.stringify(f)})`)
  // M407 s4: the dome the shape layer draws (move-fx moveArea / shapeRadius) has the SAME edge as the one that holds
  const ga = savedMoveFx('keeper:grey-arena')?.shape
  ok(!!f && f.r === 3.5 && moveArea('keeper:grey-arena') === f.r, `s4: the held radius ${f?.r} = the shape's area ${moveArea('keeper:grey-arena')} (7 across)`)
  ok(ga?.kind === 'dome' && shapeRadius('keeper:grey-arena', ga) === f?.r, `s4: a saved grey dome shape plays at the hold radius (${JSON.stringify(ga)})`)
  const hp0 = h.hp; applyNetHit(c, h.id, 10)
  ok(Math.abs((hp0 - h.hp) - 10 * FX.vulnerableMult) < 1e-6, `inside: a 10 hit cost ${hp0 - h.hp}, want ${10 * FX.vulnerableMult}`)
  h.x = 0; h.z = -6
  step(c, 9)
  ok(fxOn(h, 'slowed') && fxOn(h, 'vulnerable'), 'at 9 s a Hollow held inside is no longer slowed + vulnerable')
  step(c, 1.5)
  ok(!(c.fields ?? []).some(x => x.dome), 'the dome outlived ~10 s')
  ok(!fxOn(h, 'slowed') && !fxOn(h, 'vulnerable'), 'after the dome went, the Hollow is still slowed / vulnerable')
}
// slowed for real: a chasing Hollow inside covers less ground than one outside
{
  const mk = () => { const c = newCombat(1); c.clock = 0; const h = spawnHollow(c, T, 0, -6); h.state = 'chase'; return { c, h } }
  const a = mk(), b = mk()
  runCast(a.c, T, eye, at(-6), spec)
  const feet = { x: 0, y: 0, z: 0 }, z0 = a.h.z
  for (let i = 0; i < 10; i++) { stepFields(a.c, T, feet); stepCombat(a.c, T, feet, 0.05); stepFields(b.c, T, feet); stepCombat(b.c, T, feet, 0.05) }
  ok(Math.abs(a.h.z - z0) < Math.abs(b.h.z - z0) - 0.1, `inside: covered as much ground (${(a.h.z - z0).toFixed(2)} vs ${(b.h.z - z0).toFixed(2)})`)
}
// leaves the dome = normal (at once, not after the dome's 10 s)
{
  const c = newCombat(1); c.clock = 0
  const h = spawnHollow(c, T, 0, -6); h.state = 'wander'
  runCast(c, T, eye, at(-6), spec)
  step(c, 1)
  h.x = 30; h.z = -30   // walks out
  step(c, 0.3)
  ok(!fxOn(h, 'slowed') && !fxOn(h, 'vulnerable'), 'left the dome but still slowed / vulnerable')
  const hp0 = h.hp; applyNetHit(c, h.id, 10)
  ok(Math.abs((hp0 - h.hp) - 10) < 1e-6, `outside: a 10 hit cost ${hp0 - h.hp}, want 10`)
  // a Hollow standing OUTSIDE at the cast is never touched
  const c2 = newCombat(1); c2.clock = 0
  const o = spawnHollow(c2, T, 20, -6); o.state = 'wander'
  const hit = runCast(c2, T, eye, at(-6), spec); step(c2, 0.5)
  ok(hit?.hit === 0 && !fxOn(o, 'slowed') && !fxOn(o, 'vulnerable'), 'a Hollow outside the dome was touched')
}
// the caster's side is untouched: the keeper and allies are never statused and refill as normal; a FOE keeper refills nothing inside
{
  const c = newCombat(1); c.clock = 0
  runCast(c, T, eye, at(-6), spec)
  const f = c.fields![0], inside = { x: f.x, z: f.z }, outside = { x: f.x + 20, z: f.z }
  ok(regenMultAt(c.fields, inside, 'me', c.clock) === 1, 'the caster refills no mana in their own dome')
  ok(regenMultAt(c.fields, inside, 'enemy', c.clock) === 0, 'an enemy keeper inside still refills mana')
  ok(regenMultAt(c.fields, outside, 'enemy', c.clock) === 1, 'an enemy keeper OUTSIDE refills nothing')
  // a party: the caster's side id is shared, so an ally's dome never drains me
  const party = [{ ...f, side: 'party:7' }]
  ok(regenMultAt(party, inside, 'party:7', 0) === 1, 'an ally (same side) inside lost regen')
  ok(regenMultAt(party, inside, 'party:9', 0) === 0, 'a foe party inside kept regen')
  ok(regenMultAt([{ ...f, until: -1 }], inside, 'enemy', 0) === 1, 'a spent dome still drains')
  const hp = c.keeper.hp
  for (let i = 0; i < 20; i++) { stepFields(c, T, inside as never); stepCombat(c, T, { x: inside.x, y: 0, z: inside.z }, 0.05) }
  ok(c.keeper.hp === hp, 'the dome hurt the caster keeper standing in it')
}

console.log(`grey-arena: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
