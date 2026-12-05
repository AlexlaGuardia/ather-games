// npx tsx src/app/shimmer/open/shared/mana-skin-rule.test.ts
// BETA M452 THE MANA SKIN RULE: while a skin holds the keeper, a manalic blow (a gun round, a cast) costs 60%; at 0 skin 100%;
// a Hollow's blow (no source) is full either way; the bubble takes the whole blow BEFORE the rule; a Hollow takes rounds in full.
import { MANA_SKIN_DR, MANALIC_GUNS, isManalic, skinCut } from './mana-skin-rule'
import { RANGE_GUNS } from './gunplay'
import { KEEPER_MOVES } from '../../play3d/keeper-moves'
import { newCombat, spawnHollow, hurtKeeper, applyNetHurt, applyNetHit, blowCost, type Terrain } from '../ather/combat'
import { putBubble, freshBubbles } from './bubble'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  x', m) } }
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6
const T: Terrain = { heightAt: () => 0, walkable: () => true } as unknown as Terrain
const GUN = { kind: 'gun' as const, id: 'lance' }, CAST = { kind: 'cast' as const, id: 'meltbore' }

ok(MANA_SKIN_DR === 0.4, `the one constant is 0.4 (${MANA_SKIN_DR})`)
// the lists are whole: every gun a keeper can hold, every keeper move
for (const g of RANGE_GUNS) ok(MANALIC_GUNS.has(g.id), `gun ${g.id} is counted manalic`)
for (const m of KEEPER_MOVES) ok(isManalic({ kind: 'cast', id: m.id }), `cast ${m.id} is a mana ability`)
ok(!isManalic(undefined) && !isManalic({ kind: 'hollow' }), 'a Hollow blow / no source is not manalic')
ok(!isManalic({ kind: 'gun', id: 'no-such-gun' }) && !isManalic({ kind: 'cast', id: 'no-such-move' }), 'unknown ids are not counted')
ok(near(skinCut(20, GUN, true), 12) && skinCut(20, GUN, false) === 20 && skinCut(20, undefined, true) === 20, 'skinCut: 60% only manalic + holding')

/** a keeper with `own` skin of their own (hold F) */
function keeper(own: number) { const c = newCombat(1); c.skin = { cur: own, cap: 100 }; return c }

// 1. a manalic gun round on a skinned keeper: 60% of its cost, the skin takes it
{ const c = keeper(100), cost = blowCost(c.keeper, 30); hurtKeeper(c, 30, GUN)
  ok(near(100 - c.skin!.cur, cost * 0.6), `gun on skin: skin lost ${100 - c.skin!.cur} = 60% of ${cost}`); ok(c.keeper.hp === 100, 'health untouched') }
// a cast (Meltbore's burn) on a skinned keeper: 60%
{ const c = keeper(100); hurtKeeper(c, 10, CAST); ok(near(100 - c.skin!.cur, 6), `cast on skin: 6 (${100 - c.skin!.cur})`) }
// the blow that outlasts the skin: the cut applies to the whole blow (skin held when it landed), the rest reaches health
{ const c = keeper(5); hurtKeeper(c, 20, GUN); ok(c.skin!.cur === 0 && near(c.keeper.hp, 100 - (12 - 5)), `20 on 5 skin: 12 cost, health -7 (${c.keeper.hp})`) }
// 2. at 0 skin: full
{ const c = keeper(0); hurtKeeper(c, 30, GUN); ok(c.keeper.hp === 100 - blowCost(c.keeper, 30), `gun at 0 skin: full (${c.keeper.hp})`) }
{ const c = newCombat(1); hurtKeeper(c, 30, GUN); ok(c.keeper.hp === 70, `gun, no skin pool: full (${c.keeper.hp})`) }
// a Hollow's blow on a skinned keeper: full (no source)
{ const c = keeper(100); hurtKeeper(c, 30); ok(100 - c.skin!.cur === 30, `Hollow blow on skin: full 30 (${100 - c.skin!.cur})`) }
// the net path carries the source
{ const c = keeper(100); applyNetHurt(c, 30, GUN); ok(near(100 - c.skin!.cur, 18), `net gun on skin: 18 (${100 - c.skin!.cur})`) }
{ const c = keeper(100); applyNetHurt(c, 30); ok(100 - c.skin!.cur === 30, 'net Hollow on skin: 30') }
// 3. a Hollow takes a round in full (no skin on a Hollow)
{ const c = newCombat(1), h = spawnHollow(c, T, 5, 5, 'shambler'), hp0 = h.hp; applyNetHit(c, h.id, 20); ok(hp0 - h.hp === 20, `Hollow takes 20 of 20 (${hp0 - h.hp})`) }
// 4. ORDER: the bubble takes the WHOLE blow first; only what it lets through meets the rule
{ const c = keeper(100), st = freshBubbles(); c.bubble = putBubble(st, 'mate', 'me', 10, 5, 0)
  hurtKeeper(c, 30, GUN)   // bubble absorbs 10 of 30 (whole, uncut), the rest 20 x 0.6 = 12 off the skin
  ok(c.bubble.hp === 0, `bubble spent 10 whole (${c.bubble.hp})`); ok(near(100 - c.skin!.cur, 12), `then skin took 12 = 20 x 0.6 (${100 - c.skin!.cur})`) }
{ const c = keeper(0), st = freshBubbles(); c.bubble = putBubble(st, 'mate', 'me', 10, 5, 0)
  hurtKeeper(c, 30, GUN); ok(c.keeper.hp === 80, `bubble 10, no skin under it: health takes the rest 20 in full (${c.keeper.hp})`) }

console.log(`mana-skin-rule: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
