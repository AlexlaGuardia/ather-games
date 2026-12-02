// node test: npx tsx src/app/shimmer/open/shared/roof-boss.test.ts (BETA M360 s5: the rooftop boss graybox; wave -> boss -> done)
import { roofBossId, isRoofBoss, roofOfBoss, roofBossSpot, stepRoofBoss, newRoofBossBook, ROOF_BOSS_PREFIX, type RoofNow } from './roof-boss'
import { roofOf, roofWalk, topUpRoof, newRoofFill, roofAll, ROOF_HOLLOWS, ROOF_REFILL_S } from './zone-roof'
import { champZone } from './zone-champ'
import { zoneAt } from './zone-owner'
import { ROOF_BOSS } from '../ather/champion'
import { buildTower, roofHole, TOWER_SEED } from '../ather/tower'
import { newCombat, spawnHollow, type Terrain } from '../ather/combat'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

const t = buildTower(TOWER_SEED, { x: 100, z: -60 }, () => 0)
const r = roofOf(t, roofHole(t))
const bid = roofBossId(r.id)
ok(ROOF_BOSS === ROOF_BOSS_PREFIX, 'champion.ts keeps the same boss prefix (its drop guard)')
ok(isRoofBoss(bid) && !isRoofBoss('first-wilds:3:4') && !isRoofBoss(undefined) && roofOfBoss(bid) === r.id, `the boss id ${bid} names its roof`)
ok(bid.length <= 64, 'the boss id fits the champion row (decodeChamp: <= 64)')

// ── its zone is the ROOF's (the M348 hand-over / take-over / draw paths key off this) ──
const sp = roofBossSpot(r)
ok(champZone({ nx: sp.x, nz: sp.z, nodeId: bid }) === r.id, 'a rooftop boss belongs to the roof zone')
ok(champZone({ nx: sp.x, nz: sp.z, nodeId: 'n1' }) === zoneAt(sp.x, sp.z).id, 'any other champion: its ground cell, as before')
ok(roofWalk(r, sp.x, sp.z) && roofWalk(r, sp.x + 3, sp.z) && roofWalk(r, sp.x, sp.z - 3), `it rises on the roof, a body's width clear of the hole and the parapet (${sp.x.toFixed(1)}, ${sp.z.toFixed(1)})`)
{ const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2; ok(Math.hypot(sp.x - cx, sp.z - cz) < 16, 'near the roof\'s middle') }

// ── one cycle: wave -> cleared -> boss -> fell -> done (no second) -> nobody on it -> reset -> wave again ──
{
  const b = newRoofBossBook()
  const S = (o: Partial<RoofNow>): RoofNow => ({ holding: true, held: true, raised: false, alive: 0, up: false, fell: false, ...o })
  let s = stepRoofBoss(b, r.id, S({}))
  ok(s.phase === 'wave' && s.raise && !s.wake, 'the holder on a fresh roof: raise the wave')
  s = stepRoofBoss(b, r.id, S({ raised: true, alive: 8 }))
  ok(s.phase === 'wave' && !s.wake, 'wave up: no boss')
  s = stepRoofBoss(b, r.id, S({ raised: true, alive: 1 }))
  ok(!s.wake, 'one left: no boss yet')
  s = stepRoofBoss(b, r.id, S({ raised: true, alive: 0, holding: false }))
  ok(!s.wake && !s.raise, 'cleared, but I do not hold the roof: I raise nothing (the holder does)')
  s = stepRoofBoss(b, r.id, S({ raised: true, alive: 0 }))
  ok(s.wake && !s.raise, 'cleared, holding: the boss rises')
  s = stepRoofBoss(b, r.id, S({ raised: true, up: true }))
  ok(s.phase === 'boss' && !s.wake && !s.raise, 'boss up: nothing else rises')
  s = stepRoofBoss(b, r.id, S({ raised: true, fell: true }))
  ok(s.phase === 'done' && !s.wake && !s.raise, 'it fell: done')
  for (let k = 0; k < 5; k++) s = stepRoofBoss(b, r.id, S({ raised: true }))
  ok(s.phase === 'done' && !s.wake && !s.raise, 'and it never rises again while the roof is held (fell flag cleared or not)')
  s = stepRoofBoss(b, r.id, S({ holding: false, held: true, raised: true }))
  ok(s.phase === 'done' && !s.reset, 'handed to another holder: still done, no reset')
  s = stepRoofBoss(b, r.id, S({ holding: false, held: false, raised: true }))
  ok(s.reset && !s.wake, 'nobody on the roof: the zone resets')
  s = stepRoofBoss(b, r.id, S({}))
  ok(s.phase === 'wave' && s.raise, 'the next holder raises a fresh wave')
}
{ // a watcher (not the holder) sees the boss, then it is gone: done there too, so a later hand-over never raises a second
  const b = newRoofBossBook(), S = (o: Partial<RoofNow>): RoofNow => ({ holding: false, held: true, raised: true, alive: 0, up: false, fell: false, ...o })
  stepRoofBoss(b, r.id, S({ up: true }))
  let s = stepRoofBoss(b, r.id, S({}))
  ok(s.phase === 'done', 'a watcher: the boss it drew is gone = done (no champ-down reaches a watcher)')
  s = stepRoofBoss(b, r.id, S({ holding: true }))
  ok(!s.wake && !s.raise, 'the roof handed to the watcher afterwards: no second boss, no second wave')
}
{ // nobody on the roof but the boss still up (its runner walked off): no reset under it
  const b = newRoofBossBook()
  const s = stepRoofBoss(b, r.id, { holding: false, held: false, raised: true, alive: 0, up: true, fell: false })
  ok(!s.reset && s.phase === 'boss', 'an empty roof with the boss still up does not reset')
}

// ── the wave is the first fill only (refill off) ──
{
  const flat: Terrain = { heightAt: () => r.y, walkable: () => true } as unknown as Terrain
  const c = newCombat(), f = newRoofFill(); let seed = 7
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const made = topUpRoof(f, r, c.hollows, 100, rnd, (x, z, k) => spawnHollow(c, flat, x, z, k), false)
  ok(made === ROOF_HOLLOWS, `the wave: ${made} raised`)
  for (const h of roofAll(c.hollows, r).slice(0, 3)) h.hp = 0
  ok(topUpRoof(f, r, c.hollows, 100 + ROOF_REFILL_S * 3, rnd, (x, z, k) => spawnHollow(c, flat, x, z, k), false) === 0, 'refill off: a kill is never replaced (the wave can be cleared)')
  ok(topUpRoof(f, r, c.hollows, 100 + ROOF_REFILL_S * 3, rnd, (x, z, k) => spawnHollow(c, flat, x, z, k)) === 1, 'refill on (the s2 default): one comes back')
}

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS')
process.exit(fails ? 1 : 0)
