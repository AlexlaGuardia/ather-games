// npx tsx src/app/shimmer/open/ather/meltbore.test.ts
// BETA M449 MELTBORE = DEFENCE BREAKER (Alex 12-05): the open world's Meltbore is a travelling bolt (benchCastSpec) that STICKS where it
// lands: a body burns dps x stick time (exact, in BURN_TICK steps), MY keeper's burn goes through hurtKeeper (the M452 skin rule), a
// SOLID wall is bored and breaks at the break time, the ground / a non-solid wall (Firewall) = a fizzle. Wall breaks relay (wall-sync).
import { newCombat, spawnHollow, blowCost, type Combat, type CombatField, type Terrain } from './combat'
import { runCast, stepBolts, stepSticks, stickOn, BURN_TICK } from './combat-casts'
import { castForMove } from '../../play3d/cast'
import { benchCastSpec, stickOf, STICK_CODE, isStickKeeper, isBoltKeeper, boltSpeedOf, cleanEntry, type MoveFxEntry } from '../shared/move-fx'
import { M245_HOLLOW_SCALE } from '../shared/gunplay'
import { encodeWallBreak, wallOfBreak } from '../shared/wall-sync'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  x', m) } }
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e
const T: Terrain = { heightAt: () => 0, walkable: () => true } as unknown as Terrain
const eye = { x: 0, y: 1.2, z: 0 }, fwd = { x: 0, y: 0, z: -1 }
const none = () => null

// ── the spec: Meltbore in the open world is a sticking bolt; saved knobs win, cleaned in bounds ──
const code = benchCastSpec(castForMove('meltbore'), none)
ok(code.archetype === 'projectile' && code.damage === 0 && !!code.stick, `meltbore -> a sticking bolt (${code.archetype}, ${JSON.stringify(code.stick)})`)
ok(code.stick!.secs === STICK_CODE.secs && code.stick!.dps === STICK_CODE.dps && code.stick!.breakSecs === STICK_CODE.breakSecs, 'unsaved = the code numbers')
ok(near(code.projSpeed * code.projLife, STICK_CODE.reach), `its reach is the code's (${code.projSpeed * code.projLife})`)
ok(castForMove('meltbore').archetype === 'channel', 'cast.ts keeps the voxel channel (only the open world turns it)')
ok(isStickKeeper('keeper:meltbore') && !isStickKeeper('keeper:ice-dart') && !isStickKeeper('spirit:meltbore'), 'only keeper Meltbore sticks')
ok(isBoltKeeper('keeper:meltbore') && boltSpeedOf('keeper:meltbore', null) === STICK_CODE.speed, 'it carries the Speed knob at the code speed')
const saved = cleanEntry({ stickSecs: 6, stickDps: 8, breakSecs: 1.5, boltSpeed: 20 }, 'keeper:meltbore')
ok(saved.stickSecs === 6 && saved.stickDps === 8 && saved.breakSecs === 1.5, `cleanEntry keeps the stick knobs (${JSON.stringify(saved)})`)
ok(cleanEntry({ stickSecs: 99, stickDps: -3 }, 'keeper:meltbore').stickSecs === 12 && cleanEntry({ stickDps: -3 }, 'keeper:meltbore').stickDps === 0, 'knobs clamp in bounds')
ok(cleanEntry({ stickSecs: 6 }, 'keeper:ice-dart').stickSecs === undefined, 'a non-sticking move drops them')
const tuned = benchCastSpec(castForMove('meltbore'), k => k === 'keeper:meltbore' ? saved as MoveFxEntry : null)
ok(tuned.stick!.secs === 6 && tuned.stick!.dps === 8 && tuned.stick!.breakSecs === 1.5 && tuned.boltSpeed === 20, `saved knobs reach the game (${JSON.stringify(tuned.stick)})`)
ok(JSON.stringify(stickOf(null)) === JSON.stringify({ secs: 4, dps: 5, breakSecs: 2.5 }), 'stickOf(null) = the code')

/** fly every bolt out; the arrivals */
const fly = (c: Combat) => { const out = []; for (let i = 0; i < 400 && c.bolts?.length; i++) out.push(...stepBolts(c, T, 0.02)); return out }
/** run the clock to `until` in `dt` steps, stepping the sticks; the ends */
const run = (c: Combat, until: number, dt = 1 / 60) => { const out = []; while ((c.clock ?? 0) < until - 1e-9) { c.clock = (c.clock ?? 0) + dt; out.push(...stepSticks(c, T)) } return out }

