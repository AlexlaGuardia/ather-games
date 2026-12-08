// BETA M493 s4: bots on the climb, walked by numbers. Run: npx tsx src/app/shimmer/open/ather/crucible-squads.test.ts
import { buildCrucible, walkGrid, climbRoute, CRUCIBLE_SEED, WALK_CELL, type WalkGrid } from './crucible-map'
import { seatMatch, stepSquads, squadSummary, crucibleSquads, roamLeg, huntTarget, MID_DOOR, SQUAD, HUNT_R, type SquadMatch } from './crucible-squads'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const AT = { x: -300, z: 300, y: 140 }
const c = buildCrucible(CRUCIBLE_SEED, AT)
const grids: WalkGrid[] = [0, 1, 2, 3].map(l => walkGrid(c, l))
const climb = (pad: number) => climbRoute(c, grids, c.pads[pad])
const ME = [{ id: 'keeper', name: 'Keeper' }]
const free = (g: WalkGrid, x: number, z: number) => {
  const i = Math.floor((x - g.x0) / WALK_CELL), j = Math.floor((z - g.z0) / WALK_CELL)
  return i >= 0 && j >= 0 && i < g.nx && j < g.nz && !g.blocked[i + j * g.nx]
}

// ── the flag ──
ok(crucibleSquads('?crucible=1&squads=4') === 4 && crucibleSquads('?crucible=1') === 0 && crucibleSquads('?squads=5') === 0 && crucibleSquads('?squads=x') === 0 && crucibleSquads('?squads=2') === 2, '&squads= parse')

// ── the seats: 4 squads of 4, the keeper's squad on the keeper's chamber, the rest round the pinwheel ──
const seat = (humanChamber = 0, humans = ME) => seatMatch(c, grids, climb, 4, humans, humanChamber)
const m0 = seat()
ok(m0.bots.length === 16, `16 bodies, got ${m0.bots.length}`)
ok(m0.bots.filter(b => b.bot).length === 15 && m0.bots.filter(b => !b.bot).length === 1, '15 bots fill round 1 keeper')
ok(m0.roster.ready, 'the 4x4 roster reads ready (every seat taken)')
ok(new Set(m0.bots.map(b => b.name.toLowerCase())).size === 16, 'every body has its own name')
ok(!m0.bots.some(b => b.bot && b.name.toLowerCase() === 'keeper'), 'no bot wears the keeper\'s name')
for (let k = 0; k < 4; k++) ok(m0.bots.filter(b => b.squad === k).length === SQUAD, `squad ${k} has 4`)
ok(new Set(m0.bots.map(b => b.chamber)).size === 4, 'the four squads stand in four chambers')
for (const hc of [0, 1, 2, 3]) {
  const m = seat(hc), me = m.bots.find(b => !b.bot)!
  ok(me.chamber === hc, `keeper on chamber ${hc}: its squad stands in chamber ${me.chamber}`)
}
for (const b of m0.bots) {
  const pad = c.pads[b.chamber * 5 + MID_DOOR]
  ok(pad.chamber === b.chamber, `body ${b.id}: its pad is its chamber's`)
  ok(Math.hypot(b.x - pad.x, b.z - pad.z) <= 2 && Math.abs(b.y - pad.y) < 1e-6, `body ${b.id} not on its pad (${Math.hypot(b.x - pad.x, b.z - pad.z).toFixed(2)} m off)`)
}
// no humans = 16 bots
ok(seatMatch(c, grids, climb, 4, []).bots.every(b => b.bot), 'an empty lobby = 16 bots')
ok(seatMatch(c, grids, climb, 2, ME).bots.length === 8, '&squads=2 = 8 bodies')

// ── determinism ──
const run = (s: number, secs: number) => { const m = seat(); for (let t = 0; t < secs; t += 0.1) stepSquads(m, 0.1); return m }
const sig = (m: SquadMatch) => JSON.stringify(m.bots.map(b => [b.x.toFixed(3), b.y.toFixed(3), b.z.toFixed(3), b.level, b.mode, b.climbed]))
ok(sig(run(0, 60)) === sig(run(0, 60)), 'the same match stepped twice went two ways')

