// npx tsx src/app/shimmer/open/ather/spawn-feel.test.ts
// BETA M363: the ?spawnfeel=1 spawn-feel flag. Off without it; with it Hollows rise in a V ahead of her travel, sporadic, past `inner`.
import { readFileSync } from 'node:fs'
import { newCombat, stepCombat, spawnHollow, type Terrain } from './combat'
import * as THREE from 'three'
import { spawnFeelOf, newSpawnFeel, noteFeet, stepSpawnFeel, headingOf, offHeading, gap, readout, SPAWNFEEL_DEFAULTS, SPAWNFEEL_MAX_CAP, STILL_SHARE, type SpawnFeel,
  inFrame, seenAt, reliefBlocks, pickUnseen, type SpawnView } from './spawn-feel'
import { FLOATER } from './combat'
import { lineOfSight } from './obstacles'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  x', m) } }
const FLAT = { heightAt: () => 0, walkable: () => true } as unknown as Terrain
let s = 11; const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
const sd = (v: number[]) => { const m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) }

// the url
ok(spawnFeelOf('') === null && spawnFeelOf('?hollowtest=40') === null && spawnFeelOf('?spawnfeel=0') === null, 'no flag / =0 = off')
const D = spawnFeelOf('?spawnfeel=1')!
ok(!!D && D.inner === 20 && D.outer === 40 && D.rate === 30 && D.wedge === 90 && D.lead === 2 && D.cap === 200 && D.drop === 100 && D.jitter === 0.25 && !D.god, 'defaults (inner 20, outer 40, rate 30, wedge 90, lead 2, cap 200, drop 100)')
ok(JSON.stringify(D) === JSON.stringify(SPAWNFEEL_DEFAULTS), 'the defaults are the exported table')
const P = spawnFeelOf('?waymark=greg&spawnfeel=1&inner=10&outer=60&rate=90&wedge=60&lead=3&jitter=0&cap=50&god=1')!
ok(P.inner === 10 && P.outer === 60 && P.rate === 90 && P.wedge === 60 && P.lead === 3 && P.jitter === 0 && P.cap === 50 && P.god, 'every knob overridable by URL')
ok(spawnFeelOf('?spawnfeel=1&cap=9999')!.cap === SPAWNFEEL_MAX_CAP && spawnFeelOf('?spawnfeel=1&rate=abc')!.rate === 30, 'cap clamped, junk = default')
ok(spawnFeelOf('?spawnfeel=1&inner=50&outer=30')!.outer > 50, 'outer kept past inner')

// the clock: sporadic (exponential), mean round the rate
{ const g = Array.from({ length: 4000 }, () => gap(30, rand)), m = g.reduce((a, b) => a + b, 0) / g.length
  ok(Math.abs(m - 2) < 0.15, `mean gap ${m.toFixed(2)} s ~ 2 s at 30/min`)
  ok(sd(g) > 1.2, `gaps spread (sd ${sd(g).toFixed(2)}): not a metronome`)
  ok(gap(0, rand) === Infinity, 'rate 0 = never') }

// heading: travel, else facing
{ const S = newSpawnFeel(D, rand); for (let i = 0; i < 60; i++) noteFeet(S, 0, i * 0.1, 1 / 60)   // 6 m/s toward +z
  const h = headingOf(S, Math.PI / 2)
  ok(!h.still && Math.abs(h.a) < 0.05 && Math.abs(h.speed - 6) < 0.3, `moving: V along travel (a ${h.a.toFixed(2)}, ${h.speed.toFixed(2)} m/s), not facing`)
  const T = newSpawnFeel(D, rand); noteFeet(T, 0, 0, 1 / 60); noteFeet(T, 0, 0, 1 / 60)
  ok(headingOf(T, 1.2).still && headingOf(T, 1.2).a === 1.2, 'still: V along facing')
  const U = newSpawnFeel(D, rand); for (let i = 0; i < 30; i++) noteFeet(U, 0, i * 0.1, 1 / 60); noteFeet(U, 500, 500, 1 / 60)
  ok(headingOf(U, 0).speed === 0, 'a teleport resets the velocity') }

