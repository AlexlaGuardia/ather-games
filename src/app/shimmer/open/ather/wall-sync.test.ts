// npx tsx src/app/shimmer/open/ather/wall-sync.test.ts
// M428 s3 (Alex 12-04: "sync walls in multiplayer"): a keeper's lasting wall crosses the wire as one record and every other keeper
// lays the same wall (same centre, same line, the same seconds left) on their own combat clock; their own sim obeys it (a Hollow
// they run that walks in is slowed, a spit crossing it stops); it ends when the caster's does; it does nothing to keepers.
import { newCombat, spawnHollow, stepCombat, fxOn, type Terrain } from './combat'
import { runCast, stepFields, regenMultAt } from './combat-casts'
import { castForMove } from '../../play3d/cast'
import { benchCastSpec, cleanEntry } from '../shared/move-fx'
import { encodeWall, decodeWall, isOwnWall, lateSends, wallKey, loadOf, WALL_LOAD, WALL_KIND } from '../shared/wall-sync'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  ✗', m) } }
const T: Terrain = { heightAt: () => 0, walkable: () => true } as unknown as Terrain
const far = { x: 80, y: 0, z: 80 }
const step = (c: ReturnType<typeof newCombat>, secs: number, dt = 0.05) => { for (let t = 0; t < secs - 1e-9; t += dt) { stepFields(c, T, far); stepCombat(c, T, far, dt) } }
const fw = benchCastSpec(castForMove('firewall'), k => k === 'keeper:firewall' ? cleanEntry({ targeting: 'location', areaSecs: 10 }) : null)
ok(fw.lasting === true && !!fw.wallLine, `firewall saved location is a lasting LINE wall (${fw.lasting}, ${JSON.stringify(fw.wallLine)})`)
ok(WALL_KIND === 'wall', 'the relay kind')

// A lays the wall facing north at (0, 0, -5), at A's clock 3
const A = newCombat(1); A.clock = 3
const l = Math.hypot(1.6, 5)
runCast(A, T, { x: 0, y: 1.6, z: 0 }, { x: 0, y: -1.6 / l, z: -5 / l }, fw)
const fa = (A.fields ?? []).find(f => f.wall)!
ok(!!fa && !!fa.line && isOwnWall(fa, 3), 'A has its own line wall')
step(A, 2)   // 2 s later A tells a mate (a late send: 8 s left)
const msg = encodeWall(fa, A.clock!)
ok(Math.abs(msg.s - 8) < 0.06, `the record carries the seconds LEFT (${msg.s})`)
ok(JSON.stringify(msg).length < 260, `small on the wire (${JSON.stringify(msg).length} bytes)`)
const wire = JSON.parse(JSON.stringify(msg))

// B hears it at B's own clock 100
const B = newCombat(2); B.clock = 100
const fb = decodeWall(wire, 'peerA', B.clock, B.nextId++)!
ok(!!fb, 'B decodes it')
ok(!!fb && Math.hypot(fb.x - fa.x, fb.z - fa.z) < 0.01 && Math.abs(fb.line!.ang - fa.line!.ang) < 1e-3 && fb.line!.len === fa.line!.len && fb.line!.w === fa.line!.w, `same centre + line (${JSON.stringify(fb?.line)} vs ${JSON.stringify(fa.line)})`)
ok(!!fb && Math.abs((fb.until - B.clock) - (fa.until - A.clock!)) < 0.06, 'B ends it on the same clock (seconds left kept)')
ok(!!fb && fb.from === 'peerA' && fb.rid === fa.id && !isOwnWall(fb, B.clock), 'a heard wall is the mate\'s, never re-sent as mine')
ok(!!fb && fb.dps === 0 && fb.hps === 0 && !fb.cage && fb.drainsRegen === false && fb.stopsShots === fa.stopsShots && fb.wall === true, 'no damage, no heal, no regen drain; stops shots as the caster\'s')
ok(!!fb && JSON.stringify(fb.fx) === JSON.stringify(fa.fx) && (fb.fxSecs ?? 0) === (fa.fxSecs ?? 0), `the same statuses (${fb?.fx}) for the same after-secs`)
B.fields = [fb]
ok(regenMultAt(B.fields, { x: fb.x, z: fb.z }, 'me', B.clock + 1) === 1, 'no PvP: a keeper inside a mate\'s wall still refills')

