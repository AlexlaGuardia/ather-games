// node test: npx tsx src/app/shimmer/open/shared/zone-fight.test.ts (BETA M348 s3: each zone owner runs its zones' Hollows)
import { idBase, encodeRows, decodeRows, encodeZoneSnap, applyRows, settleRunners, inMyZones, withMine, hitsByRunner, enterBubbles, leaveBubbles, ZSNAP_MAX, HAND_KEEP_MS, type ZHollow } from './zone-fight'
import { zoneAt, type Owners } from './zone-owner'
import { newCombat, spawnHollow, stepCombat, populate, remoteH, type Terrain, type Combat } from '../ather/combat'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const T: Terrain = { heightAt: () => 0, walkable: () => true }
const HS = (c: Combat) => c.hollows as ZHollow[]
const fresh = (me: string, seed: number) => { const c = newCombat(seed); c.bubbles = true; enterBubbles(c, me, null); return c }

// ids: each client mints from its own base
ok(idBase('p_aaaa') !== idBase('p_bbbb') && idBase('p_aaaa') >= 2 ** 20 && idBase('p_aaaa') < 2 ** 33, `own id bases (${idBase('p_aaaa')} vs ${idBase('p_bbbb')})`)
{ const c = newCombat(1); enterBubbles(c, 'p_aaaa', null); ok(c.nextId === idBase('p_aaaa') && spawnHollow(c, T, 0, 0).id === idBase('p_aaaa'), 'entering bubbles moves my next id to my base') }

// zone 2,2 = x,z in -100..100; zone 3,2 = x 100..300, z -100..100. A owns 2,2, B owns 3,2. Both stand at the seam x = 100.
const owners: Owners = { '2,2': 'A', '3,2': 'B' }
{ // OWNER-ONLY SPAWN: strays rise only in a zone I own, even standing on the seam
  const A = fresh('A', 3), B = fresh('B', 4)
  for (let i = 0; i < 30; i++) {
    withMine(A, () => populate(A, T, 99, 0, 11, undefined, inMyZones(owners, 'A')))
    withMine(B, () => populate(B, T, 101, 0, 11, undefined, inMyZones(owners, 'B')))
    A.hollows = A.hollows.slice(0, 2); B.hollows = B.hollows.slice(0, 2)   // keep topping up
  }
  for (let i = 0; i < 5; i++) { withMine(A, () => populate(A, T, 99, 0, 11, undefined, inMyZones(owners, 'A'))); withMine(B, () => populate(B, T, 101, 0, 11, undefined, inMyZones(owners, 'B'))) }
  ok(A.hollows.length > 0 && HS(A).every(h => zoneAt(h.x, h.z).id === '2,2'), `A (on the seam) spawns only in its zone 2,2 (${A.hollows.length}, ${HS(A).filter(h => zoneAt(h.x, h.z).id !== '2,2').length} outside)`)
  ok(B.hollows.length > 0 && HS(B).every(h => zoneAt(h.x, h.z).id === '3,2'), `B spawns only in 3,2 (${HS(B).filter(h => zoneAt(h.x, h.z).id !== '3,2').length} outside)`)
  const ctl = newCombat(3); populate(ctl, T, 99, 0, 11)
  ok(HS(ctl).some(h => zoneAt(h.x, h.z).id !== '2,2'), 'control: the same top-up without the zone test does cross the seam (the assert can see it)')
  // NO DOUBLE AT THE EDGE: after a snap each way, each side holds every Hollow once, and each Hollow has ONE runner
  applyRows(A, T, 'B', decodeRows(encodeZoneSnap(B, { x: 101, z: 0 })), false, 0)
  applyRows(B, T, 'A', decodeRows(encodeZoneSnap(A, { x: 99, z: 0 })), false, 0)
  settleRunners(A, owners, 'A', new Set(['A', 'B'])); settleRunners(B, owners, 'B', new Set(['A', 'B']))
  const ids = (c: Combat) => c.hollows.map(h => h.id)
  ok(new Set(ids(A)).size === A.hollows.length && new Set(ids(B)).size === B.hollows.length, 'no duplicate ids on either side')
  ok(JSON.stringify([...ids(A)].sort()) === JSON.stringify([...ids(B)].sort()), `both sides see the same Hollows (${A.hollows.length} / ${B.hollows.length})`)
  const runA = new Set(HS(A).filter(h => h.by === undefined).map(h => h.id)), runB = new Set(HS(B).filter(h => h.by === undefined).map(h => h.id))
  ok([...runA].every(id => !runB.has(id)) && runA.size + runB.size === A.hollows.length, `every Hollow is run by exactly one of us (A ${runA.size}, B ${runB.size})`)
  ok(HS(A).filter(h => h.by === 'B').every(h => runB.has(h.id)), 'what A draws as B\'s, B runs')
}

