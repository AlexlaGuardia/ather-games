// npx tsx src/app/shimmer/open/ather/champ-moves.test.ts
// BETA M357 s3 (Alex's fight notes 12-01): the lobbed volley (8-9 globs, one marked line, ~3 s arc, a splash), the swept lunge, and
// knockback on the champion's melee (?champ2=1) and every Hollow's melee (?hollows2=1). Flags off: nothing of it.
import { readFileSync } from 'node:fs'
import { newCombat, stepCombat, spawnHollow, type Combat } from './combat'
import { wakeChampion, throwVolley, CHAMP, type Champion } from './champion'
import { VOLLEY2, KNOCK, LUNGE_FRONT, volleyMarks, lobVel, segDist, sweptTouch, kickFrom, addKick, mobKnock, kickSpeed, pullSpeed, kickMetres, encodeKick, decodeKick, sendKick, takeKick } from './champ-moves'
import { FLAT } from './wilds-sim'
import { GRAVITY, GROUND_FRICTION } from '../shared/locomotion'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  x', m) } }
const DT = 1 / 60
const NODE = { id: 'n:1', tile: 't', biome: 0, x: 0, z: 0, i: 0, j: 0 } as Parameters<typeof wakeChampion>[2]
const up = (flag = true) => { const c = newCombat(5); if (flag) c.champ2 = true; const ch = wakeChampion(c, FLAT, NODE); ch.state = 'idle'; ch.t = 999; ch.sink = 0; return { c, ch } }
const aimAt = (ch: Champion, x: number, z: number) => { const l = Math.hypot(x - ch.x, z - ch.z); ch.ax = (x - ch.x) / l; ch.az = (z - ch.z) / l }