// ── the walk: 600 game s at the walker's 0.1 s cap; every floor step stays on a free cell of its floor ──
const m = seat()
const start = m.bots.map(b => ({ x: b.x, z: b.z }))
let offGrid = 0, firstOff = ''
let firstClimbT = -1
for (let step = 0; step < 6000; step++) {
  stepSquads(m, 0.1)
  if (firstClimbT < 0 && m.bots.some(b => b.climbed > 0)) firstClimbT = m.t
  for (const b of m.bots) {
    if (!b.bot || b.mode !== 'roam') continue
    const g = grids[b.level]
    if (Math.abs(b.y - g.y) > 0.1) { offGrid++; if (!firstOff) firstOff = `${b.id} roaming at y ${b.y.toFixed(2)} on level ${b.level} (floor ${g.y})` ; continue }
    if (!free(g, b.x, b.z)) { offGrid++; if (!firstOff) firstOff = `${b.id} roaming on a blocked cell (${b.x.toFixed(1)}, ${b.z.toFixed(1)}) level ${b.level}` }
  }
}
ok(offGrid === 0, `a roaming bot left its floor's free cells ${offGrid}x: ${firstOff}`)
const S = squadSummary(m)
m.bots.forEach((b, i) => { if (b.bot) ok(Math.hypot(b.x - start[i].x, b.z - start[i].z) > 10, `bot ${b.id} barely moved`) })
const me = m.bots.find(b => !b.bot)!
ok(me.x === start[m.bots.indexOf(me)].x && me.level === 0, 'the keeper\'s body is never stepped (the player moves it)')
ok(S.climbed === 15, `every bot climbed a stair in 600 s (${S.climbed}/15)`)
ok(firstClimbT > 0 && firstClimbT < 240, `the first stair is climbed inside 4 game minutes (t=${firstClimbT.toFixed(1)})`)
ok(S.maxLevel === 3, `some bot reached the Vault (max level ${S.maxLevel})`)
// a body's level matches the floor it stands on (it changed floor by a stair, never by teleport)
for (const b of m.bots) if (b.bot && b.mode === 'roam') ok(Math.abs(b.y - c.floors[b.level].y) < 0.1, `${b.id} level ${b.level} but y ${b.y.toFixed(2)}`)
// they hunted: legs aimed at another squad's body
ok(S.hunted > 0, `no roam leg ever hunted (hunted ${S.hunted})`)

// ── the hunter: the nearest OTHER squad's body on the SAME floor, within HUNT_R ──
{
  const h = seat()
  const [a, b2, b3] = [h.bots[1], h.bots[4], h.bots[8]]   // squads 0, 1, 2
  const mate = h.bots[2]
  a.x = 0; a.z = 0; a.level = 1
  mate.x = 1; mate.z = 0; mate.level = 1
  b2.x = 10; b2.z = 0; b2.level = 1
  b3.x = 5; b3.z = 0; b3.level = 2
  for (const o of h.bots) if (![a, mate, b2, b3].includes(o)) { o.x = 999; o.level = 0 }
  ok(huntTarget(a, h.bots) === b2, 'hunt: skips its squad-mate and the body a floor up, takes the other squad\'s')
  b2.x = HUNT_R + 1
  ok(huntTarget(a, h.bots) === null, 'hunt: nobody inside HUNT_R = nobody')
}
// a roam leg comes back to where it started (the climb picks up from there)
{
  const h = seat(), b = h.bots[1], pad = c.pads[b.chamber * 5 + MID_DOOR]
  b.x = c.centre.x + 30; b.z = c.centre.z + 30
  for (const o of h.bots) if (o !== b) o.level = 9
  const leg = roamLeg(b, grids[0], h.bots)
  ok(leg.length >= 3, `a roam leg out of the centre (${leg.length} pts)`)
  ok(leg.length > 0 && Math.hypot(leg[leg.length - 1].x - b.x, leg[leg.length - 1].z - b.z) < 1e-6, 'a roam leg ends where it began')
  void pad
}

console.log(`crucible-squads: ${pass} passed, ${fails.length} failed`)
for (const f of fails.slice(0, 30)) console.log('  FAIL', f)
if (fails.length) process.exit(1)