{ // HANDOVER CARRIES THE FIGHT: A runs three in 2,2 and has hurt one; the book gives 2,2 to B
  const A = fresh('A', 5), B = fresh('B', 6)
  const hs = [spawnHollow(A, T, 10, 10), spawnHollow(A, T, -20, 5), spawnHollow(A, T, 30, -40)]
  hs[0].hp = 3.4; hs[1].x = 12.3; hs[1].z = 7.8
  applyRows(B, T, 'A', decodeRows(encodeZoneSnap(A, { x: 0, z: 0 })), false, 0)   // B already draws them
  const o2: Owners = { '2,2': 'B' }
  const r = settleRunners(A, o2, 'A', new Set(['A', 'B']))
  ok(r.handed.get('B')?.length === 3 && HS(A).every(h => h.by === 'B'), 'A hands all three to B and stops running them')
  const wire = JSON.parse(JSON.stringify({ h: encodeRows(r.handed.get('B')!) }))
  applyRows(B, T, 'A', decodeRows(wire), true, 1000)
  const t = settleRunners(B, o2, 'B', new Set(['A', 'B']))
  ok(t.took.length === 3 && HS(B).every(h => h.by === undefined), `B takes all three over (${t.took.length})`)
  const b0 = B.hollows.find(h => h.id === hs[0].id), b1 = B.hollows.find(h => h.id === hs[1].id)
  ok(!!b0 && b0.hp === 4 && b0.maxHp === hs[0].maxHp, `the hurt one keeps its hp (${b0?.hp} of ${b0?.maxHp}; was 3.4, rows carry whole hp)`)
  ok(!!b1 && Math.abs(b1.x - 12.3) < 0.06 && Math.abs(b1.z - 7.8) < 0.06, `and its spot (${b1?.x}, ${b1?.z})`)
  // A's next snap no longer has them; B keeps running them (they are its own now)
  applyRows(B, T, 'A', decodeRows(encodeZoneSnap(A, { x: 0, z: 0 })), false, 1100)
  ok(B.hollows.length === 3, 'A\'s empty snap does not take B\'s new Hollows away')
  // a handed Hollow B's book has not caught up on yet stays (HAND_KEEP_MS), then goes if nobody gives it to B
  const C2 = fresh('B', 7)
  applyRows(C2, T, 'A', decodeRows(wire), true, 0)
  settleRunners(C2, { '2,2': 'A' }, 'B', new Set(['A', 'B']))
  applyRows(C2, T, 'A', [], false, HAND_KEEP_MS - 1)
  ok(C2.hollows.length === 3, 'a hand-over B\'s book has not caught up with is kept while it is fresh')
  applyRows(C2, T, 'A', [], false, HAND_KEEP_MS + 1)
  ok(C2.hollows.length === 0, 'and let go after HAND_KEEP_MS if A keeps not sending it')
}

{ // THE RUNNER VANISHES (tab closed): B is in A's zone, the book hands 2,2 to B; B carries on from the last snap
  const A = fresh('A', 8), B = fresh('B', 9)
  const h = spawnHollow(A, T, 5, 5); h.hp = 7
  applyRows(B, T, 'A', decodeRows(encodeZoneSnap(A, { x: 0, z: 0 })), false, 0)
  const r = settleRunners(B, { '2,2': 'B' }, 'B', new Set(['B']))
  ok(r.took.length === 1 && B.hollows[0].hp === 7 && (B.hollows[0] as ZHollow).by === undefined, `B owns it with its hp unchanged (${B.hollows[0]?.hp})`)
  const E = fresh('B', 10)
  applyRows(E, T, 'A', decodeRows(encodeZoneSnap(A, { x: 0, z: 0 })), false, 0)
  settleRunners(E, {}, 'B', new Set(['B']))
  ok(E.hollows.length === 0, 'nobody left in the zone: its Hollows go (the zone empties)')
  const F = fresh('B', 11)
  applyRows(F, T, 'A', decodeRows(encodeZoneSnap(A, { x: 0, z: 0 })), false, 0)
  settleRunners(F, {}, 'B', new Set(['A', 'B']))
  ok(F.hollows.length === 1, 'runner still here, zone unowned for a moment: kept (its runner still sends it)')
}