// the shape, walking: run a keeper along +x at `speed`, sample the spawns
function walk(p: SpawnFeel, speed: number, secs: number, seed = 5) {
  s = seed; const c = newCombat(seed), S = newSpawnFeel(p, rand), dt = 1 / 30
  let x = 0; const z = 0, counts: number[] = []
  for (let t = 0; t < secs; t += dt) { x += speed * dt; noteFeet(S, x, z, dt); stepSpawnFeel(S, c, FLAT, x, z, -Math.PI / 2, dt, rand); counts.push(c.hollows.length) }
  return { c, S, counts }
}
{ const p = { ...D, rate: 120 }, { S } = walk(p, 3, 60)
  const L = S.log.filter(l => !l.still)
  ok(L.length >= 80, `walking 60 s at 120/min: ${L.length} spawns`)
  const inW = L.filter(l => l.inWedge).length / L.length
  ok(inW >= 0.8, `>= 80% inside the V ahead of travel (${(inW * 100).toFixed(0)}%)`)
  ok(L.every(l => l.d >= p.inner), `none inside inner ${p.inner} m (min ${Math.min(...L.map(l => l.d))})`)
  ok(L.every(l => Math.abs(l.ang) < 90), 'all ahead (|angle| < 90)')
  const ds = L.map(l => l.d); ok(sd(ds) > 4 && Math.max(...ds) - Math.min(...ds) > 15, `distances spread (sd ${sd(ds).toFixed(1)}, ${Math.min(...ds)}..${Math.max(...ds)}): no ring`)
  const as = L.map(l => l.ang); ok(sd(as) > 15, `angles spread (sd ${sd(as).toFixed(1)}): no line`)
  const noJ = walk({ ...p, jitter: 0 }, 3, 60).S.log.filter(l => !l.still)
  ok(noJ.every(l => l.inWedge), 'jitter 0: every spawn inside the V') }
{ // sprint: the lead keeps them ahead
  const { S } = walk({ ...D, rate: 120 }, 9, 40), L = S.log.filter(l => !l.still)
  ok(L.length >= 40 && L.filter(l => l.inWedge).length / L.length >= 0.8 && L.every(l => l.d >= D.inner), `sprint 9 m/s: ${L.length} spawns, ahead, past inner`)
  const mean = L.reduce((a, l) => a + l.d, 0) / L.length
  ok(mean > (D.inner + D.outer) / 2 + 6, `sprint: the band pushed ahead by the lead (mean ${mean.toFixed(1)} m)`)
  const { S: S0 } = walk({ ...D, rate: 120, lead: 0 }, 9, 40), m0 = S0.log.reduce((a, l) => a + l.d, 0) / S0.log.length
  ok(mean - m0 > 10, `lead 2 s vs 0: ${mean.toFixed(1)} vs ${m0.toFixed(1)} m`) }
{ // count climbs toward the cap while she stays about (walking in a small circle), never past it
  s = 3; const c = newCombat(3), S = newSpawnFeel({ ...D, rate: 600, cap: 40 }, rand), dt = 1 / 30, counts: number[] = []
  for (let t = 0; t < 30; t += dt) { const x = Math.cos(t * 0.5) * 6, z = Math.sin(t * 0.5) * 6; noteFeet(S, x, z, dt); stepSpawnFeel(S, c, FLAT, x, z, 0, dt, rand); counts.push(c.hollows.length) }
  ok(counts[30] < counts[150] && counts[150] <= counts[counts.length - 1], `climbs (${counts[30]} -> ${counts[150]} -> ${counts[counts.length - 1]})`)
  ok(Math.max(...counts) === 40, `reaches and holds the cap (max ${Math.max(...counts)})`) }
{ // far-behind ones go; far AHEAD ones stay
  s = 9; const c = newCombat(9), S = newSpawnFeel({ ...D, rate: 0 }, rand)
  for (let i = 0; i < 30; i++) noteFeet(S, 0, i * 0.1, 1 / 60)   // heading +z
  spawnHollow(c, FLAT, 0, -150); spawnHollow(c, FLAT, 0, 150); spawnHollow(c, FLAT, 0, -50)
  stepSpawnFeel(S, c, FLAT, 0, 2.9, 0, 1 / 60, rand)
  ok(c.hollows.length === 2 && !c.hollows.some(h => h.z === -150) && S.dropped === 1, `far behind let go, far ahead + near behind kept (${c.hollows.map(h => h.z)})`) }
{ // still: slower, facing
  const p = { ...D, rate: 240 }; s = 2; const c = newCombat(2), S = newSpawnFeel(p, rand), dt = 1 / 30
  for (let t = 0; t < 60; t += dt) { noteFeet(S, 0, 0, dt); stepSpawnFeel(S, c, FLAT, 0, 0, Math.PI / 2, dt, rand) }   // facing +x
  ok(S.log.every(l => l.still) && Math.abs(S.spawned - 240 * STILL_SHARE) < 25, `still: ${S.spawned} in 60 s at ${STILL_SHARE} of 240`)
  const th = S.log.filter(l => l.inWedge).length / S.log.length; ok(th >= 0.8, `still: V along facing (${(th * 100).toFixed(0)}%)`) }
{ // the inner guard holds even when the jitter bleeds the band inward (still: no lead to push it out)
  s = 4; const c = newCombat(4), S = newSpawnFeel({ ...D, rate: 2000, jitter: 1, cap: 500 }, rand), dt = 1 / 30
  for (let t = 0; t < 30; t += dt) { noteFeet(S, 0, 0, dt); stepSpawnFeel(S, c, FLAT, 0, 0, 0, dt, rand) }
  ok(S.log.length > 100 && S.log.every(l => l.d >= D.inner), `jitter 1, still: ${S.log.length} spawns, none inside inner (min ${Math.min(...S.log.map(l => l.d))})`) }
{ // today's AI steps them; the rise is uniform sporadic in time
  const { c } = walk({ ...D, rate: 120 }, 3, 20)
  for (let i = 0; i < 60; i++) stepCombat(c, FLAT, { x: 60, y: 0, z: 0 }, 1 / 60)
  ok(c.hollows.length > 0 && c.hollows.every(h => h.pack !== undefined && h.kind !== 'pooler'), 'real step keeps them; each in a pack, no poolers') }
