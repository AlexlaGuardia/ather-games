// BETA M286 s4: the sun shadow's rules (sun-shadow.ts). npx tsx src/app/shimmer/open/shared/sun-shadow.test.ts
import * as THREE from 'three'
import { CORE_POSITION } from './core-sky'
import { SUN_SHADOW, snapFocus, lightXY, texelOf, shouldRender, blobKeep, casterKind, pickKinds, casterScore, pickBodyMeshes, scanSkips, OWN_SHADOW } from './sun-shadow'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const dir = CORE_POSITION.clone().normalize(), T = texelOf()
const near = (a: number, b: number, e = 1e-4) => Math.abs(a - b) < e

ok(near(T, 32 / 1024), `texel = 2 * half / map (${T})`)
// 1. the snapped centre sits on the light-space texel grid
for (const f of [{ x: 0.013, y: 2, z: -7.31 }, { x: -146.27, y: 4.4, z: 91.9 }, { x: 812.5, y: -1.2, z: -2203.77 }]) {
  const s = snapFocus(new THREE.Vector3(), f, dir), l = lightXY(s, dir)
  ok(near(l.x / T, Math.round(l.x / T), 1e-3) && near(l.y / T, Math.round(l.y / T), 1e-3), `on the grid (${l.x}, ${l.y})`)
  const lf = lightXY(new THREE.Vector3(f.x, f.y, f.z), dir)
  ok(Math.abs(l.x - lf.x) <= T / 2 + 1e-6 && Math.abs(l.y - lf.y) <= T / 2 + 1e-6, 'never more than half a texel across the light')
}
// 2. a small step keeps the same centre (no crawl); a texel-sized step moves it by exactly one texel
const a = snapFocus(new THREE.Vector3(), { x: 10, y: 1, z: 10 }, dir)
const b = snapFocus(new THREE.Vector3(), { x: 10 + T * 0.1, y: 1, z: 10 }, dir)
ok(a.distanceTo(b) < 1e-6 || near(a.distanceTo(b), T, 1e-4), 'a tenth-texel step: the same centre or one texel')
let changes = 0, prev = a.clone()
for (let k = 1; k <= 100; k++) { const c = snapFocus(new THREE.Vector3(), { x: 10 + k * T * 0.05, y: 1, z: 10 }, dir); if (c.distanceTo(prev) > 1e-6) { changes++; ok(near(c.distanceTo(prev), T, 1e-3), 'each change is one texel'); prev = c } }
ok(changes >= 3 && changes <= 6, `walking 5 texels along x moves the centre a handful of whole texels (${changes})`)
// 3. the light direction is kept: the snapped centre differs from focus only across the light (depth along it unchanged)
const f3 = new THREE.Vector3(3.3, 2.2, -1.1), s3 = snapFocus(new THREE.Vector3(), f3, dir)
ok(near(s3.clone().sub(f3).dot(dir), 0, 1e-4), 'snap moves across the light, never along it')
// 4. render cadence: on move every frame, standing every Nth, never at night
// s4b: moving renders every 2nd frame (was every frame; the assert moved with the cadence)
ok(SUN_SHADOW.moveEvery === 2, 'moving: every 2nd frame')
{ let r = 0; for (let f = 1; f <= 60; f++) if (shouldRender({ moved: 0.5, frame: f, sun: 1 })) r++; ok(r === 30, `moving 60 frames: 30 renders (${r})`) }
ok(!shouldRender({ moved: 0, frame: 1, sun: 1 }) && shouldRender({ moved: 0, frame: SUN_SHADOW.idleEvery, sun: 1 }), 'standing: every Nth frame')
ok(!shouldRender({ moved: 5, frame: 0, sun: 0.01, forced: true }), 'night: never')
ok(shouldRender({ moved: 0, frame: 1, sun: 1, forced: true }), 'forced (first frame / a teleport): renders')
// 5. the blob under the shadow box: full outside / off, a contact shade inside, monotonic ramp between
const live = { on: true, cx: 0, cz: 0, half: 16 }
ok(blobKeep(0, 0, { ...live, on: false }) === 1, 'box off: full blob')
ok(near(blobKeep(0, 0, live), SUN_SHADOW.blobInside), 'centre: contact shade')
ok(blobKeep(16, 0, live) === 1 && blobKeep(40, -30, live) === 1, 'outside: full blob')
let last = 0, mono = true; for (let x = 0; x <= 16; x += 0.5) { const v = blobKeep(x, 0, live); if (v < last - 1e-9) mono = false; last = v }
ok(mono, 'ramps up toward the edge, never down')
// 6. s4b: casters batch by kind; kinds are picked nearest first within the draw budget
{
  const ico = (r: number) => new THREE.IcosahedronGeometry(r, 0), lam = () => new THREE.MeshLambertMaterial({ color: Math.random() * 0xffffff })
  ok(casterKind(ico(1), lam()) === casterKind(ico(1), lam()), 'two tiles\' crowns (fresh geometry, other colour) = one kind')
  ok(casterKind(ico(1), lam()) !== casterKind(ico(2), lam()), 'another shape = another kind')
  const ds = lam(); ds.side = THREE.DoubleSide
  ok(casterKind(ico(1), lam()) !== casterKind(ico(1), ds), 'another side (depth state) = another kind')
  const bg = new THREE.BufferGeometry()
  ok(casterKind(bg, lam()) === casterKind(bg, lam()) && casterKind(bg, lam()) !== casterKind(new THREE.BufferGeometry(), lam()), 'a built geometry keys by itself')
  const at = lam(); at.alphaTest = 0.5
  ok(casterKind(ico(1), at) !== casterKind(ico(1), lam()), 'an alpha-tested material = its own kind')
  const ks = Array.from({ length: 30 }, (_, i) => ({ key: `k${i}`, score: 30 - i, draws: 1 }))
  const p = pickKinds(ks, 10)
  ok(p.size === 10 && p.has('k29') && p.has('k20') && !p.has('k19'), `30 kinds, budget 10: the 10 nearest (${[...p].join(',')})`)
  const p2 = pickKinds([{ key: 'a', score: 0, draws: 3 }, { key: 'b', score: 1, draws: 3 }, { key: 'c', score: 2, draws: 1 }], 4)
  ok(p2.has('a') && !p2.has('b') && p2.has('c'), 'a kind too dear for what is left is skipped, a cheaper farther one fits')
  ok(pickKinds(ks).size <= SUN_SHADOW.kindDraws, `default budget holds (${SUN_SHADOW.kindDraws})`)
  ok(casterScore(15, 0, 3) < casterScore(3, 0, 0.4) + 7 && casterScore(15, 0, 3) === 9, 'a tree crown 15 m off scores 9 (big counts as near)')
  ok(SUN_SHADOW.propMinR > 0.2 && SUN_SHADOW.propMinR < 1, 'tiny props never cast, a bush still can')
}
// 7. s4b: body meshes round-robin, nearest body first, biggest mesh first, eyes never
{
  const keeper = { d: 0, meshes: [{ r: 0.03, draws: 1 }, { r: 0.9, draws: 1 }, { r: 0.4, draws: 1 }, { r: 0.3, draws: 1 }, { r: 0.2, draws: 1 }, { r: 0.03, draws: 1 }] }
  const fox = (d: number) => ({ d, meshes: [{ r: 0.35, draws: 1 }, { r: 0.04, draws: 1 }] })
  const bodies = [fox(3), keeper, fox(2), fox(5), { d: 9, meshes: [{ r: 0.8, draws: 2 }] }]
  const pk = pickBodyMeshes(bodies, 6)
  const has = (b: number, m: number) => pk.some(([i, j]) => i === b && j === m)
  ok(has(1, 1) && has(0, 0) && has(2, 0) && has(3, 0), `keeper + trio each get their main mesh (${JSON.stringify(pk)})`)
  ok(pk.reduce((t, [i, j]) => t + bodies[i].meshes[j].draws, 0) <= 6, 'within the budget')
  ok(!has(1, 0) && !has(1, 5) && !has(0, 1), 'eyes never cast')
  ok(pk[0][0] === 1 && pk[0][1] === 1, 'the nearest body\'s biggest mesh first')
  ok(has(4, 0) && !has(1, 3), 'round 1 before round 2: a far body\'s main mesh beats the keeper\'s 3rd')
  ok(pickBodyMeshes(bodies, 100).length === 8, 'a big budget: every mesh over the floor (4 keeper + 3 fox + 1)')
  ok(SUN_SHADOW.kindDraws + SUN_SHADOW.bodyDraws <= 15, 'the Wilds budget: kinds + bodies <= 15')
}
// M524: the scan keeps its hands off a mesh that runs its own shadow LOD (the city / plaza tower), and off the near-copies
{
  const own = new THREE.Mesh(); own.userData[OWN_SHADOW] = true
  const copy = new THREE.Mesh(); copy.userData.sunCopy = true
  ok(scanSkips(own), 'M524: an ownShadow mesh (city shell / detail, plaza tower) is skipped by the scan (its castShadow is its own)')
  ok(scanSkips(copy), 'a near-copy is skipped')
  ok(!scanSkips(new THREE.Mesh()), 'a plain prop is NOT skipped (its castShadow is still dropped)')
}
console.log(`sun-shadow.test: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
