// npx tsx src/app/shimmer/open/ather/rootwalkers.test.ts
// BETA M131 s1 (?rootwalkers=1): the ring mob's mind. Flag, the slam / snatch choice by distance, the slam's line, the snatch's pull
// and its 3 s grab immunity + the gap before a slam, the horde's drift along ring 1's edge, the peel-off inward, barely knocked back,
// a kill = grey matter, flag off = none, and the newborn's fight (wilds-sim) under its death cap.
import { newCombat, stepCombat, weightOf, SHAMBLER, type Combat, type CombatEvent } from './combat'
import { ROOT, ROOTWALKERS_DEFAULT, rootwalkersOn, rootChoice, onSlamLine, newRoots, spawnRootwalker, spawnHorde, rimAt, rimNear, inward, makeRim, RIM, offEdge, grabImmune, burstRally, rallied, inwardAt, rimVoid, type Rim } from './rootwalkers'
import { readFileSync } from 'fs'
import { FLAT, rootFight } from './wilds-sim'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  x', m) } }
const DT = 1 / 60
const rr01 = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x) }
const st = (h: { state: string }) => h.state   // a read the sim moves under tsc's narrowing
const on = (seed = 1) => { const c = newCombat(seed); c.roots = newRoots(); return c }
const run = (c: Combat, feet: { x: number; y: number; z: number }, secs: number, each?: (evs: CombatEvent[]) => void) => { for (let t = 0; t < secs; t += DT) { stepCombat(c, FLAT, feet, DT); c.keeper.hp = Math.max(c.keeper.hp, 1); each?.(c.events) } }

// (1) the flag: off for everyone by default; ?rootwalkers=1 on, =0 off
ok(ROOTWALKERS_DEFAULT === false && !rootwalkersOn('') && !rootwalkersOn('?hollows2=1') && rootwalkersOn('?rootwalkers=1') && rootwalkersOn('?a=2&rootwalkers=1') && !rootwalkersOn('?rootwalkers=0'), 'flag: default off, ?rootwalkers=1 on')

