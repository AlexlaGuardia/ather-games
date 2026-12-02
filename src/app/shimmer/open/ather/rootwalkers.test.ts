// npx tsx src/app/shimmer/open/ather/rootwalkers.test.ts
// BETA M131 s1 (?rootwalkers=1): the ring mob's mind. Flag, the slam / snatch choice by distance, the slam's line, the snatch's pull
// and its 3 s grab immunity + the gap before a slam, the horde's drift along ring 1's edge, the peel-off inward, barely knocked back,
// a kill = grey matter, flag off = none, and the newborn's fight (wilds-sim) under its death cap.
import { newCombat, stepCombat, weightOf, SHAMBLER, type Combat, type CombatEvent } from './combat'
import { ROOT, ROOTWALKERS_DEFAULT, rootwalkersOn, rootChoice, onSlamLine, newRoots, spawnRootwalker, spawnHorde, ringPoint, ringAngle, offEdge, grabImmune } from './rootwalkers'
import { FLAT, rootFight } from './wilds-sim'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  x', m) } }
const DT = 1 / 60
const st = (h: { state: string }) => h.state   // a read the sim moves under tsc's narrowing
const on = (seed = 1) => { const c = newCombat(seed); c.roots = newRoots(); return c }
const run = (c: Combat, feet: { x: number; y: number; z: number }, secs: number, each?: (evs: CombatEvent[]) => void) => { for (let t = 0; t < secs; t += DT) { stepCombat(c, FLAT, feet, DT); c.keeper.hp = Math.max(c.keeper.hp, 1); each?.(c.events) } }

// (1) the flag: off for everyone by default; ?rootwalkers=1 on, =0 off
ok(ROOTWALKERS_DEFAULT === false && !rootwalkersOn('') && !rootwalkersOn('?hollows2=1') && rootwalkersOn('?rootwalkers=1') && rootwalkersOn('?a=2&rootwalkers=1') && !rootwalkersOn('?rootwalkers=0'), 'flag: default off, ?rootwalkers=1 on')

// (2) slam / snatch by distance
ok(rootChoice(2, false) === 'slam' && rootChoice(ROOT.slam.start, false) === 'slam', 'close in: slam')
ok(rootChoice(4.9, false) === null, 'between the slam start and its reach: it closes (no act)')
ok(rootChoice(6, false) === 'snatch' && rootChoice(ROOT.snatch.max, false) === 'snatch', 'just out of slam reach: snatch')
ok(rootChoice(6, true) === null, 'grab-immune: no snatch')
ok(rootChoice(ROOT.snatch.max + 0.5, false) === null, 'past the snatch: nothing')
ok(rootChoice(3, true) === 'slam', 'immunity is for grabs only: a slam still comes')

// (3) the slam's line: ~5 m ahead, narrow
ok(onSlamLine(0, 0, 0, 1, 0, 4) && onSlamLine(0, 0, 0, 1, 0.6, 2), 'on the line ahead')
ok(!onSlamLine(0, 0, 0, 1, 2, 3) && !onSlamLine(0, 0, 0, 1, 0, -2) && !onSlamLine(0, 0, 0, 1, 0, 5.6), 'beside / behind / past its reach: missed')

// (4) the slam lands on a keeper who stays on its line, misses one who sidesteps during the wind-up
const slamAt = (side: number) => {
  const c = on(2), h = spawnRootwalker(c, FLAT, 0, 3, 0); h.state = 'chase'
  const feet = { x: 0, y: 0, z: 0 }, hp0 = c.keeper.hp; let ev: CombatEvent | undefined
  for (let t = 0; t < 2.5 && !ev; t += DT) { if (st(h) === 'windup' && h.root!.act === 'slam' && h.t < ROOT.slam.windup * 0.5) feet.x = side; stepCombat(c, FLAT, feet, DT); ev = c.events.find(e => e.kind === 'root-slam') }
  return { ev: ev as Extract<CombatEvent, { kind: 'root-slam' }> | undefined, lost: hp0 - c.keeper.hp }
}
{ const a = slamAt(0), b = slamAt(2.2)
  ok(!!a.ev && a.ev.hit && a.lost >= ROOT.slam.damage - 1, `slam on the line: hit, -${a.lost} hp`)
  ok(!!b.ev && !b.ev.hit && b.lost === 0, 'a 2.2 m sidestep in the wind-up: the slam misses (the line was locked)') }

