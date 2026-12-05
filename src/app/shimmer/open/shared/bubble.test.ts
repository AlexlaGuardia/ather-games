// Run: npx tsx src/app/shimmer/open/shared/bubble.test.ts
// BETA M451 Threshold = an instant bubble (shared/bubble.ts + combat.ts hurtKeeper + move-fx.ts benchCastSpec) and M450 (a lingering
// cloud's bench shape duration drives its time).
import { pickWearer, putBubble, liveBubbles, takeSpent, wornBy, absorbBubble, dropBubble, freshBubbles, encodePut, decodePut, hearPut, casterOf, BUBBLE_HP } from './bubble'
import { newCombat, hurtKeeper, skinOf, type Terrain } from '../ather/combat'
import { runCast } from '../ather/combat-casts'
import { castForMove } from '../../play3d/cast'
import { benchCastSpec, cleanEntry, bubbleOf, cloudSecsOf, savedMoveFx, type MoveFxEntry } from './move-fx'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('  FAIL', m) } }
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) <= e

// ── the spec: Threshold throws a bubble, never a field ──
const th = castForMove('threshold')
ok(th.bubble === true && th.fieldHp > 0 && th.areaSecs > 0 && th.castRange > 0, 'Threshold carries bubble + strength / time / reach')
ok(castForMove('overpressure').bubble === false && castForMove('hush').bubble === false, 'only Threshold is a bubble')
{
  const c = newCombat(1); const T = { heightAt: () => 0, walkable: () => true } as unknown as Terrain
  const hit = runCast(c, T, { x: 0, y: 1.6, z: 0 }, { x: 0, y: -0.3, z: -0.95 }, th)
  ok(hit?.kind === 'self' && !(c.fields ?? []).length, 'runCast sets no field down for a bubble (the old doorway shell is gone)')
}

// ── the pick: the mate under the crosshair in range, else me ──
const eye = { x: 0, y: 1.6, z: 3 }, feet = { x: 0, z: 0 }   // a third-person camera 3 m behind the keeper's feet, looking down -z
const fwd = { x: 0, y: 0, z: -1 }
const B = { id: 'B', x: 0, y: 0, z: -4 }, C = { id: 'C', x: 3, y: 0, z: -4 }, FAR = { id: 'F', x: 0, y: 0, z: -12 }
ok(pickWearer([B, C], eye, fwd, feet, 6, 'A') === 'B', 'the mate under the crosshair (B) is picked, not the one off to the side (C)')
ok(pickWearer([C], eye, fwd, feet, 6, 'A') === 'A', 'nobody under the crosshair: the caster')
ok(pickWearer([], eye, fwd, feet, 6, 'A') === 'A', 'no mates at all: the caster')
ok(pickWearer([FAR], eye, fwd, feet, 6, 'A') === 'A', 'a mate under the crosshair past the range: the caster')
ok(pickWearer([FAR], eye, fwd, feet, 14, 'A') === 'F', 'the same mate inside a longer (bench) range: picked')
ok(pickWearer([{ id: 'J', x: 0, y: 0, z: -7.5 }], eye, fwd, feet, 6, 'A') === 'A', 'a mate just past the range (7 m off the feet, 6 m range) stays out, though the ray reaches him')
ok(pickWearer([{ ...B, id: 'A' }], eye, fwd, feet, 6, 'A') === 'A', 'my own figure in the list is never a "mate"')
{ const l = Math.hypot(3, 4), side = { x: 3 / l, y: 0, z: -4 / l }   // turn to C
  ok(pickWearer([B, C], { x: 0, y: 1.6, z: 0 }, side, feet, 6, 'A') === 'C', 'turn the crosshair onto C: C is picked') }