// (2) slam / snatch by distance
ok(rootChoice(2, false) === 'slam' && rootChoice(ROOT.slam.start, false) === 'slam', 'close in: slam')
ok(rootChoice(5.5, false) === 'slam' && ROOT.slam.start > ROOT.slam.reach, 's2a: the slam starts from past its line\'s reach (its wind-up lunge carries it in)')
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
  const feet = { x: 0, y: 0, z: 0 }, hp0 = c.keeper.hp; let ev: CombatEvent | undefined, closest = Infinity
  for (let t = 0; t < 2.5 && !ev; t += DT) { if (st(h) === 'windup' && h.root!.act === 'slam' && h.t < ROOT.slam.windup * 0.5) feet.x = side; stepCombat(c, FLAT, feet, DT); ev = c.events.find(e => e.kind === 'root-slam'); closest = Math.min(closest, Math.hypot(h.x - feet.x, h.z - feet.z)) }
  return { ev: ev as Extract<CombatEvent, { kind: 'root-slam' }> | undefined, lost: hp0 - c.keeper.hp, closest }
}
{ const a = slamAt(0), b = slamAt(2.2)
  ok(!!a.ev && a.ev.hit && a.lost >= ROOT.slam.damage - 1, `slam on the line: hit, -${a.lost} hp`)
  ok(!!b.ev && !b.ev.hit && b.lost === 0, 'a 2.2 m sidestep in the wind-up: the slam misses (the line was locked)')
  ok(a.closest >= ROOT.slam.stop - 0.05, `s2a: its wind-up lunge stops ${a.closest.toFixed(2)} m short of a keeper standing on the line (>= ${ROOT.slam.stop})`) }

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
  const c = on(4), E = rimAt(20000), I = inward(E.x, E.z)
  const feet = { x: E.x + I.x * 60, y: 0, z: E.z + I.z * 60 }   // 60 m inside: wakes it, far past its notice
  run(c, feet, 0.1)
  const ms = c.hollows.filter(h => h.root)
  ok(c.roots!.hordes.length === 1 && ms.length >= ROOT.horde.min && ms.length <= ROOT.horde.max, `a horde of ${ms.length} woke on the edge`)
  ok(ms.every(h => offEdge(h.x, h.z) < ROOT.horde.spread + 2), 'every member on the edge')
  const s0 = c.roots!.hordes[0].s, mean = () => { const xs = c.hollows.filter(h => h.root && h.root.role === 'horde'); return { x: xs.reduce((s, h) => s + h.x, 0) / xs.length, z: xs.reduce((s, h) => s + h.z, 0) / xs.length } }
  const m0 = mean(); c.roots!.hordes[0].raidT = 999
  run(c, feet, 15)
  const m1 = mean(), moved = Math.hypot(m1.x - m0.x, m1.z - m0.z)
  ok(moved > 6 && moved < 15 * ROOT.drift * ROOT.catchUp, `it drifts ${moved.toFixed(1)} m in 15 s (a shamble)`)
  ok(offEdge(m1.x, m1.z) < 4, `along the edge (centre ${offEdge(m1.x, m1.z).toFixed(1)} m off it)`)
  const ds = Math.abs(c.roots!.hordes[0].s - s0)
  ok(ds > 6 && ds < 15 * ROOT.drift + 0.5, `its anchor walked ${ds.toFixed(1)} m along the rim in 15 s (ground speed = the shamble, s2a)`)
  ok(c.hollows.filter(h => h.root).every(h => h.state === 'wander'), 'nobody noticed a keeper 60 m in')
  // (7) the peel-off: a raid walks inward
  c.roots!.hordes[0].raidT = 0
  let raid = 0; run(c, feet, 0.05, evs => { for (const e of evs) if (e.kind === 'root-raid') raid += e.n })
  const rs = c.hollows.filter(h => h.root?.role === 'raid'), d0 = rs.map(h => offEdge(h.x, h.z))
  ok(raid >= 1 && raid <= 2 && rs.length === raid && c.hollows.filter(h => h.root?.role === 'horde').length >= 3, `${raid} peeled off, the horde holds`)
  const t0 = rs.map(h => Math.hypot(h.root!.rx! - h.x, h.root!.rz! - h.z)), I0 = rs.map(h => inward(h.x, h.z))
  run(c, feet, 10)
  const d1 = rs.map(h => offEdge(h.x, h.z)), t1 = rs.map(h => Math.hypot((h.root!.rx ?? h.x) - h.x, (h.root!.rz ?? h.z) - h.z))
  ok(rs.every((h, i) => t1[i] < t0[i] - 5 && d1[i] > d0[i] + 2), `the raiders walk inward along the rim's normal, off it onto the land (${d0.map((d, i) => `${(t0[i] - t1[i]).toFixed(1)} m in, ${(d1[i] - d).toFixed(1)} off`).join('; ')})`)
  ok(I0.every(I => Math.abs(Math.hypot(I.x, I.z) - 1) < 1e-9), '(inward is a unit vector)')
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
  const c = newCombat(4), E = rimAt(1000)
  for (let t = 0; t < 2; t += DT) stepCombat(c, FLAT, { x: E.x, y: 0, z: E.z }, DT)
  ok(!c.roots && c.hollows.length === 0, 'flag off: no Rootwalkers on the edge')
  const d = on(4); ok(spawnHorde(d, FLAT, E.x, E.z) !== null, '(the same spot spawns one with it on)')
}

