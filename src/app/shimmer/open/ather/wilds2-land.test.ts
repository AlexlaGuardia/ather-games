// BETA M396 s1: the v2 Ather map switch (wilds-base.ts) + the Texas plane it reads (public/open/wilds2, tools/worldmap/wilds2/texas.py).
// Run: npx tsx src/app/shimmer/open/ather/wilds2-land.test.ts
import { readFileSync, existsSync } from 'fs'
import { createHash } from 'crypto'
import { join } from 'path'
import { WILDS_BASE, WILDS2_BASE, wildsBase, wilds2FromUrl, wildsEditsName, wildsEditsUrl, wildsRelief, v2Spot } from './wilds-base'
import { parseWilds, BIOME, type WildsMeta } from './wilds'
import { GREG_WAYMARK } from './waymarks'
import { GLADE_ANCHOR } from './moonwell'
import { ATC, ATC_LEVEL_Y } from './lingston'
import { isBuilderMap } from '../../world/builder'
import { isCacheableAsset } from '../../../../lib/sw-source'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const ROOT = process.cwd(), V1 = join(ROOT, 'public/open/wilds'), V2 = join(ROOT, 'public/open/wilds2')
const sha = (p: string) => createHash('sha256').update(readFileSync(p)).digest('hex')

// 1. the switch: ?wilds2=1 only; flag off = the v1 values exactly (node has no window: v1)
ok(wilds2FromUrl('?wilds2=1') && wilds2FromUrl('?a=b&wilds2=1') && !wilds2FromUrl('') && !wilds2FromUrl('?wilds2=0') && !wilds2FromUrl('?wilds2=true'), 'the flag is ?wilds2=1 only')
ok(wildsBase('?wilds2=1') === '/open/wilds2' && wildsBase('') === '/open/wilds' && wildsBase('?carnival=1') === '/open/wilds' && wildsBase() === WILDS_BASE, 'wildsBase: v2 behind the flag, v1 otherwise (and in node)')
ok(wildsEditsName(WILDS2_BASE) === 'wilds2' && wildsEditsName(WILDS_BASE) === 'wilds' && wildsEditsName() === 'wilds', 'the edit layer follows the base')
ok(wildsEditsUrl('wilds') === '/shimmer/open/wilds-edits' && wildsEditsUrl() === '/shimmer/open/wilds-edits' && wildsEditsUrl('wilds2') === '/shimmer/open/wilds-edits?map=wilds2', 'v1 keeps its exact layer URL; v2 reads its own')
ok(wildsRelief(WILDS_BASE) && !wildsRelief(WILDS2_BASE), 'the M16 relief applies to v1 only (v2 = Alex\'s sculpt)')
ok(isBuilderMap('wilds2') && isBuilderMap('wilds'), 'the World Builder knows the v2 map (its own draft / versions / live layer)')
ok(isCacheableAsset('/open/wilds2/first-wilds.bin', '') && !isCacheableAsset('/open/wilds2/tiles.json', ''), 'the service worker caches v2 tiles, not its index')
// respawn rule (§A4)
const greg = { tile: 'first-wilds', x: -300, z: 300 }, spot = { tile: 'w-9_9', x: -9000, z: 9000 }
ok(v2Spot(true, spot, false, greg) === greg && v2Spot(true, spot, true, greg) === spot && v2Spot(false, spot, false, greg) === spot, 'v2: off-land spot -> Greg; on land kept; flag off: always the spot')

// 2. flag-off digest: the v1 tiles are byte for byte what shipped before M396
ok(sha(join(V1, 'tiles.json')) === 'a3d2625f4a42ec290e049f164ad01b2098e2157e206b30167d7b1566f9e78336', 'v1 tiles.json unchanged')
ok(sha(join(V1, 'first-wilds.bin')) === 'b3d0293ed38771746adc935f89bfb84ee3d8ec27ae54b29744b5dd42eab5f4ec', 'v1 first-wilds.bin unchanged')
ok(sha(join(V1, 'first-wilds.biome')) === '48296f61c66db611d809777aacf8ff16185b8f8b56efa30be0bfca9380291bb8', 'v1 first-wilds.biome unchanged')

// 3. the outline: Texas at 8 +- 0.5 km2, every fixed place on it >= 300 m from the coast (recomputed here, not read from the bake's own numbers)
const O = JSON.parse(readFileSync(join(V2, 'outline.json'), 'utf-8')) as { poly: [number, number][]; landY: number }
const P = O.poly
const area = Math.abs(P.reduce((a, [x, z], i) => { const [x2, z2] = P[(i + 1) % P.length]; return a + x * z2 - x2 * z }, 0)) / 2
ok(Math.abs(area - 8e6) <= 0.5e6, `the plane is 8 +- 0.5 km2 (${(area / 1e6).toFixed(3)})`)
ok(P.length >= 50, `the outline is traced, not a box (${P.length} points)`)
const inside = (x: number, z: number) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < xi + (z - zi) * (xj - xi) / (zj - zi)) c = !c } return c }
const coast = (x: number, z: number) => Math.min(...P.map(([ax, az], i) => { const [bx, bz] = P[(i + 1) % P.length], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(ax + t * dx - x, az + t * dz - z) }))
const ANCH = { greg: GREG_WAYMARK, glade: GLADE_ANCHOR, lingston: ATC, brightstead: { x: 450, z: -950 } }
for (const [k, a] of Object.entries(ANCH)) ok(inside(a.x, a.z) && coast(a.x, a.z) >= 300, `${k} (${a.x}, ${a.z}) is on the plane >= 300 m from the coast (${coast(a.x, a.z).toFixed(0)} m)`)
ok(Math.hypot(450 - GREG_WAYMARK.x, -950 - GREG_WAYMARK.z) > 1400 && -950 < GREG_WAYMARK.z, "Brightstead's site is ~1.5 km north of Greg")
// Texas shape: the panhandle is the northernmost land and sits west of centre; the Gulf coast's southern tip is east of the Big Bend
const zs = P.map(p => p[1]), xs = P.map(p => p[0]), cx = (Math.min(...xs) + Math.max(...xs)) / 2
const north = P.filter(p => p[1] < Math.min(...zs) + 50), south = P.reduce((a, p) => p[1] > a[1] ? p : a)
ok(north.reduce((a, p) => a + p[0], 0) / north.length < cx, 'the panhandle (northernmost land) lies west of centre')
ok(south[0] > cx, 'the southern tip (Brownsville) lies east of centre')