// (5) the snatch: pulled 3 m in; 3 s grab-immune; a readable gap before any slam
{
  const c = on(3), a = spawnRootwalker(c, FLAT, 0, 6.5, 0), b = spawnRootwalker(c, FLAT, 0, -6.5, 0); a.state = 'chase'; b.state = 'recover'; b.t = 99
  const feet = { x: 0, y: 0, z: 0 }
  let sn: Extract<CombatEvent, { kind: 'root-snatch' }> | undefined, kick = c.kick, at = 0
  for (let t = 0; t < 2 && !sn; t += DT) { stepCombat(c, FLAT, feet, DT); sn = c.events.find(e => e.kind === 'root-snatch') as typeof sn; if (sn) { kick = c.kick; at = c.clock! } }
  ok(!!sn && sn.hit && !!kick?.pull && Math.abs(kick.m - ROOT.snatch.pull) < 1e-6 && kick.z > 0.99, `snatch: pulled ${kick?.m} m toward it (pull flag ${kick?.pull})`)
  ok(grabImmune(c) && Math.abs(c.roots!.immuneUntil - at - ROOT.snatch.immune) < 1e-6, 'and 3 s grab-immune after')
  // the second one, on the other side, wakes now: it may not snatch inside the window, it may after
  b.state = 'chase'; b.t = 0; c.kick = undefined
  const s3 = spawnRootwalker(c, FLAT, 3.5, 0, 0); s3.state = 'chase'   // one already in slam reach when the pull lands: it must wait out the gap
  let early = 0, slamStart = Infinity
  for (let t = 0; c.clock! - at < ROOT.snatch.immune - 0.05; t += DT) { stepCombat(c, FLAT, feet, DT); c.keeper.hp = 100; if (st(b) === 'windup' && b.root!.act === 'snatch') early++; if (st(s3) === 'windup' && s3.root!.act === 'slam') slamStart = Math.min(slamStart, c.clock! - at)
    if (Math.hypot(b.x, b.z) < 6) { b.x = 0; b.z = -6.5 } }   // hold it at snatch range
  ok(early === 0, 'no second grab inside the 3 s')
  ok(slamStart >= ROOT.snatch.gap - 1e-6 && slamStart < ROOT.snatch.gap + 0.1, `the gap: no slam wind-up for ${slamStart.toFixed(2)} s after the snatch (>= ${ROOT.snatch.gap})`)
  let late = false
  for (let t = 0; t < 2 && !late; t += DT) { stepCombat(c, FLAT, feet, DT); c.keeper.hp = 100; if (st(b) === 'windup' && b.root!.act === 'snatch') late = true; if (Math.hypot(b.x, b.z) < 6) { b.x = 0; b.z = -6.5 } }
  ok(late, 'after the window it may grab again')
}

// (6) the horde: spawned on ring 1's edge by a keeper near it; drifts ALONG the edge as one body
{
  const c = on(4), E = ringPoint(1.0), I = { x: (ROOT.ring.cx - E.x) / ROOT.ring.r1, z: (ROOT.ring.cz - E.z) / ROOT.ring.r1 }
  const feet = { x: E.x + I.x * 60, y: 0, z: E.z + I.z * 60 }   // 60 m inside: wakes it, far past its notice
  run(c, feet, 0.1)
  const ms = c.hollows.filter(h => h.root)
  ok(c.roots!.hordes.length === 1 && ms.length >= ROOT.horde.min && ms.length <= ROOT.horde.max, `a horde of ${ms.length} woke on the edge`)
  ok(ms.every(h => offEdge(h.x, h.z) < ROOT.horde.spread + 2), 'every member on the edge')
  const a0 = ringAngle(ms[0].x, ms[0].z), mean = () => { const xs = c.hollows.filter(h => h.root && h.root.role === 'horde'); return { x: xs.reduce((s, h) => s + h.x, 0) / xs.length, z: xs.reduce((s, h) => s + h.z, 0) / xs.length } }
  const m0 = mean(); c.roots!.hordes[0].raidT = 999
  run(c, feet, 15)
  const m1 = mean(), moved = Math.hypot(m1.x - m0.x, m1.z - m0.z)
  ok(moved > 6 && moved < 15 * ROOT.drift * ROOT.catchUp, `it drifts ${moved.toFixed(1)} m in 15 s (a shamble)`)
  ok(offEdge(m1.x, m1.z) < 4, `along the edge (centre ${offEdge(m1.x, m1.z).toFixed(1)} m off it)`)
  ok(c.hollows.filter(h => h.root).every(h => h.state === 'wander'), 'nobody noticed a keeper 60 m in')
  void a0
  // (7) the peel-off: a raid walks inward
  c.roots!.hordes[0].raidT = 0
  let raid = 0; run(c, feet, 0.05, evs => { for (const e of evs) if (e.kind === 'root-raid') raid += e.n })
  const rs = c.hollows.filter(h => h.root?.role === 'raid'), d0 = rs.map(h => Math.hypot(h.x - ROOT.ring.cx, h.z - ROOT.ring.cz))
  ok(raid >= 1 && raid <= 2 && rs.length === raid && c.hollows.filter(h => h.root?.role === 'horde').length >= 3, `${raid} peeled off, the horde holds`)
  run(c, feet, 10)
  const d1 = rs.map(h => Math.hypot(h.x - ROOT.ring.cx, h.z - ROOT.ring.cz))
  ok(rs.every((h, i) => d1[i] < d0[i] - 5), `the raiders walk inward (${d0.map((d, i) => (d - d1[i]).toFixed(1)).join(', ')} m)`)
}