// ── 1. on a Hollow: it sticks (no impact damage), rides the body, burns dps x secs exactly, in BURN_TICK steps ──
{
  const c = newCombat(1); c.clock = 0; const h = spawnHollow(c, T, 0, -8); h.hp = 5000; h.state = 'wander'
  const hp0 = h.hp
  runCast(c, T, eye, { x: 0, y: -0.02, z: -1 }, tuned)
  const arr = fly(c)
  ok(arr.length === 1 && arr[0].hit.hit === 1 && arr[0].hit.stuck !== undefined, `the bolt stuck to the Hollow (${JSON.stringify(arr[0]?.hit)})`)
  ok(c.sticks?.length === 1 && c.sticks[0].on.kind === 'hollow' && h.hp === hp0, `stuck on the body, no impact damage (hp ${h.hp})`)
  const t0 = c.clock ?? 0
  h.x += 3; h.z -= 1; stepSticks(c, T)
  ok(near(c.sticks![0].x - h.x, c.sticks![0].ox) && near(c.sticks![0].z - h.z, c.sticks![0].oz), 'it rides the body when the body moves')
  c.events = []
  const ends = run(c, t0 + 6 + 1)
  const want = 8 * 6 * M245_HOLLOW_SCALE
  ok(near(hp0 - h.hp, want, 1e-6), `burn total = dps x secs (${(hp0 - h.hp).toFixed(3)} want ${want.toFixed(3)})`)
  const hits = c.events.filter(e => e.kind === 'hit').length
  ok(hits === Math.round(6 / BURN_TICK), `burn lands in ${BURN_TICK} s ticks (${hits} hits)`)
  ok(ends.length === 1 && ends[0].why === 'spent' && !c.sticks?.length, `it ends when its time is up (${ends.map(e => e.why)})`)
}
// a frame rate never changes the total
{
  const c = newCombat(1); c.clock = 0; const h = spawnHollow(c, T, 0, -8); h.hp = 5000
  stickOn(c, { kind: 'hollow', id: h.id }, { x: 0, y: 1, z: -8 }, { secs: 3.3, dps: 7, breakSecs: 1 }, 'meltbore')
  run(c, 5, 0.37)
  ok(near(5000 - h.hp, 7 * 3.3 * M245_HOLLOW_SCALE, 1e-6), `uneven frames: same total (${(5000 - h.hp).toFixed(3)})`)
}
// a body that dies loses its stick
{
  const c = newCombat(1); c.clock = 0; const h = spawnHollow(c, T, 0, -8)
  stickOn(c, { kind: 'hollow', id: h.id }, { x: 0, y: 1, z: -8 }, STICK_CODE, 'meltbore'); h.hp = 0
  const e = run(c, 0.1)
  ok(e.length === 1 && e[0].why === 'lost', 'a dead body: the stick is lost')
}
// ── 2. on the ground (nothing there): it fizzles ──
{
  const c = newCombat(1); c.clock = 0
  runCast(c, T, eye, { x: 0, y: -0.3, z: -1 }, code)
  const arr = fly(c)
  ok(arr.length === 1 && arr[0].hit.hit === 0 && arr[0].hit.stuck === undefined && !c.sticks?.length, 'on the ground it fizzles')
}
// ── 3. on a SOLID wall (Stonewall / M435 line): it sticks, bores, the wall breaks at the break time; a Firewall is passed ──
const wall = (c: Combat, id: number, solid: number | undefined, z = -6): CombatField => {
  const f: CombatField = { id, moveId: solid ? 'stonewall' : 'firewall', x: 0, y: 0, z, r: 3, until: 60, nextTick: 0, line: { ang: 0, len: 6, w: 0.8 },
    dps: 0, hps: 0, cage: false, stopsShots: true, colour: '#ff9a50', fx: [], side: 'me', drainsRegen: false, wall: true, ...(solid ? { solid } : {}) }
  c.fields = [...(c.fields ?? []), f]; return f
}
{
  const c = newCombat(1); c.clock = 0; c.nextId = 100; const f = wall(c, 7, 2)
  const h = spawnHollow(c, T, 0, -10); h.hp = 5000   // behind the wall: the bolt never reaches it
  runCast(c, T, eye, fwd, tuned)
  const arr = fly(c)
  ok(arr.length === 1 && arr[0].hit.stuck !== undefined && near(arr[0].hit.z, -5.6, 0.12), `stuck on the wall face (${JSON.stringify(arr[0]?.hit)})`)
  ok(c.sticks?.[0]?.on.kind === 'wall' && h.hp === 5000, 'on the wall, the Hollow behind untouched')
  const t0 = c.clock ?? 0
  const early = run(c, t0 + 1.5 - 0.05)
  ok(!early.length && f.until > (c.clock ?? 0), `before the break time the wall stands (${c.clock})`)
  const late = run(c, t0 + 1.5 + 0.05)
  ok(late.length === 1 && late[0].why === 'broke' && late[0].field === f && f.until <= (c.clock ?? 0), `at the break time the wall breaks (${late.map(e => e.why)})`)
  ok(near(c.clock! - t0, 1.5, 0.05), 'breaks at the break time, not the stick time')
}
{
  const c = newCombat(1); c.clock = 0; wall(c, 7, undefined)
  runCast(c, T, eye, fwd, tuned)
  const arr = fly(c)
  ok(arr.length === 1 && arr[0].hit.stuck === undefined && arr[0].hit.z < -10 && !c.sticks?.length, `a Firewall (not solid) is passed, then a fizzle (${arr[0]?.hit.z})`)
}
// a wall that falls on its own first ends the bore (lost)
{
  const c = newCombat(1); c.clock = 0; const f = wall(c, 7, 2)
  stickOn(c, { kind: 'wall', field: f.id }, { x: 0, y: 1, z: -5.6 }, STICK_CODE, 'meltbore'); f.until = 0.5
  const e = run(c, 1)
  ok(e.length === 1 && e[0].why === 'lost', 'the wall gone first: the bore is lost')
}
// ── 4. on MY keeper: the burn goes through hurtKeeper as a cast (the M452 mana skin rule: 60% while a skin holds) ──
{
  const a = newCombat(1); a.clock = 0; a.keeper.at = { x: 0, z: 0 }; a.skin = { cur: 1000, cap: 1000 }
  const b = newCombat(1); b.clock = 0; b.keeper.at = { x: 0, z: 0 }; b.keeper.hp = b.keeper.maxHp = 1000
  for (const c of [a, b]) stickOn(c, { kind: 'keeper' }, { x: 0, y: 1, z: 0 }, { secs: 2, dps: 6, breakSecs: 1 }, 'meltbore')
  run(a, 3); run(b, 3)
  const skinLoss = 1000 - a.skin!.cur, hpLoss = 1000 - b.keeper.hp
  ok(hpLoss > 0 && near(skinLoss, hpLoss * 0.6, 1e-6), `skinned: 60% (${skinLoss.toFixed(3)} vs ${hpLoss.toFixed(3)})`)
  ok(near(hpLoss, Math.round(2 / BURN_TICK) * blowCost(b.keeper, 6 * BURN_TICK), 1e-6), `unskinned: the burn reaches health in full (${hpLoss})`)
}
// ── 5. the break crosses the wire: the borer names the wall by its owner, every keeper finds its own copy ──
{
  const mine = { id: 7, wall: true } as CombatField, heard = { id: 31, wall: true, from: 'peerA', rid: 7 } as CombatField, other = { id: 32, wall: true, from: 'peerB', rid: 7 } as CombatField
  const msg = encodeWallBreak(mine, 'me1')
  ok(msg.o === 'me1' && msg.i === 7, 'my wall: owner = me, my id')
  const msg2 = encodeWallBreak(heard, 'me1')
  ok(msg2.o === 'peerA' && msg2.i === 7, "a heard wall: owner = its caster, the caster's id")
  ok(wallOfBreak(msg2, [heard, other], 'me1') === heard, 'a third keeper finds the heard copy (owner + rid)')
  ok(wallOfBreak({ o: 'peerA', i: 7 }, [mine], 'peerA') === mine, 'the owner finds its own wall')
  ok(wallOfBreak({ o: 'peerA', i: 8 }, [heard], 'me1') === null && wallOfBreak({ o: 5 }, [heard], 'me1') === null, 'an unknown / bad record names nothing')
}

console.log(`meltbore: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