// B's own sim obeys it: a Hollow B runs walks onto it and is slowed; one off its face is not; a spit on it stops
{
  const inn = spawnHollow(B, T, fb.x + 30, fb.z); inn.state = 'wander'
  const off = spawnHollow(B, T, fb.x, fb.z + 30); off.state = 'wander'
  step(B, 1)
  ok(!fxOn(inn, 'slowed') && !fxOn(off, 'slowed'), 'nobody slowed before they come near')
  inn.x = fb.x; inn.z = fb.z; off.x = fb.x; off.z = fb.z + 4
  step(B, 0.2)
  ok(fxOn(inn, 'slowed'), 'B\'s Hollow on the mate\'s wall is slowed')
  ok(!fxOn(off, 'slowed'), 'one 4 m off its face is not')
  B.spits.push({ x: fb.x, y: 1.2, z: fb.z, vx: 0, vy: 0, vz: 0, life: 3, dmg: 0 } as never)
  stepFields(B, T, far)
  ok(B.spits.length === 0, 'a spit on the mate\'s wall stops')
  step(B, 8)
  ok(!(B.fields ?? []).some(f => f.from), 'the mate\'s wall is gone when its seconds are')
}

// bad records lay nothing
for (const [bad, why] of [[null, 'null'], [{}, 'empty'], [{ ...wire, s: 0 }, 'no time left'], [{ ...wire, s: 1e6 }, 'absurd seconds'], [{ ...wire, x: NaN }, 'NaN'],
  [{ ...wire, x: 1e9 }, 'far off'], [{ ...wire, m: 5 }, 'no move'], [{ ...wire, l: { a: 0, n: -1, w: 1 } }, 'negative line']] as [unknown, string][])
  ok(decodeWall(bad, 'p', 0, 1) === null, `rejects ${why}`)
ok(decodeWall({ ...wire, fx: ['slowed', 'hp-to-zero'] }, 'p', 0, 1)!.fx!.join() === 'slowed', 'unknown statuses dropped')
ok(decodeWall({ ...wire, c: 'red;}' }, 'p', 0, 1)!.colour === '#ff9a50', 'a bad colour falls back')
ok(decodeWall({ ...wire, i: 4096 * 2 ** 20 + 7 }, 'p', 0, 1)?.rid === 4096 * 2 ** 20 + 7, 'a bubbles-fight id (zone-fight idBase, ~4.3e9) is kept')
ok(wallKey('a', 3) !== wallKey('a', 4) && wallKey('a', 3) !== wallKey('b', 3), 'one key per caster per wall')

// late joiners: a wall just laid is told to nobody extra (the broadcast went); a keeper who arrives later is told once; a gone wall is forgotten
{
  const told = new Map<number, Set<string>>()
  ok(lateSends([fa], ['p1'], told).length === 0, 'just laid: no late send')
  ok(lateSends([fa], ['p1'], told).length === 0, 'nobody new: none')
  const s = lateSends([fa], ['p1', 'p2'], told)
  ok(s.length === 1 && s[0][0] === 'p2' && s[0][1] === fa, 'a late joiner is told')
  ok(lateSends([fa], ['p1', 'p2'], told).length === 0, 'told once')
  lateSends([], ['p1', 'p2'], told)
  ok(told.size === 0, 'a wall gone is forgotten')
}
// M449 s2: a RELOADED caster keeps its net id and restarts its wall ids; its new wall i is a new wall to a mate who heard the old i
{
  ok(/^[a-z0-9]{1,16}$/.test(WALL_LOAD), 'this load has a tag')
  const f = { id: 7, moveId: 'firewall', x: 1, y: 0, z: 2, r: 3, until: 10, nextTick: 0, dps: 0, hps: 0, cage: false, stopsShots: true, colour: '#ff9a50', fx: [], wall: true } as never
  const before = encodeWall(f, 0, 'aaaa1111'), after = encodeWall(f, 0, 'bbbb2222')
  ok(before.k === 'aaaa1111' && encodeWall(f, 0).k === WALL_LOAD, 'the record carries the load tag')
  const heard = new Set([wallKey('C', before.i, loadOf(before))])
  ok(!heard.has(wallKey('C', after.i, loadOf(after))), 'the reloaded caster\'s wall 7 is NOT the one heard before the reload')
  ok(heard.has(wallKey('C', before.i, loadOf(before))), 'the same record heard twice is still one wall')
  ok(loadOf({ k: 'X<script>' }) === '' && loadOf({}) === '' && loadOf(null) === '' && wallKey('C', 7, '') === wallKey('C', 7), 'no tag / a bad tag = the old key (an older client still dedups)')
}
console.log(`wall-sync: ${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0)