// (1) the pattern: 8-9 globs on ONE line along its aim, evenly spaced, the first a few metres out
{
  const m = volleyMarks(0, 0, 0, 1)
  ok(m.length >= 8 && m.length <= 9, `volley count ${m.length} (Alex: 8-9)`)
  ok(m.every(p => Math.abs(p.x) < 1e-9) && m.every((p, i) => i === 0 || Math.abs(p.z - m[i - 1].z - VOLLEY2.gap) < 1e-9), 'one line along the aim, evenly spaced')
  ok(m[0].z >= 3 && m[m.length - 1].z <= 22, `from ${m[0].z} m to ${m[m.length - 1].z.toFixed(1)} m out`)
  ok(VOLLEY2.gap < 2 * VOLLEY2.splashR, 'the splashes overlap: the line has no hole to stand in')
  const v = lobVel(0, 3, 0, 0, 0, 10, 3, 8); ok(Math.abs(v.vz - 10 / 3) < 1e-9 && v.vy > 8, 'the lob goes UP first')
}
// (2) a reworked volley: 9 lobbed globs off the body, each lands ON its mark ~3 s later and splashes; the old one is the old fan
{
  const { c, ch } = up(); aimAt(ch, 0, 16)
  throwVolley(c, ch)
  ok(c.spits.length === VOLLEY2.n && c.spits.every(s => s.lob && s.y > 2), `${c.spits.length} globs flung from up on its body`)
  const marks = c.spits.map(s => ({ x: s.lob!.tx, z: s.lob!.tz })), land: { t: number; x: number; z: number }[] = []
  let t = 0
  const far = { x: 40, y: 0, z: 40 }
  while (t < 5 && land.length < VOLLEY2.n) { stepCombat(c, FLAT, far, DT); t += DT; for (const e of c.events) if (e.kind === 'splash') land.push({ t, x: e.x, z: e.z }) }
  ok(land.length === VOLLEY2.n, `all ${land.length} splashed`)
  ok(land.every(l => Math.abs(l.t - VOLLEY2.flight) < 0.05), `the arc lasts ${land[0]?.t.toFixed(2)}..${land[land.length - 1]?.t.toFixed(2)} s (Alex ~3 s)`)
  ok(land.every(l => marks.some(m => Math.hypot(m.x - l.x, m.z - l.z) < 0.15)), 'each lands on its marked spot')
  const old = up(false); aimAt(old.ch, 0, 16); throwVolley(old.c, old.ch)
  ok(old.c.spits.length === CHAMP.volley.n && old.c.spits.every(s => !s.lob), 'flag off: the old 5-spit fan')
}
// (3) the AoE: a keeper inside the splash radius of a mark is hurt, a step outside is not; a guest's ghost copy hurts nobody
{
  let splashes = 0
  const hurtAt = (dx: number, ghost = false) => {
    splashes = 0
    const { c, ch } = up(); aimAt(ch, 0, 16); throwVolley(c, ch, ghost)
    const m = c.spits[c.spits.length - 1].lob!, feet = { x: m.tx + dx, y: 0, z: m.tz }, hp0 = c.keeper.hp
    for (let t = 0; t < 4; t += DT) { stepCombat(c, FLAT, feet, DT); splashes += c.events.filter(e => e.kind === 'splash').length }
    return hp0 - c.keeper.hp
  }
  const inR = hurtAt(VOLLEY2.splashR - 0.2), outR = hurtAt(VOLLEY2.splashR + 0.6), ghost = hurtAt(0, true)
  ok(inR > 0, `inside the splash (${VOLLEY2.splashR - 0.2} m off the mark): hurt ${inR}`)
  ok(outR === 0, `one step off the line (${VOLLEY2.splashR + 0.6} m): unhurt`)
  ok(ghost === 0, 'a ghost glob (a guest\'s copy) hurts nobody')
  const onMark = hurtAt(0); ok(onMark > 0 && splashes === VOLLEY2.n, `standing ON a mark: the glob splashes on you (hurt ${onMark}), it is not a direct hit that vanishes`)
  const { c, ch } = up(); aimAt(ch, 0, 16); throwVolley(c, ch); c.others = [{ id: 'g', x: c.spits[0].lob!.tx, y: 0, z: c.spits[0].lob!.tz }]
  let got = false; for (let t = 0; t < 4; t += DT) { stepCombat(c, FLAT, { x: 40, y: 0, z: 40 }, DT); if (c.events.some(e => e.kind === 'hurt-other' && e.id === 'g')) got = true }
  ok(got, 'a mate on a mark is hurt by the host (hurt-other)')
}
// (4) the swept lunge: what its body passes through on the way is hit, not only where it stands when a frame lands
{
  ok(segDist(0, 0, 0, 10, 0.5, 5) === 0.5 && segDist(0, 0, 0, 10, 0, -2) === 2 && segDist(0, 0, 0, 10, 0, 13) === 3, 'segment distance: beside, behind, past')
  ok(sweptTouch(0, 0, 0, 6, 0, 1, LUNGE_FRONT, 1, 0.4, 3) && !sweptTouch(0, 0, 0, 6, 0, 1, LUNGE_FRONT, 1, 1.5, 3), 'the capsule: a keeper mid-path is touched, one beside it is not')
  // a coarse frame: the old point test misses a keeper it passed straight through
  const lunge = (flag: boolean) => {
    const { c, ch } = up(flag); ch.root = flag ? 0 : undefined
    ch.state = 'act'; ch.attack = 'lunge'; ch.t = CHAMP.lunge.act; ch.ax = 0; ch.az = 1; ch.hitDone = false
    const feet = { x: 0.3, y: 0, z: 5 }, hp0 = c.keeper.hp
    stepCombat(c, FLAT, feet, 0.2)   // 0.2 s = ~6 m of lunge in one step: from z 0 to ~6, over the keeper at z 5
    return { hurt: hp0 - c.keeper.hp, moved: ch.z }
  }
  const s = lunge(true)
  ok(s.moved > 5.5 && s.hurt > 0, `champ2: a keeper it lunged through is hurt (${s.hurt}, it went ${s.moved.toFixed(1)} m)`)
}
// (5) knockback: away from the blow, capped, the strongest of a frame; the champion's melee (champ2) and every Hollow's (hollows2)
{
  const k = kickFrom(0, 0, 3, 4, 5); ok(Math.abs(k.x - 0.6) < 1e-9 && Math.abs(k.z - 0.8) < 1e-9 && k.m === KNOCK.max, 'away from the blow, capped at KNOCK.max')
  const on = kickFrom(1, 1, 1, 1, 1, 0, -1); ok(on.x === 0 && on.z === -1, 'standing right on it: along its aim')
  ok(addKick({ x: 1, z: 0, m: 1.4 }, { x: 0, z: 1, m: 0.7 }).m === 1.4 && addKick({ x: 1, z: 0, m: 0.7 }, { x: 0, z: 1, m: 9 }).m === KNOCK.max, 'two in a frame: the strongest, never past the cap')
  ok(KNOCK.mob < KNOCK.champ && KNOCK.champ <= KNOCK.max && KNOCK.max <= 2, 'short shoves: a Hollow < the champion <= 2 m')
  ok(Math.abs(kickMetres(kickSpeed(1.2)) - 1.2) < 1e-9 && kickSpeed(99) === kickSpeed(KNOCK.max), 'the hop carries the shove it was asked for, capped')
  const src = readFileSync('src/app/shimmer/open/ather/champ-moves.ts', 'utf8')
  ok(src.includes(`GRAV = ${GRAVITY}, FRICTION = ${GROUND_FRICTION}`), 'the hop model uses the walker\'s gravity and friction')
  // every melee Hollow kind, under ?hollows2=1; flag off no shove
  const mob = (kind: 'shambler' | 'pooler', flag: boolean, mass = 1, shed?: string) => {
    const c: Combat = newCombat(3); if (flag) c.hollows2 = true
    const h = spawnHollow(c, FLAT, 0, 1, kind); h.mass = mass; if (shed) h.shed = shed
    h.state = 'lunge'; h.t = 0.3; h.hitThisLunge = false; h.lx = 0; h.lz = 1; (h as { rose?: boolean }).rose = true
    const feet = { x: 0, y: 0, z: 1.6 }
    for (let i = 0; i < 6 && !c.kick; i++) stepCombat(c, FLAT, feet, DT)
    return c.kick
  }
  for (const [n, kind, mass, shed] of [['walker', 'shambler', 1, undefined], ['pooler', 'pooler', 1, undefined], ['stalker/warden (gathered pooler)', 'pooler', 4, undefined], ['crawler (shed)', 'shambler', 1, 'n:1']] as const) {
    const kk = mob(kind, true, mass, shed)
    ok(!!kk && kk.m === mobKnock(kind, mass) && kk.z > 0.9, `${n}: its blow shoves the keeper ${kk?.m} m, away`)
    ok(mob(kind, false, mass, shed) === undefined, `${n}: flag off, no shove`)
  }
  ok(mobKnock('pooler', 4) === KNOCK.heavy && mobKnock('shambler') === KNOCK.mob, 'a gathered pooler shoves a little harder')
  // the champion's slam (champ2) shoves; flag off it does not
  const slam = (flag: boolean) => { const { c, ch } = up(flag); ch.state = 'windup'; ch.attack = 'slam'; ch.t = 0.001; ch.ax = 0; ch.az = 1; ch.queue = []; stepCombat(c, FLAT, { x: 0, y: 0, z: 3 }, DT); return c.kick }
  const sk = slam(true); ok(!!sk && sk.m === KNOCK.champ && sk.z > 0.9, `champ2: the slam shoves ${sk?.m} m, away`)
  ok(slam(false) === undefined, 'flag off: the slam does not shove')
}
// (6) the wire: a shove rides the hurt row (k), junk is refused; the walker takes it once
{
  const w = encodeKick({ x: 0.6, z: 0.8, m: 1.4 }), d = decodeKick({ d: 10, ...w })
  ok(!!d && Math.abs(d.m - 1.4) < 1e-9 && Math.abs(Math.hypot(d.x, d.z) - 1) < 1e-9, 'a kick round-trips the hurt row')
  ok(decodeKick({ d: 10 }) === null && decodeKick({ k: [0, 0, 1] }) === null && decodeKick({ k: [1, 0, -1] }) === null && decodeKick({ k: ['a', 0, 1] }) === null, 'no k / no direction / no metres / junk: none')
  ok(decodeKick({ k: [1, 0, 50] })!.m === KNOCK.max, 'a huge one from the wire is capped')
  sendKick({ x: 1, z: 0, m: 1 }); ok(takeKick()?.m === 1 && takeKick() === null, 'the walker takes a kick once')
  const walker = readFileSync('src/app/shimmer/open/ather/walker.tsx', 'utf8'), layer = readFileSync('src/app/shimmer/open/ather/combat-layer.tsx', 'utf8')
  ok(/takeKick\(\)[\s\S]{0,200}launchKeeper\(lc, kb\.x, kb\.z, kb\.pull \? pullSpeed\(kb\.m\) : kickSpeed\(kb\.m\), KNOCK\.up\)/.test(walker), 'the walker shoves itself (its own collision; M131 s1: a snatch\'s pull at pullSpeed)')
  ok(addKick({ x: 1, z: 0, m: 1.8 }, { x: 0, z: 1, m: 3, pull: true }).m === 3 && addKick({ x: 0, z: 1, m: 3, pull: true }, { x: 1, z: 0, m: 1.8 }).pull === true && pullSpeed(3) > kickSpeed(3), 'M131 s1: a pull is never capped or out-shoved')
  // M361 (d8a4d2eb, 12-01) put the ?hollowtest sim timer (noteSim) between the step and the hand-off: allow up to 2 lines between, same tick
  ok(/stepCombat\(C, T, feet, dt\)\n(?:[^\n]*\n){0,2}\s*if \(C\.kick\) \{ sendKick\(C\.kick\); C\.kick = undefined \}/.test(layer), 'the layer hands my shove to the walker')
  ok(/relay\(HURT_KIND, \{ \.\.\.encodeHurt\(e\.dmg\), \.\.\.encodeKick\(e\.k\) \}/.test(layer) && /decodeKick\(m\.data\); if \(kk\) sendKick\(kk\)/.test(layer), 'a mate\'s shove rides the hurt row both ways')
  ok(/<VolleyMarks c=\{c\}/.test(layer), 'the landing marks are drawn')
}
console.log(`champ-moves: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