// 4. the tiles: same grid + names as v1, every file there, flat at the anchors, edges meet
const idx = JSON.parse(readFileSync(join(V2, 'tiles.json'), 'utf-8')) as { v: number; tileM: number; tiles: { name: string; tx: number; ty: number; land: number; nodes: unknown[] }[] }
ok(idx.v === 1 && idx.tileM === 1000 && idx.tiles.length >= 9, `v2 index: ${idx.tiles.length} 1 km tiles`)
ok(idx.tiles.every(t => t.name === (t.tx === 0 && t.ty === 0 ? 'first-wilds' : `w${t.tx}_${t.ty}`)), 'v1 tile naming (0,0 = first-wilds)')
ok(idx.tiles.every(t => ['json', 'bin', 'biome'].every(e => existsSync(join(V2, `${t.name}.${e}`)))), 'every v2 tile has its .json/.bin/.biome')
const byKey = new Map(idx.tiles.map(t => [`${t.tx},${t.ty}`, t]))
const load = (name: string) => {
  const meta = JSON.parse(readFileSync(join(V2, `${name}.json`), 'utf-8')) as WildsMeta, b = readFileSync(join(V2, `${name}.bin`)), bio = readFileSync(join(V2, `${name}.biome`))
  return { meta, dm: new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), bio: new Uint8Array(bio) }
}
const hAt = (x: number, z: number) => {
  const tx = Math.floor((x + 500) / 1000), ty = Math.floor((z + 500) / 1000), t = byKey.get(`${tx},${ty}`); if (!t) return NaN
  const { dm } = load(t.name), i = Math.round((x - tx * 1000 + 500) / 4), j = Math.round((z - ty * 1000 + 500) / 4)
  return dm[j * 251 + i] / 10
}
ok(O.landY === ATC_LEVEL_Y, `the plane stands at Lingston's level (${O.landY} m)`)
for (const [k, a] of Object.entries(ANCH)) for (const [dx, dz] of [[0, 0], [300, 0], [-300, 0], [0, 300], [0, -300]]) ok(hAt(a.x + dx, a.z + dz) === O.landY, `${k} +(${dx},${dz}): flat land at ${O.landY} m (${hAt(a.x + dx, a.z + dz)})`)
let seams = 0, bad = 0
for (const t of idx.tiles) {
  const e = byKey.get(`${t.tx + 1},${t.ty}`), s = byKey.get(`${t.tx},${t.ty + 1}`), A = load(t.name).dm
  if (e) { const B = load(e.name).dm; seams++; for (let j = 0; j < 251; j++) if (A[j * 251 + 250] !== B[j * 251]) bad++ }
  if (s) { const B = load(s.name).dm; seams++; for (let i = 0; i < 251; i++) if (A[250 * 251 + i] !== B[i]) bad++ }
}
ok(seams > 10 && bad === 0, `tile edges meet (${seams} seams, ${bad} mismatched vertices)`)
// a tile not in the index is open sea: so every index-less neighbour of a tile must face it with sea (no land cliff at an edge)
let cliff = 0
for (const t of idx.tiles) {
  const A = load(t.name).dm
  const edge = (pick: (k: number) => number) => { for (let k = 0; k < 251; k++) if (A[pick(k)] > 0) return true; return false }
  if (!byKey.has(`${t.tx + 1},${t.ty}`) && edge(k => k * 251 + 250)) cliff++
  if (!byKey.has(`${t.tx - 1},${t.ty}`) && edge(k => k * 251)) cliff++
  if (!byKey.has(`${t.tx},${t.ty + 1}`) && edge(k => 250 * 251 + k)) cliff++
  if (!byKey.has(`${t.tx},${t.ty - 1}`) && edge(k => k)) cliff++
}
ok(cliff === 0, `no land runs into a missing tile (${cliff} edges)`)
// the game's own parse of Greg's tile, as ?wilds2=1 runs it (no relief): flat meadow, walkable round the stone
{
  const { meta, dm, bio } = load('first-wilds')
  const W = parseWilds(meta, dm, bio, undefined, undefined, false)
  ok(Math.abs(W.heightAt(GREG_WAYMARK.x, GREG_WAYMARK.z) - O.landY) < 1e-6 && W.biomeAt(GREG_WAYMARK.x, GREG_WAYMARK.z) === BIOME.meadow, 'parsed (no relief): Greg stands on flat meadow')
  let lo = Infinity, hi = -Infinity
  let n = 0
  for (let x = -480; x <= 480; x += 20) for (let z = -480; z <= 480; z += 20) { if (!inside(x, z) || coast(x, z) < 40) continue; const h = W.heightAt(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h); n++ }
  ok(n > 1500 && hi - lo < 1e-6, `no relief on Greg's tile inland of the beach (${n} points, range ${(hi - lo).toFixed(3)} m)`)
}

console.log(`wilds2-land: ${pass} passed, ${fails.length} failed`)
if (fails.length) { for (const f of fails) console.log('  FAIL ' + f); process.exit(1) }