// (12) s2a THE RIM IS MEASURED (Magii RULED-AFK athernyx e85e3c1: ring 1 = the outermost band at the map's own edge, the Rootwalkers
// walk it at the RIM). Read against the REAL tiles (public/open/wilds/*.biome, the cells walkableIn() calls water):
{
  const DIR = new URL('../../../../../public/open/wilds/', import.meta.url).pathname
  const tiles = (JSON.parse(readFileSync(DIR + 'tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number }[] }).tiles
  const bio = new Map(tiles.map(t => [`${t.tx},${t.ty}`, readFileSync(DIR + t.name + '.biome')]))
  const land = (x: number, z: number) => { const tx = Math.floor((x + 500) / 1000), ty = Math.floor((z + 500) / 1000), b = bio.get(`${tx},${ty}`); if (!b) return false
    const i = Math.floor((x - tx * 1000 + 500) / 4), j = Math.floor((z - ty * 1000 + 500) / 4); return b[j * 250 + i] !== 0 }
  const onLand = (R: Rim) => { let n = 0, dry = 0; for (let s = 0; s < R.len; s += 5) { const p = rimAt(s, R); n++; if (land(p.x, p.z)) dry++ } return dry / n }
  const nearWater = (x: number, z: number, r: number) => { for (let a = 0; a < 24; a++) for (let d = 4; d <= r; d += 4) if (!land(x + Math.cos(a * Math.PI / 12) * d, z + Math.sin(a * Math.PI / 12) * d)) return true; return false }
  const atEdge = (R: Rim) => { let n = 0, edge = 0; for (let s = 0; s < R.len; s += 50) { const p = rimAt(s, R); n++; if (nearWater(p.x, p.z, 48)) edge++ } return edge / n }
  // a polygon's inside (even-odd), to ask how much of the land the rim takes in
  const inside = (R: Rim, x: number, z: number) => { let c = false; for (let k = 0, n = R.x.length, j = n - 1; k < n; j = k++) if ((R.z[k] > z) !== (R.z[j] > z) && x < (R.x[j] - R.x[k]) * (z - R.z[k]) / (R.z[j] - R.z[k]) + R.x[k]) c = !c; return c }
  const within = (R: Rim) => { let n = 0, inn = 0; for (let x = -8500; x < 3500; x += 50) for (let z = -5500; z < 3500; z += 50) if (land(x, z)) { n++; if (inside(R, x, z)) inn++ } return inn / n }
  const circle = makeRim(Array.from({ length: 720 }, (_, k) => [ROOT.ring.cx + Math.cos(k * Math.PI / 360) * 3500, ROOT.ring.cz + Math.sin(k * Math.PI / 360) * 3500]).flat())
  const L = onLand(RIM), E = atEdge(RIM), W = within(RIM), cL = onLand(circle), cE = atEdge(circle), cW = within(circle)
  console.log(`  rim: ${RIM.x.length} points, ${(RIM.len / 1000).toFixed(1)} km; on land ${(L * 100).toFixed(1)}%, water within 48 m ${(E * 100).toFixed(1)}%, takes in ${(W * 100).toFixed(1)}% of the land`)
  console.log(`  (s1's circle r 3500: on land ${(cL * 100).toFixed(1)}%, at the shore ${(cE * 100).toFixed(1)}%, takes in ${(cW * 100).toFixed(1)}%)`)
  ok(L === 1, `every 5 m of the rim stands on land (${(L * 100).toFixed(2)}%)`)
  ok(E >= 0.97, `the rim IS the shore: water within 48 m along ${(E * 100).toFixed(1)}% of it`)
  ok(W >= 0.9, `the OUTERMOST band: the rim takes in ${(W * 100).toFixed(1)}% of the land (only islands and its 16 m strip outside)`)
  ok(cL < 1 && cE < 0.97 && cW < 0.9, 'the instrument sees s1\'s circle fail all three')
  // the horde spawns ON the measured rim, on land, by a keeper near it: a real walkable read (the tiles), not FLAT
  const T = { heightAt: () => 0, walkable: land }
  let good = 0, tried = 0, landward = 0
  for (let s = 0; s < RIM.len; s += RIM.len / 40) {
    const P = rimAt(s), I = inward(P.x, P.z), kx = P.x + I.x * 40, kz = P.z + I.z * 40, c = on(7 + tried)
    if (land(kx, kz) && !land(P.x - I.x * 60, P.z - I.z * 60)) landward++
    tried++; const hd = spawnHorde(c, T, kx, kz); if (!hd) continue
    const ms = c.hollows.filter(h => h.root)
    if (ms.every(h => land(h.x, h.z) && offEdge(h.x, h.z) < ROOT.horde.spread + 2) && Math.abs(rimNear(rimAt(hd.s).x, rimAt(hd.s).z).d) < 1e-6) good++
  }
  ok(landward >= tried * 0.85, `inward points onto the land (40 m in = land, 60 m out = sea) at ${landward}/${tried} (a raid walks in, not into the sea)`)
  ok(good === tried, `40 spots round the rim: a horde spawns on land on the rim at ${good}/${tried}`)
}

// (13) s2a THE BACK-OFF: a keeper who only backs straight off the slam (after a human's reaction) is caught; a sidestep still beats it
{
  const tryBack = (d0: number, react: number, speed = 4.2) => {
    const c = on(11), h = spawnRootwalker(c, FLAT, 0, d0, 0); h.state = 'chase'
    const feet = { x: 0, y: 0, z: 0 }, hp0 = c.keeper.hp; let ev: Extract<CombatEvent, { kind: 'root-slam' }> | undefined, since = -1, closest = Infinity
    for (let t = 0; t < 4 && !ev; t += DT) {
      if (st(h) === 'windup' && h.root!.act === 'slam') { if (since < 0) since = 0; since += DT; closest = Math.min(closest, Math.hypot(h.x - feet.x, h.z - feet.z)) }
      if (since > react) feet.z -= speed * DT   // straight back, away from it along its line
      stepCombat(c, FLAT, feet, DT); ev = c.events.find(e => e.kind === 'root-slam') as typeof ev
    }
    return { hit: !!ev?.hit, lost: hp0 - c.keeper.hp, closest }
  }
  const runs = [3.5, 4.2, 4.8].flatMap(d => [0.25, 0.35, 0.5].map(r => ({ d, r, ...tryBack(d, r) })))
  const hits = runs.filter(r => r.hit).length
  console.log(`  backing off a slam (start 3.5/4.2/4.8 m x reaction 0.25/0.35/0.5 s): ${runs.map(r => r.hit ? 'H' : '.').join('')} = ${hits}/${runs.length} caught`)
  ok(hits >= 1, `a keeper backing straight off takes the slam at least once in ${runs.length} (${hits})`)
  ok(hits >= runs.length / 2, `and most of the time (${hits}/${runs.length}): backing off is not the answer, a sidestep is`)
  ok(runs.every(r => r.closest >= ROOT.slam.stop - 0.3), `the lunge never runs into the keeper (closest ${Math.min(...runs.map(r => r.closest)).toFixed(2)} m)`)
  const sprint = tryBack(4.8, 0, 4.2)
  ok(!sprint.hit, 'a keeper already walking off at the tell (no reaction lag, from the edge of reach) still gets clear: one is outwalkable')
}


// (14) s2b VINE: links my keeper inside 10 m, drains slowly, the drain heals it a little; never slams or snatches; the link BREAKS past
// 10 m (and the drain stops); it re-forms when the keeper comes back (after its relink pause)
{
  const c = on(20), v = spawnRootwalker(c, FLAT, 0, 8, 0, 0, 0, 'horde', 'vine'); v.state = 'chase'; v.hp = 100
  const feet = { x: 0, y: 0, z: 0 }, evs: CombatEvent[] = [], step = () => { stepCombat(c, FLAT, feet, DT); evs.push(...c.events) }
  ok(v.maxHp === ROOT.vine.hp && ROOT.vine.hp < ROOT.hp, `a vine is a softer body (${v.maxHp} hp)`)
  step()
  ok(!!v.root!.link && c.roots!.links === 1 && evs.some(e => e.kind === 'root-vine' && e.on && e.id === v.id), 'inside 10 m: linked at once')
  const hp0 = c.keeper.hp, vh0 = v.hp
  for (let t = 0; t < 3; t += DT) step()
  const lost = hp0 - c.keeper.hp, healed = v.hp - vh0, want = 3 / ROOT.vine.tick
  ok(lost >= want - 1 && lost <= want + 1, `a slow drain: -${lost} hp in 3 s (1 a ${ROOT.vine.tick} s)`)
  ok(healed > 0 && Math.abs(healed - lost * ROOT.vine.heal) < 1e-6, `the drain heals the vine a little: +${healed.toFixed(2)} hp`)
  ok(c.roots!.slams === 0 && c.roots!.snatches === 0 && Math.hypot(v.x, v.z) >= ROOT.vine.hold - 0.3, `it stands off at ${Math.hypot(v.x, v.z).toFixed(1)} m: no slam, no snatch`)
  // walk away (a keeper's 4.2 m/s; it follows at 1.35): the link breaks past 10 m
  let brokeAt = -1, hpBreak = 0
  for (let t = 0; t < 4 && brokeAt < 0; t += DT) { feet.z -= 4.2 * DT; step(); if (evs.some(e => e.kind === 'root-vine' && !e.on)) { brokeAt = Math.hypot(v.x - feet.x, v.z - feet.z); hpBreak = c.keeper.hp } }
  const breakT = c.clock!
  const be = evs.find(e => e.kind === 'root-vine' && !e.on) as Extract<CombatEvent, { kind: 'root-vine' }> | undefined
  ok(!!be && be.broke && c.roots!.breaks === 1 && !v.root!.link, `past 10 m the link BREAKS (at ${brokeAt.toFixed(2)} m)`)
  ok(brokeAt > ROOT.vine.link - ROOT.chase * DT * 1.5 && brokeAt < ROOT.vine.link + 0.3, `(right at its reach, not before: ${brokeAt.toFixed(2)} m, read after its own step closer)`)
  { const h1 = c.keeper.hp; for (let t = 0; t < 1; t += DT) { feet.z -= 4.2 * DT; step() } ok(c.keeper.hp === h1 && h1 === hpBreak, 'and the drain stops with it') }
  // come back inside: it may not re-link inside its pause, it does after
  feet.x = v.x; feet.z = v.z - 6
  while (c.clock! - breakT < ROOT.vine.relink - 0.1) { step(); feet.x = v.x; feet.z = v.z - 6 }
  const early = c.roots!.links
  for (let t = 0; t < 1; t += DT) { step(); feet.x = v.x; feet.z = v.z - 6 }
  ok(early === 1 && c.roots!.links === 2 && !!v.root!.link, `back inside: re-linked after its ${ROOT.vine.relink} s pause (${early} -> ${c.roots!.links})`)
  // party: a mate inside 10 m is drained too (their side applies it)
  const d = on(21), w = spawnRootwalker(d, FLAT, 0, 8, 0, 0, 0, 'horde', 'vine'); w.state = 'recover'; w.t = 99
  d.others = [{ id: 'mate', x: 3, y: 0, z: 6 }]
  let mate = 0; for (let t = 0; t < 2; t += DT) { stepCombat(d, FLAT, { x: 0, y: 0, z: -40 }, DT); for (const e of d.events) if (e.kind === 'hurt-other' && e.id === 'mate') mate += e.dmg }
  ok(mate >= 3 && mate <= 5 && !w.root!.link, `every keeper within 10 m: a party mate drained ${mate} in 2 s (mine, 48 m off, not linked)`)
}

// (15) s2b ROLLER: curls (a creak), rolls along a LOCKED line, bursts on a hit and rallies the Rootwalkers near it (+15% for 10 s);
// a sidestep in the curl beats it; its rally comes once per 30 s
{
  const c = on(22), r = spawnRootwalker(c, FLAT, 0, 10, 0, 0, 0, 'horde', 'roller'); r.state = 'chase'
  const b = spawnRootwalker(c, FLAT, 6, 6, 0); b.state = 'recover'; b.t = 99   // a plain one nearby, standing (8.5 m from the keeper)
  const far = spawnRootwalker(c, FLAT, 40, 40, 0); far.state = 'recover'; far.t = 99
  const feet = { x: 0, y: 0, z: 0 }, evs: CombatEvent[] = [], hp0 = c.keeper.hp
  for (let t = 0; t < 4 && !evs.some(e => e.kind === 'root-burst'); t += DT) { stepCombat(c, FLAT, feet, DT); evs.push(...c.events) }
  const curl = evs.findIndex(e => e.kind === 'root-curl'), roll = evs.findIndex(e => e.kind === 'root-roll'), bu = evs.find(e => e.kind === 'root-burst') as Extract<CombatEvent, { kind: 'root-burst' }> | undefined
  ok(curl >= 0 && roll > curl && !!bu && bu.hit, 'it curls, rolls, and bursts on the keeper')
  ok(hp0 - c.keeper.hp >= ROOT.roller.damage - 1, `the burst hurts: -${hp0 - c.keeper.hp} hp`)
  ok(bu!.rallied === 2 && rallied(c, r) && rallied(c, b) && !rallied(c, far), `it rallies the Rootwalkers near it (${bu?.rallied}: itself + the one 8 m off; not the one 50 m off)`)
  ok(c.roots!.slams === 0 && c.roots!.snatches === 0, '(the roll came first: no slam, no snatch)')
  // the rally: +15% pace, ends after 10 s
  const pace = (rally: boolean) => { const d = on(23), h = spawnRootwalker(d, FLAT, 0, 14, 0); h.state = 'chase'; if (rally) h.root!.rally = 1e9
    for (let t = 0; t < 1; t += DT) stepCombat(d, FLAT, { x: 0, y: 0, z: 0 }, DT); return 14 - h.z }
  const p0 = pace(false), p1 = pace(true)
  ok(Math.abs(p1 / p0 - ROOT.roller.rally.mult) < 0.02 && ROOT.roller.rally.mult >= 1.1 && ROOT.roller.rally.mult <= 1.2, `rallied it closes ${(p1 / p0 * 100 - 100).toFixed(1)}% faster (10-20%)`)
  const until = b.root!.rally!
  ok(Math.abs(until - c.clock! - ROOT.roller.rally.secs) < 0.05, `for ${ROOT.roller.rally.secs} s`)
  c.clock = until + 0.01; ok(!rallied(c, b), 'then it wears off')
  // once per 30 s each
  const d = on(24), q = spawnRootwalker(d, FLAT, 0, 0, 0, 0, 0, 'horde', 'roller'), o = spawnRootwalker(d, FLAT, 3, 0, 0)
  d.clock = 100; const n1 = burstRally(d, q); d.clock = 100 + ROOT.roller.rally.every - 0.5; const n2 = burstRally(d, q); d.clock = 100 + ROOT.roller.rally.every + 0.01; const n3 = burstRally(d, q)
  ok(n1 === 2 && n2 === 0 && n3 === 2 && rallied(d, o), `a roller's rally: ${n1}, again inside 30 s ${n2}, after ${n3}`)
  void o
  // a sidestep in the curl: the roll misses (no burst), it uncurls and may roll again in `again` s
  const e = on(25), s2 = spawnRootwalker(e, FLAT, 0, 10, 0, 0, 0, 'horde', 'roller'); s2.state = 'chase'
  const f2 = { x: 0, y: 0, z: 0 }, ev2: CombatEvent[] = []
  let missAt = -1
  for (let t = 0; t < 5 && missAt < 0; t += DT) {
    if (st(s2) === 'charge' && Math.hypot(s2.x - f2.x, s2.z - f2.z) < 4) f2.x += 4.2 * DT   // a late sidestep, close in, at a keeper's walk
    stepCombat(e, FLAT, f2, DT); ev2.push(...e.events)
    if (ev2.some(x => x.kind === 'root-roll') && st(s2) === 'recover') missAt = e.clock!
  }
  ok(missAt > 0 && !ev2.some(x => x.kind === 'root-burst') && e.roots!.bursts === 0, 'a late sidestep (inside 4 m of the ball): it rolls by, no burst (it turns too slowly)')
  ok(Math.abs(s2.root!.rollAt! - missAt - ROOT.roller.again) < 0.05, `it may roll again ${ROOT.roller.again} s later`)
}

// (16) s2b: a few variants mixed into every horde (a plain one at its middle)
{
  let ok16 = 0; const seen = { vine: 0, roller: 0, plain: 0 }
  for (let sd = 30; sd < 50; sd++) {
    const c = on(sd), E = rimAt(sd * 1000), hd = spawnHorde(c, FLAT, E.x, E.z); if (!hd) continue
    const ms = c.hollows.filter(h => h.root?.horde === hd.id), nv = ms.filter(h => h.root!.v === 'vine').length, nr = ms.filter(h => h.root!.v === 'roller').length
    seen.vine += nv; seen.roller += nr; seen.plain += ms.length - nv - nr
    if (nv >= ROOT.mix.vine[0] && nv <= ROOT.mix.vine[1] && nr >= ROOT.mix.roller[0] && nr <= ROOT.mix.roller[1] && ms.length - nv - nr >= 2 && !ms[0].root!.v) ok16++
  }
  ok(ok16 === 20, `20 hordes: each has 1-2 vines, 1-2 rollers, the rest plain (${ok16}/20; ${seen.vine} vines, ${seen.roller} rollers, ${seen.plain} plain)`)
}

// (10c) s2c: a roller is NOT starved in a mixed horde (prod 121003: 5 plains slamming a pinned keeper held both wind-up slots, and the
// roller walked in to slam range, under its 5 m roll band, never curling in 240 wall s). Its curl is its own clock: it curls within
// a few s every seed, and holds its roll band while ready; after a burst it waits rally.every before the next roll
{ let worst = 0, never = 0, again = 0
  for (let seed = 1; seed <= 60; seed++) {
    const c = on(100 + seed), feet = { x: 0, y: 0, z: 0 }
    // the plains are mid-fight: two already wind up a slam (random time left), the rest recover or close in, as on prod
    for (let i = 0; i < 5; i++) { const a = rr01(seed * 7 + i) * Math.PI * 2, r = 3 + rr01(seed * 13 + i) * 2, h = spawnRootwalker(c, FLAT, Math.cos(a) * r, Math.sin(a) * r, 0)
      h.yaw = Math.atan2(-h.x, -h.z)
      if (i < 2) { h.state = 'windup'; h.t = 0.2 + rr01(seed * 17 + i) * 0.9; h.root!.act = 'slam'; h.root!.ax = -h.x / r; h.root!.az = -h.z / r } else if (i < 4) { h.state = 'recover'; h.t = rr01(seed * 19 + i) * 1.5 } else h.state = 'chase' }
    const ro = spawnRootwalker(c, FLAT, 9, 0, 0, 0, 0, 'horde', 'roller'); ro.state = 'chase'
    let first = -1, curls = 0
    for (let t = 0; t < 75; t += DT) { stepCombat(c, FLAT, feet, DT); c.keeper.hp = c.keeper.maxHp; for (const e of c.events) if (e.kind === 'root-curl' && e.id === ro.id) { curls++; if (first < 0) first = t } }
    if (first < 0) never++; else worst = Math.max(worst, first)
    // a pinned keeper is burst on each roll: rollAt = +30 s, so 2-3 curls in 75 s. Fewer = it came back ready inside its slam stop
    // (2.2 m) and never left (live 131024: a roller with sawRoll, 0 rolls in 240 wall s)
    if (curls > 3 || curls < 2) again++
  }
  ok(never === 0 && worst <= 0.5, `s2c: a ready roller in its band beside 5 plains mid-slam curls at once every seed (60; ${never} never, worst first curl ${worst.toFixed(2)} s, cap 0.5)`)
  // inside its band (4 m off a pinned keeper, ready): it steps back out to its band and curls; it does not stand and slam
  let band = 0
  for (let seed = 1; seed <= 20; seed++) {
    const c = on(300 + seed), feet = { x: 0, y: 0, z: 0 }, a = rr01(seed * 23) * Math.PI * 2
    const ro = spawnRootwalker(c, FLAT, Math.cos(a) * 4, Math.sin(a) * 4, 0, 0, 0, 'horde', 'roller'); ro.state = 'chase'
    let curl = false, slam = false
    for (let t = 0; t < 4 && !curl && !slam; t += DT) { stepCombat(c, FLAT, feet, DT); c.keeper.hp = c.keeper.maxHp; for (const e of c.events) { if (e.kind === 'root-curl') curl = true; if (e.kind === 'root-slam' || e.kind === 'root-snatch') slam = true } }
    if (curl && !slam) band++
  }
  ok(band === 20, `s2c: a ready roller 4 m off backs out to its ${ROOT.roller.min}-${ROOT.roller.max} m band and curls, no slam (${band}/20)`)
  ok(again === 0, `s2c: after a burst it rolls again once its ${ROOT.roller.rally.every} s are up, never sooner (2-3 curls in 75 s; ${again} seeds off)`)
}

// (10d) s2c HORDES AVOID VOID STRETCHES (hub call 12-03; prod survey: 3.9 km of the 76 km rim, 69 stretches, is over the fall lip
// within 40 m inland). A synthetic void on the real rim: a 200 m stretch in every km (20%, harsher than prod's 5%), 30 m discs set
// 0..40 m in. A keeper walks the rim 20 m in from every 500 m (she may walk over the void: keepers fall on their own); the hordes
// that wake, drift, chase and raid round her never put a body over the void
{
  const discs: { x: number; z: number }[] = [], cell = new Map<string, { x: number; z: number }[]>(), DR = 30
  for (let km = 0; km * 1000 < RIM.len; km++) for (let sc = km * 1000 + 400; sc <= km * 1000 + 600; sc += 40) for (const k of [5, 35]) {
    const P = rimAt(sc), I = inwardAt(sc), d = { x: P.x + I.x * k, z: P.z + I.z * k }; discs.push(d)
    const key = `${Math.floor(d.x / 100)},${Math.floor(d.z / 100)}`; (cell.get(key) ?? cell.set(key, []).get(key)!).push(d)
  }
  const voidAt = (x: number, z: number) => { const cx = Math.floor(x / 100), cz = Math.floor(z / 100)
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const d of cell.get(`${cx + i},${cz + j}`) ?? []) if ((d.x - x) ** 2 + (d.z - z) ** 2 < DR * DR) return true
    return false }
  const VT = { ...FLAT, voidAt }
  let samples = 0, over = 0, near = 0, hordes = 0, raids = 0, keeperOver = 0, firstOver = ''
  for (let s0 = 0, i = 0; s0 < RIM.len; s0 += 500, i++) {
    const c = on(500 + i)
    for (let t = 0; t < 60; t += DT) {
      const sk = s0 + 0.8 * t, P = rimAt(sk), I = inwardAt(sk), feet = { x: P.x + I.x * 20, y: 0, z: P.z + I.z * 20 }
      if (voidAt(feet.x, feet.z)) keeperOver++
      stepCombat(c, VT, feet, DT); c.keeper.hp = c.keeper.maxHp
      if (Math.round(t / DT) % 15) continue
      for (const h of c.hollows) if (h.root && h.hp > 0) {
        samples++
        if (voidAt(h.x, h.z)) { over++; if (!firstOver) firstOver = `s0 ${s0} t ${t.toFixed(1)} (${h.x.toFixed(0)}, ${h.z.toFixed(0)}) ${h.state} ${h.root.role}` }
        if (discs.some(d => (d.x - h.x) ** 2 + (d.z - h.z) ** 2 < (DR + 25) ** 2)) near++
      }
    }
    hordes += c.roots!.hordes.length ? 1 : 0; raids += c.roots!.raids
  }
  console.log(`  s2c void: ${discs.length} discs, ${samples} body samples, ${near} within 25 m of the void, ${over} over it; keeper over it ${keeperOver} steps; ${hordes} hordes awake, ${raids} raids`)
  ok(over === 0, `s2c: 0 horde bodies over the void across every spawn point (${over}/${samples}${firstOver ? '; first ' + firstOver : ''})`)
  ok(hordes >= 100 && near > 1000 && keeperOver > 0 && raids > 0, `s2c: the case is live: hordes woke (${hordes}), bodies came within 25 m of it (${near}), the keeper walked over it (${keeperOver}), raids went (${raids})`)
  // a keeper who walks onto the void with a crowd on her (chasing, slamming, rolling, pressed together): no body follows her over
  { let o2 = 0, n2 = 0
    for (let seed = 1; seed <= 20; seed++) {
      const c = on(700 + seed), HV = { ...FLAT, voidAt: (_x: number, z: number) => z > 0 }, feet = { x: 0, y: 0, z: 2 }
      for (let i = 0; i < 9; i++) spawnRootwalker(c, HV, -4 + i, -1.5 - rr01(seed * 31 + i) * 4, 0, 0, 0, 'horde', i === 3 ? 'roller' : i === 6 ? 'vine' : undefined).state = 'chase'
      for (let t = 0; t < 20; t += DT) { feet.x = Math.sin(t) * 3; stepCombat(c, HV, feet, DT); c.keeper.hp = c.keeper.maxHp; for (const h of c.hollows) if (h.root) { n2++; if (h.z > 0) o2++ } }
    }
    ok(o2 === 0, `s2c: a crowd of 9 on a keeper standing 2 m over the void never crosses its edge (${o2}/${n2} body steps over)`)
  }
  // the rim pieces: a stretch with no voidAt is never void; the synthetic stretch is, and the wake skips past it
  ok(!rimVoid(FLAT, 450) && rimVoid(VT, 500) && !rimVoid(VT, 1000 + 850), 'rimVoid: off with no field, on over a stretch, off past it')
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
  // s2a (assert MOVED, its meaning changed): s1 read 'taken >= 4' when the raid's only blows were snatches (3 hp, x2). Now the slam
  // starts from 5.8 m, so it pre-empts the second snatch, and this bot STRAFES (2.6 m/s across) every second it is not backing off:
  // it sidesteps every locked line (60/60), which is the dodge working as built. So: every raid still lands a pull on it, and a crowd
  // of 3 (where its strafe runs into another body's line) now takes the slam: s1 read 9 hp there (snatches only, 0 slams landed)
  ok(two.taken >= 3 && two.pulled >= N, `but it reaches the keeper: ${two.taken.toFixed(1)} hp a raid, ${two.pulled} pulls`)
  ok(three.taken >= 12, `s2a: a crowd of 3 lands slams on the newborn now (${three.taken.toFixed(1)} hp a fight; s1: 9, no slam landed)`)
  ok(three.snatches > 0 && three.pulled > 0 && three.slams > 0, `slams (${three.slams}) and snatches (${three.snatches}) both fire against the newborn`)
  // s2b: with the variants mixed in (a raid of a plain one + a roller; a horde edge of plain, vine, roller): same caps
  const mix = (n: number, kinds: ('vine' | 'roller' | undefined)[]) => { let died = 0, taken = 0, drained = 0, bursts = 0, rallied = 0
    for (let s = 1; s <= N; s++) { const r = rootFight(s, n, kinds); if (r.died) died++; taken += r.taken; drained += r.drained; bursts += r.bursts; rallied += r.rallied }
    return { died, taken: taken / N, drained, bursts, rallied } }
  const m2 = mix(2, [undefined, 'roller']), m3 = mix(3, [undefined, 'vine', 'roller'])
  console.log(`  s2b raid of 2 (plain + roller), ${N}: died ${m2.died} taken ${m2.taken.toFixed(1)} bursts ${m2.bursts} rallied ${m2.rallied}`)
  console.log(`  s2b horde edge of 3 (plain + vine + roller), ${N}: died ${m3.died} taken ${m3.taken.toFixed(1)} drained ${m3.drained} bursts ${m3.bursts} rallied ${m3.rallied}`)
  ok(m2.died <= N * 0.1, `s2b mixed raid of 2: deaths ${m2.died}/${N} (<= 10%)`)
  ok(m3.died <= N * 0.2, `s2b mixed horde edge of 3: deaths ${m3.died}/${N} (<= 20%)`)
  ok(m3.drained > 0 && m3.bursts + m2.bursts > 0, `the variants act on the newborn (drained ${m3.drained}, bursts ${m2.bursts + m3.bursts})`)
}

console.log(`rootwalkers: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