// (8) barely knocked back; a hit never breaks its wind-up
{
  const c = on(5), h = spawnRootwalker(c, FLAT, 0, 3, 0)
  ok(weightOf(h) === ROOT.weight && ROOT.weight >= 4, 'a shove divides by its weight')
  h.state = 'windup'; h.t = 1; h.root!.act = 'slam'; h.root!.ax = 0; h.root!.az = -1
  c.rounds.push({ x: 0, y: 1.05, z: 2.2, vx: 0, vy: 0, vz: 60, life: 1, dmg: 20, crit: 30, shove: 1 })
  stepCombat(c, FLAT, { x: 0, y: 0, z: 0 }, DT)
  ok(h.hp < ROOT.hp && st(h) === 'windup', `a round hurts it (${Math.ceil(h.hp)}) and its wind-up holds`)
  ok(Math.abs(h.z - 3) < 0.25, `shoved ${Math.abs(h.z - 3).toFixed(2)} m`)
  ok(SHAMBLER.hp < ROOT.hp, 'heavier than a walker')
}

// (9) beaten: it settles and leaves grey matter
{
  const c = on(6), h = spawnRootwalker(c, FLAT, 0, 20, 0); h.hp = 0
  stepCombat(c, FLAT, { x: 0, y: 0, z: 0 }, DT)
  ok(!c.hollows.includes(h) && c.drops.length === 1 && c.drops[0].amount >= ROOT.drop && c.roots!.settled === 1, `a kill: grey matter x${c.drops[0]?.amount}, settled ${c.roots!.settled}`)
}

// (10) flag off: nothing spawns on the same ground
{
  const c = newCombat(4), E = ringPoint(1.0)
  for (let t = 0; t < 2; t += DT) stepCombat(c, FLAT, { x: E.x, y: 0, z: E.z }, DT)
  ok(!c.roots && c.hollows.length === 0, 'flag off: no Rootwalkers on the edge')
  const d = on(4); ok(spawnHorde(d, FLAT, E.x, E.z) !== null, '(the same spot spawns one with it on)')
}

// (11) THE NEWBORN'S FIGHT (wilds-sim's newcomer bot, default Repeater): a raid of 2 and a horde's edge of 3 on the keeper
{
  const N = 60, sum = (n: number) => { let died = 0, taken = 0, cleared = 0, slams = 0, snatches = 0, pulled = 0
    for (let s = 1; s <= N; s++) { const r = rootFight(s, n); if (r.died) died++; if (r.cleared) cleared++; taken += r.taken; slams += r.slams; snatches += r.snatches; pulled += r.pulled }
    return { died, cleared, taken: taken / N, slams, snatches, pulled } }
  const two = sum(2), three = sum(3)
  console.log(`  raid of 2, ${N} fights: died ${two.died} cleared ${two.cleared} taken ${two.taken.toFixed(1)} slams ${two.slams} snatches ${two.snatches} (pulled ${two.pulled})`)
  console.log(`  horde edge of 3, ${N} fights: died ${three.died} cleared ${three.cleared} taken ${three.taken.toFixed(1)} slams ${three.slams} snatches ${three.snatches} (pulled ${three.pulled})`)
  ok(two.died <= N * 0.1, `raid of 2: deaths ${two.died}/${N} (<= 10%, the pack fight's cap)`)
  ok(three.died <= N * 0.2, `horde edge of 3: deaths ${three.died}/${N} (<= 20%: danger = numbers)`)
  ok(two.taken >= 4 && two.pulled >= N, `but it reaches the keeper: ${two.taken.toFixed(1)} hp a raid, ${two.pulled} pulls (s1 conservative: a newborn backing off outwalks every slam)`)
  ok(three.snatches > 0 && three.pulled > 0 && three.slams > 0, `slams (${three.slams}) and snatches (${three.snatches}) both fire against the newborn`)
}

console.log(`rootwalkers: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