// ── one at a time: a recast moves it ──
const st = freshBubbles()
putBubble(st, 'A', 'B', 20, 5, 0)
ok(wornBy(st, 'B', 1)?.caster === 'A', 'A\'s bubble is on B')
putBubble(st, 'A', 'A', 20, 5, 2)
ok(wornBy(st, 'B', 2.5) === null && wornBy(st, 'A', 2.5)?.hp === 20, 'A recasts on herself: B\'s bubble is gone, A wears it')
ok(liveBubbles(st, 2.5).length === 1, 'only one bubble of A\'s is out')
putBubble(st, 'Z', 'A', 8, 5, 2)
ok(liveBubbles(st, 2.5).length === 2 && wornBy(st, 'A', 2.5)?.caster === 'A', 'another caster\'s bubble stands beside it; the stronger holds the wearer')

// ── absorb, then break ──
{
  const b = putBubble(freshBubbles(), 'A', 'B', 20, 5, 0)
  const r1 = absorbBubble(b, 12)
  ok(near(r1.absorbed, 12) && near(r1.rest, 0) && !r1.popped && near(b.hp, 8), 'a 12 blow: all absorbed, 8 left')
  const r2 = absorbBubble(b, 15)
  ok(near(r2.absorbed, 8) && near(r2.rest, 7) && r2.popped && b.hp === 0, 'a 15 blow: 8 absorbed, 7 goes through, it breaks')
  const r3 = absorbBubble(b, 5)
  ok(r3.absorbed === 0 && r3.rest === 5 && !r3.popped, 'a broken bubble takes nothing')
  const m = putBubble(freshBubbles(), 'A', 'B', 20, 5, 0), r4 = absorbBubble(m, 10, 0.6)
  ok(near(r4.absorbed, 6) && near(r4.rest, 4) && near(m.hp, 14), 'M452 hook: share 0.6 takes 60% of the blow')
}
// through the game's one blow path (combat.ts hurtKeeper)
{
  const c = newCombat(1), k = c.keeper, hp0 = k.hp
  const s2 = freshBubbles(); c.bubble = putBubble(s2, 'A', 'me', 20, 5, 0)
  ok(skinOf(c).skin === 20 && skinOf(c).skinMax === 20, 'the HUD shows the bubble as the skin over health')
  hurtKeeper(c, 12)
  ok(k.hp === hp0 && c.bubble.hp < 20 && c.bubble.hp > 0, `a blow inside the bubble leaves health alone (hp ${k.hp}, bubble ${c.bubble.hp})`)
  ok(c.events.some(e => e.kind === 'skin') && !c.events.some(e => e.kind === 'hurt'), 'the blow is a skin event, not a hurt')
  const left = c.bubble.hp
  hurtKeeper(c, 40)
  ok(c.bubble.hp === 0 && k.hp < hp0 && c.events.some(e => e.kind === 'skin-pop'), `the next blow breaks it and the rest reaches health (hp ${k.hp}, was ${left} bubble)`)
  ok(liveBubbles(s2, 1).length === 0 && wornBy(s2, 'me', 1) === null, 'a broken bubble is no longer up (listed or worn)')
  const sp = takeSpent(s2, 'me')
  ok(sp.length === 1 && sp[0].caster === 'A' && takeSpent(s2, 'me').length === 0 && s2.bubbles.size === 0, 'reading it did not swallow the break: the wearer takes it once (to tell the room), then it is gone')
  const hpB = k.hp; hurtKeeper(c, 5)
  ok(k.hp < hpB, 'with the bubble gone, a blow goes to health')
}
// time-out
{
  const s3 = freshBubbles(); putBubble(s3, 'A', 'B', 20, 5, 10)
  ok(wornBy(s3, 'B', 14.9) !== null && wornBy(s3, 'B', 15) === null && liveBubbles(s3, 15).length === 0, 'it ends on its time (5 s), strength unspent')
}
// the wire
{
  const s4 = freshBubbles(), b = putBubble(s4, 'A', 'B', 20, 5, 0)
  const msg = encodePut(b, 1.5), heard = decodePut(msg, 'A', 100)
  ok(heard?.wearer === 'B' && heard.hp === 20 && near(heard.until, 103.5) && heard.caster === 'A', 'a put is heard on the mate\'s own clock, seconds LEFT')
  ok(decodePut({ w: 'B', hp: BUBBLE_HP.max + 1, s: 3 }, 'A', 0) === null && decodePut({ w: '', hp: 5, s: 3 }, 'A', 0) === null && decodePut({ w: 'B', hp: 5, s: 3 }, '', 0) === null, 'bad puts are dropped')
  const s5 = freshBubbles(); hearPut(s5, heard!); hearPut(s5, { ...heard!, wearer: 'C' })
  ok(liveBubbles(s5, 100).length === 1 && wornBy(s5, 'C', 100) !== null, 'a heard recast replaces that caster\'s bubble on every copy')
  ok(casterOf({ c: 'A' }) === 'A' && casterOf({}) === null, 'pop payload')
  ok(dropBubble(s5, 'A') && liveBubbles(s5, 100).length === 0, 'the wearer\'s pop takes it away')
}