ok(Math.abs(offHeading(0, 0, 10, 0, Math.PI / 2)) < 1e-9 && Math.abs(offHeading(0, 0, 0, 10, Math.PI / 2) + 90) < 1e-9, 'offHeading convention')
ok(/alive 0\/200/.test(readout(newSpawnFeel(D), 0)), 'readout shows alive/cap')

// ── s2: never where she can SEE it rise ───────────────────────────────────────────────────────────────────────────────────────
/** a real three camera at (x, 1.6, z) looking along yaw (atan2(x, z)), 1280x800, fov 60, fog `far` */
function viewOf(x: number, z: number, yaw: number, far = 120): SpawnView {
  const cam = new THREE.PerspectiveCamera(60, 1280 / 800, 0.1, 1000); cam.position.set(x, 1.6, z)
  cam.lookAt(x + Math.sin(yaw) * 10, 1.6, z + Math.cos(yaw) * 10); cam.updateMatrixWorld(); cam.updateProjectionMatrix()
  const m = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
  return { m: m.elements, cx: x, cy: 1.6, cz: z, halfH: Math.atan(Math.tan(Math.PI / 6) * cam.aspect), yaw, far }
}
const V0 = viewOf(0, 0, 0)   // at the origin looking +z
{ ok(seenAt(V0, FLAT, 0, 30) && seenAt(V0, FLAT, 12, 30), 'in frame + clear line = SEEN (rejected)')
  ok(!seenAt(V0, FLAT, 0, -30) && !seenAt(V0, FLAT, 30, 0) && !seenAt(V0, FLAT, -40, 5), 'out of frame (behind, beside) = not seen (allowed)')
  ok(!seenAt(V0, FLAT, 0, 150), 'past the fog = not seen')
  // a building between: a structure box across the view at z 10..12, 6 m tall
  const WALL = { ...FLAT, structures: () => [{ x0: -30, x1: 30, y0: 0, y1: 6, z0: 10, z1: 12 }] } as unknown as Terrain
  ok(!seenAt(V0, WALL, 0, 30), 'behind a building, in frame = not seen (allowed: round the corner)')
  ok(seenAt(V0, WALL, 0, 8), 'in front of the building = seen')
  const LOW = { ...FLAT, structures: () => [{ x0: -30, x1: 30, y0: 0, y1: 1.3, z0: 10, z1: 12 }] } as unknown as Terrain
  ok(seenAt(V0, LOW, 0, 30) && !lineOfSight(LOW.structures!, 0, 1.6, 0, 0, 0.2, 30), 'a low wall hides the feet, not the head = seen (head sampled)')
  // a hill: relief 6 m high at z 12..18
  const HILL = { heightAt: (_x: number, z: number) => z > 12 && z < 18 ? 6 : 0, walkable: () => true } as unknown as Terrain
  ok(!seenAt(V0, HILL, 0, 30) && reliefBlocks(HILL.heightAt, 0, 1.6, 0, 0, 0.2, 30), 'behind a hill = not seen (the relief is a wall)')
  ok(!reliefBlocks(FLAT.heightAt, 0, 1.6, 0, 0, 0.2, 30), 'flat ground blocks nothing')
  { const graze = (_x: number, z: number) => z > 14 && z < 15 ? 1.0 + 0.15 : 0   // the eye-to-feet line is ~1.0 m high at z 14.5
    ok(!reliefBlocks(graze, 0, 1.6, 0, 0, 0.2, 30) && reliefBlocks((x, z) => graze(x, z) + 0.4, 0, 1.6, 0, 0, 0.2, 30), 'a crest grazing the sightline is not cover; 0.3 m over it is') }
  // a floater's head is high: a 2.2 m wall hides a shambler, a floater's head shows over it
  const MID = { ...FLAT, structures: () => [{ x0: -30, x1: 30, y0: 0, y1: 2.2, z0: 10, z1: 12 }] } as unknown as Terrain
  ok(!seenAt(V0, MID, 0, 30) && seenAt(V0, MID, 0, 30, FLOATER.hover), 'hover: a floater head over a mid wall is seen, a shambler is not')
  ok(inFrame(V0, 0, 1.6, 30) && !inFrame(V0, 0, 1.6, -30) && inFrame(V0, Math.tan(V0.halfH) * 30 * 1.05, 1.6, 30) && !inFrame(V0, Math.tan(V0.halfH) * 30 * 1.3, 1.6, 30), 'inFrame: the edge margin is small (5% past = in, 30% past = out)')
  ok(!inFrame(V0, 0, 40, 30) && !inFrame(V0, 0, -40, 30) && inFrame(V0, 0, 10, 30), 'inFrame: above / below the frame = out') }
{ // the fallback order. Walking +z, looking +z, open plain: a narrow V (20 deg, jitter 0) is all in frame
  const p = { ...D, wedge: 20, jitter: 0 }
  s = 21; const v = pickUnseen(p, FLAT, 0, 0, 0, 0, 3, rand, V0)
  ok(!!v && v.how === 'flank' && !seenAt(V0, FLAT, v.x, v.z) && Math.abs(offHeading(0, 0, v.x, v.z, 0)) * Math.PI / 180 > V0.halfH, `open plain: (a) the flank just outside the frame (${v?.how} ${v && offHeading(0, 0, v.x, v.z, 0).toFixed(0)} deg)`)
  const d = v ? Math.hypot(v.x, v.z) : 0; ok(d >= p.inner && d <= p.outer + 1, `flank within the band (${d.toFixed(1)} m)`)
  const NOFLANK = { heightAt: () => 0, walkable: (x: number, z: number) => Math.hypot(x, z) > 100 || Math.abs(Math.atan2(x, z)) < 0.4 } as unknown as Terrain
  s = 22; const f = pickUnseen(p, NOFLANK, 0, 0, 0, 0, 3, rand, V0)
  ok(!!f && f.how === 'far' && Math.hypot(f.x, f.z) > V0.far && Math.abs(offHeading(0, 0, f.x, f.z, 0)) < 15, `no flank ground: (b) past the fog along travel (${f?.how} ${f && Math.hypot(f.x, f.z).toFixed(0)} m)`)
  const NOWHERE = { heightAt: () => 0, walkable: (x: number, z: number) => Math.abs(Math.atan2(x, z)) < 0.4 && Math.hypot(x, z) < 60 } as unknown as Terrain
  s = 23; ok(pickUnseen(p, NOWHERE, 0, 0, 0, 0, 3, rand, V0) === null, 'nowhere hidden: (c) null = skip')
  // occluded in frame = the V spot itself
  const WALL = { ...FLAT, structures: () => [{ x0: -60, x1: 60, y0: 0, y1: 8, z0: 15, z1: 16 }] } as unknown as Terrain
  s = 24; const o = pickUnseen(p, WALL, 0, 0, 0, 0, 3, rand, V0); ok(!!o && o.how === 'v', `behind a building in frame: the V spot (${o?.how})`)
  // looking BACK while walking +z: the V is out of frame = the V spot
  s = 25; const b = pickUnseen(D, FLAT, 0, 0, 0, 0, 3, rand, viewOf(0, 0, Math.PI)); ok(!!b && b.how === 'v', `looking back: the V spot (${b?.how})`)
  // seen=0 / no view: s1 exactly
  s = 26; const a1 = pickUnseen({ ...p, seen: false }, FLAT, 0, 0, 0, 0, 3, rand, V0); ok(!!a1 && a1.how === 'v' && seenAt(V0, FLAT, a1.x, a1.z), 'seen=0: the V spot even in plain view') }
{ // the whole step, walking the plain looking ahead: nothing rises in view (judged with each spawn's OWN logged camera); the count climbs
  s = 31; const c = newCombat(31), S = newSpawnFeel({ ...D, rate: 600 }, rand), dt = 1 / 30, counts: number[] = []
  let z = 0
  for (let t = 0; t < 30; t += dt) { z += 3 * dt; noteFeet(S, 0, z, dt); stepSpawnFeel(S, c, FLAT, 0, z, 0, dt, rand, viewOf(0, z, 0)); counts.push(c.hollows.length) }
  // judged by three's own projection of the spawn frame's logged camera (flat + no structures: on screen = seen)
  const onScreen = (l: typeof S.log[number]) => { const m = new THREE.Matrix4().fromArray(l.m!), q = new THREE.Vector4()
    return [0.2, 1.6, FLOATER.hover + 1.6].some(h => { q.set(l.x!, l.y! + h, l.z!, 1).applyMatrix4(m); return q.w > 0 && Math.abs(q.x / q.w) <= 1 && Math.abs(q.y / q.w) <= 1 && q.z / q.w <= 1 }) }
  const L = S.log, seenOwn = L.filter(onScreen).length
  ok(L.length >= 100 && L.every(l => l.m && l.m.length === 16) && seenOwn === 0, `plain walk: ${L.length} spawns, ${seenOwn} on screen at their spawn frame`)
  ok(counts[counts.length - 1] > counts[60] && counts[counts.length - 1] >= 100, `the count still climbs (${counts[60]} -> ${counts[counts.length - 1]})`)
  ok(S.fell.flank > 0 && L.every(l => l.how), `the open plain uses the fallback (flank ${S.fell.flank}, far ${S.fell.far}, skipped ${S.skipped})`)
  // the same walk with seen=0 puts spawns on screen (the assert above can see one)
  s = 31; const c2 = newCombat(31), S2 = newSpawnFeel({ ...D, rate: 600, seen: false }, rand); z = 0
  for (let t = 0; t < 30; t += dt) { z += 3 * dt; noteFeet(S2, 0, z, dt); stepSpawnFeel(S2, c2, FLAT, 0, z, 0, dt, rand, viewOf(0, z, 0)) }
  const on2 = S2.log.filter(onScreen).length
  ok(on2 > S2.log.length / 2, `seen=0: ${on2}/${S2.log.length} rise in view (control)`) }
{ // seen=0 with a view = s1's spawns exactly (same seed, same log)
  const run = (view: boolean) => { s = 41; const c = newCombat(41), S = newSpawnFeel({ ...D, rate: 300, seen: false }, rand), dt = 1 / 30; let z = 0
    for (let t = 0; t < 10; t += dt) { z += 3 * dt; noteFeet(S, 0, z, dt); stepSpawnFeel(S, c, FLAT, 0, z, 0, dt, rand, view ? viewOf(0, z, 0) : null) }
    return JSON.stringify(c.hollows.map(h => [h.x, h.z, h.kind])) }
  ok(run(true) === run(false), 'seen=0: spawns identical to no rule')
  ok(spawnFeelOf('?spawnfeel=1')!.seen && !spawnFeelOf('?spawnfeel=1&seen=0')!.seen, 'seen on by default; seen=0 turns it off') }

// the layer's wiring (source read: the flag gates, nothing pays, no champion)
{ const L = readFileSync(new URL('./combat-layer.tsx', import.meta.url), 'utf8')
  ok(/C\.noPay = HT\.n > 0 \|\| !!SPF\.s/.test(L), 'layer: noPay under spawnfeel')
  ok(/unpaid\([^\n]*HT\.n \|\| \(SPF\.s \? 1 : 0\)\)/.test(L), 'layer: page hears unpaid events under spawnfeel')
  ok(/!HT\.n && !SPF\.s && !C\.remote && !C\.champ/.test(L), 'layer: no champion wake under spawnfeel')
  ok(/stepSpawnFeel\(/.test(L) && /spawnFeelOf\(window\.location\.search\)/.test(L), 'layer: stepped, read from the url')
  ok(/const view = \{ m: sfM\.elements/.test(L) && /stepSpawnFeel\(S, C, T, feet\.x, feet\.z, sfYaw, dt, undefined, view\)/.test(L) && /projectionMatrix, pc\.matrixWorldInverse/.test(L), 'layer: s2 passes the camera view every frame (seen=0 too: the log keeps the camera; the spot ignores it)') }

console.log(`spawn-feel.test: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