{ // PER-HOLLOW AUTHORITY in the sim: a Hollow somebody else runs only eases, takes no damage from my round, queues a net hit
  const c = fresh('A', 12)
  const mine = spawnHollow(c, T, 0, 6), theirs = spawnHollow(c, T, 0, -6) as ZHollow
  theirs.by = 'B'; theirs.nx = 0; theirs.nz = -6
  mine.state = 'chase'; theirs.state = 'chase'
  const m0 = { x: mine.x, z: mine.z }
  for (let i = 0; i < 10; i++) stepCombat(c, T, { x: 0, y: 0, z: 0 }, 0.05)
  ok(Math.hypot(mine.x - m0.x, mine.z - m0.z) > 0.3, 'my Hollow runs its AI (closes on me)')
  ok(Math.abs(theirs.z + 6) < 0.01, `B's Hollow holds B's word (z ${theirs.z.toFixed(2)})`)
  ok(remoteH(c, theirs) && !remoteH(c, mine), 'remoteH: per Hollow under bubbles')
  const hp0 = theirs.hp
  c.rounds.push({ x: 0, y: 1.4, z: -3, vx: 0, vy: 0, vz: -60, life: 0.2, dmg: 5, crit: 9 } as never)
  stepCombat(c, T, { x: 0, y: 0, z: 0 }, 0.05)
  ok(theirs.hp === hp0 && (c.netHits ?? []).some(x => x.id === theirs.id), `my round on B's Hollow: no hp change, a net hit queued (${(c.netHits ?? []).length})`)
  ok(hitsByRunner(c, c.netHits ?? []).get('B')?.length === 1, 'and that hit goes to B')
  // FLAG OFF = the old path: `by` means nothing, the whole sim is local (a host) or remote (a guest)
  const off = newCombat(13), h2 = spawnHollow(off, T, 0, -6) as ZHollow; h2.by = 'B'; h2.state = 'chase'
  for (let i = 0; i < 10; i++) stepCombat(off, T, { x: 0, y: 0, z: 0 }, 0.05)
  ok(Math.abs(h2.z + 6) > 0.3 && !remoteH(off, h2), 'flag off: a stray `by` changes nothing (the host runs it)')
  leaveBubbles(c); c.bubbles = false
  ok(HS(c).every(h => h.by === undefined), 'leaving bubbles clears every runner')
}

{ // a row never moves a Hollow I run (two owners in the book's lag): a snap is ignored, a hand-over only lowers its hp
  const c = fresh('A', 16), h = spawnHollow(c, T, 1, 1) as ZHollow, full = h.hp
  applyRows(c, T, 'B', [[h.id, 0, 50, 50, 0, 2, h.maxHp, 0, 0, 2, 2]], false, 0)
  ok(h.by === undefined && h.x === 1 && h.hp === full && c.hollows.length === 1, 'B\'s snap row for my Hollow is ignored')
  applyRows(c, T, 'B', [[h.id, 0, 50, 50, 0, 2, h.maxHp, 0, 0, 2, 2]], true, 0)
  ok(h.by === undefined && h.x === 1 && h.hp === 2, `B's hand-over of it: still mine, its lower hp kept (${h.hp})`)
}

{ // the wire
  const c = fresh('A', 14)
  for (let i = 0; i < 60; i++) spawnHollow(c, T, (i % 10) * 3, Math.floor(i / 10) * 3, i % 3 === 0 ? 'crawler' : 'shambler')
  const s = encodeZoneSnap(c, { x: 0, z: 0 })
  ok(s.h.length === ZSNAP_MAX && JSON.stringify(s).length < 2048, `snap capped at ${ZSNAP_MAX} and under the 2 KB relay cap (${JSON.stringify(s).length} B)`)
  ok(decodeRows({ h: [[1, 0, 0, 0, 0, 5, 10, 0, 0, 2, 2], [2, 0, 0, 0, 0, -1, 10, 0, 0, 2, 2], ['x'], [3, 0, 0, 0, 0, 5, 10, 0, 0, 2]] }).length === 1 && decodeRows(null).length === 0, 'junk rows are dropped')
  const g = fresh('B', 15); (g.hollows as ZHollow[]).push(...[])
  applyRows(g, T, 'A', decodeRows(s), false, 0)
  ok(g.hollows.length === ZSNAP_MAX && HS(g).every(h => h.by === 'A' && h.home === zoneAt(h.x, h.z).id), 'rows land as A\'s, with their home zone')
}

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS')
process.exit(fails ? 1 : 0)