// ── bench knobs (move-fx): duration, shell HP, range ──
{
  const e = cleanEntry({ bubbleSecs: 9.3, bubbleHp: 999, bubbleRange: 12 }, 'keeper:threshold')
  ok(e.bubbleSecs === 9.5 && e.bubbleHp === BUBBLE_HP.max && e.bubbleRange === 12, `knobs clamp to bounds / step (${e.bubbleSecs}, ${e.bubbleHp}, ${e.bubbleRange})`)
  ok(cleanEntry({ bubbleSecs: 9 }, 'keeper:hush').bubbleSecs === undefined, 'a non-bubble move keeps no bubble knobs')
  const sp = benchCastSpec(th, () => e)
  ok(sp.areaSecs === 9.5 && sp.fieldHp === BUBBLE_HP.max && sp.castRange === 12, 'the game throws the saved bubble')
  const own = bubbleOf('keeper:threshold', null), sp0 = benchCastSpec(th, () => null)
  ok(own.secs === th.areaSecs && own.hp === th.fieldHp && own.range === th.castRange && sp0.areaSecs === th.areaSecs && sp0.fieldHp === th.fieldHp, 'unsaved = the move\'s own')
}

// ── M450: a lingering cloud's time = its bench shape duration ──
{
  const hush = castForMove('hush')
  const saved: MoveFxEntry = cleanEntry({ shape: { kind: 'dome', duration: 17.1, radius: 5 } }, 'keeper:hush')
  ok(cloudSecsOf('keeper:hush', saved) === 17.1, 'Hush: the saved cloud lingers 17.1 s')
  const sp = benchCastSpec(hush, () => saved)
  ok(sp.areaSecs === 17.1 && hush.areaSecs !== 17.1, `the game's Hush runs 17.1 s, not the code's ${hush.areaSecs}`)
  const c = newCombat(1); c.clock = 0
  const T = { heightAt: () => 0, walkable: () => true } as unknown as Terrain
  runCast(c, T, { x: 0, y: 1.6, z: 0 }, { x: 0, y: -1, z: 0 }, sp)
  const hz = c.hides?.[0]
  ok(!!hz && near(hz.until, 17.1), `its hiding cloud stands 17.1 s (until ${hz?.until})`)
  const live = savedMoveFx('keeper:hush')
  ok(!!live?.shape && live.shape.kind === 'dome' && benchCastSpec(hush).areaSecs === live.shape.duration, `the shipped save: Hush runs its bench cloud's ${live?.shape && 'duration' in live.shape ? live.shape.duration : '?'} s`)
  ok(cloudSecsOf('keeper:hush', cleanEntry({}, 'keeper:hush')) === null && benchCastSpec(hush, () => null).areaSecs === hush.areaSecs, 'no saved cloud: the code\'s time')
  ok(cloudSecsOf('keeper:firewall', cleanEntry({ shape: { kind: 'dome', duration: 9 } }, 'keeper:firewall')) === null || castForMove('firewall').linger, 'a non-lingering cast never takes a cloud time')
  ok(cloudSecsOf('keeper:ice-dart', cleanEntry({ shape: { kind: 'dome', duration: 9 } }, 'keeper:ice-dart')) === null, 'a bolt never takes a cloud time')
}
console.log(`bubble: ${pass} pass, ${fail} fail`); if (fail) process.exit(1)
