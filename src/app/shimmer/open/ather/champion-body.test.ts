// BETA M357 model s1: the reworked champion's body holds the RULED brief (CANON design-briefs/hollow-champion.md, 12-01).
// Run: npx tsx src/app/shimmer/open/ather/champion-body.test.ts
import { championParts, championField, championGeometry, championTris, partsTop, CHAMP_VARIANTS, CHAMP_VARIANT_IDS, CHAMP2_MODEL, champMaterial, champLuma, flingPoints, POOL, poolRim, poolHeight, poolGeometry, poolMaterial, moundHidden, TEAR_STRANDS, strandR, strandSnap, strandSpan, SNAP_RECOIL } from './champion-body'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { CHAMP2 } from './champ2'
import { sharedGoop } from './hollow-goop'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

ok(CHAMP_VARIANT_IDS.length === 3, 'three silhouettes for Alex to pick from')
for (const v of CHAMP_VARIANT_IDS) {
  const S = CHAMP_VARIANTS[v], R = championParts(v, 'rooted'), F = championParts(v, 'free')
  // SIZE (ruled): 2.5-3x keeper height, measured on the rooted body (normalized: its crown = 1)
  ok(S.keepers >= 2.5 && S.keepers <= 3, `${v}: ${S.keepers}x keeper is outside the ruled 2.5-3x`)
  ok(Math.abs(partsTop(R) - 1) < 1e-9, `${v}: the rooted crown is not at 1 (${partsTop(R)}), so 'keepers' is not its height`)
  ok(F.height < 1 && F.height > 0.8, `${v}: torn free it should stoop lower than it stands, not shrink (${F.height.toFixed(3)})`)
  // ROOTED UNTIL ROUSED: rooted, the body runs unbroken down into the ground under it; torn free, it has come forward and
  // the column still stands in the leak where it was
  ok(championField(R, 0, 0.2, 0) < 0, `${v}: rooted, there is no column under the body`)
  ok(F.core[2] > R.core[2] + 0.2, `${v}: torn free, the body has not come away from the column`)
  const zs = Array.from({ length: 41 }, (_, i) => -0.45 + i * 0.01125)
  const colZ = zs.find(z => championField(F, 0, 0.12, z) < 0)
  ok(colZ !== undefined && colZ < -0.1, `${v}: torn free, the column did not stay behind in the leak`)
  ok(colZ !== undefined && zs.some(z => z > colZ && z < F.core[2] && championField(F, 0, 0.36, z) > 0), `${v}: torn free, the body and the column are not apart (nothing between them was torn)`)
  // ARMS REOPENED: long and heavy, the rooted ends drag the ground (lowest arm point near y = 0, out to the side)
  const armEnds = R.limbs.filter(l => Math.abs(l.b[0]) > S.shoulder * 0.9 && l.b[1] < 0.1)
  ok(armEnds.length >= 2, `${v}: rooted arms do not reach the ground (${armEnds.length})`)
  // THE CROWN OF DRIPS (kept, grown): at least the crown count of drips hang above the shoulders' line
  ok(R.drips.filter(d => d.top[1] > 0.45).length >= S.crown, `${v}: the crown of drips is thinner than its dial`)
  // POLY BUDGET: a champion is one body on screen beside an awakened trio (150-180k there already): keep each under 35k
  for (const p of ['rooted', 'free'] as const) { const t = championTris(championGeometry(v, p)); ok(t > 5000 && t < 35000, `${v} ${p}: ${t} tris is outside 5k-35k`) }
}
// ── BETA M357 model s2: C wired behind ?champ2=1 ──
ok(CHAMP2_MODEL === 'C', `the flag draws ${CHAMP2_MODEL}, not C the mantle (Alex 12-01)`)
const KEEPER = 1.75, CH = CHAMP_VARIANTS[CHAMP2_MODEL].keepers * KEEPER
ok(Math.abs(CHAMP2.height - CH) < 1e-6, `CHAMP2.height ${CHAMP2.height} is not the mantle's ${CH} m (the drawn scale and the hit volumes read it)`)
// THE SURFACE: the same goop as every Hollow: near-black, no hue, no emissive, the walker's wet env of the ground (highlights borrow it)
const M = champMaterial('#7fae5a'), walker = sharedGoop('#7fae5a', true, 'skin')
ok(M.emissive.r === 0 && M.emissive.g === 0 && M.emissive.b === 0, `the champion's skin has an emissive (${M.emissive.getHexString()}): no Hollow glows`)
ok(champLuma(M) < 0.06, `the champion's skin is not near-black (luma ${champLuma(M).toFixed(3)})`)
const hsl = { h: 0, s: 0, l: 0 }; M.color.getHSL(hsl)
ok(hsl.s < 0.15, `the champion's skin has a hue of its own (saturation ${hsl.s.toFixed(2)}): canon = grey, no navy`)
ok(M.color.equals(walker.color) && M.roughness === walker.roughness && M.metalness === walker.metalness, 'the champion is not the walker\'s substance (colour / roughness / metalness differ)')
ok(!!M.envMap && M.envMap === walker.envMap, 'the champion does not borrow the ground the way the walker does (its wet env)')
// THE HIT VOLUMES follow the drawn mantle: head and chest where the skin has them, rooted and torn free (metres, along its facing)
for (const [pose, d] of [['rooted', CHAMP2], ['loose', { ...CHAMP2, ...CHAMP2.loose }]] as const) {
  const P = championParts(CHAMP2_MODEL, pose)
  ok(Math.abs(P.head[1] * CH - d.headY) < 0.15 && Math.abs(P.head[2] * CH - d.headZ) < 0.15, `${pose}: the head volume (${d.headY}, ${d.headZ}) is not on the drawn head (${(P.head[1] * CH).toFixed(2)}, ${(P.head[2] * CH).toFixed(2)})`)
  ok(Math.abs(P.core[1] * CH - d.bodyY) < 0.4 && Math.abs(P.core[2] * CH - d.bodyZ) < 0.4, `${pose}: the chest volume (${d.bodyY}, ${d.bodyZ}) is off the drawn chest (${(P.core[1] * CH).toFixed(2)}, ${(P.core[2] * CH).toFixed(2)})`)
  ok(championField(P, 0, P.head[1], P.head[2]) < 0, `${pose}: the head volume's centre is not inside the skin`)
  // THE VOLLEY: each glob leaves from the arms or the crown of drips (never a mouth), and the table is the model's
  const F = flingPoints(CHAMP2_MODEL, pose), T = CHAMP2.fling[pose]
  ok(F.length === 5 && T.length === 5, `${pose}: five fling points`)
  F.forEach((q, i) => ok(Math.hypot(q[0] * CH - T[i][0], q[1] * CH - T[i][1], q[2] * CH - T[i][2]) < 0.05, `${pose}: fling ${i} (${T[i]}) is not the model's (${q.map(v => (v * CH).toFixed(2))})`))
  F.forEach((q, i) => ok(Math.hypot(q[0] - P.head[0], q[2] - P.head[2]) > 0.02 || q[1] > P.head[1], `${pose}: fling ${i} leaves from the face, not the crown or an arm`))
}
// THE REACH (Alex's look note: "too straight, like a trunk"): torn free, the reaching arm BELLIES: some point of it hangs lower than
// the run on both sides of it, and it drips along its length
{ const S = CHAMP_VARIANTS[CHAMP2_MODEL], L = championParts(CHAMP2_MODEL, 'loose')
  const arm = L.limbs.filter(l => Math.min(l.a[0], l.b[0]) > S.shoulder * 0.7 && Math.max(l.a[1], l.b[1]) < 0.8)
  const belly = arm.some(l => l.b[1] < l.a[1] - 0.02 && arm.some(n => n !== l && Math.hypot(n.a[0] - l.b[0], n.a[1] - l.b[1], n.a[2] - l.b[2]) < 1e-9 && n.b[1] > l.b[1] + 0.01))
  ok(belly, 'torn free, the reaching arm runs straight down its length (a trunk): it does not sag and rise again')
  ok(L.drips.filter(d => d.top[0] > S.shoulder * 0.8 && d.top[1] < 0.75).length >= 8, 'the reaching arm does not drip along its length')
  const loose = championTris(championGeometry(CHAMP2_MODEL, 'loose')), stump = championTris(championGeometry(CHAMP2_MODEL, 'stump'))
  ok(loose + stump > 17000 && loose + stump < 30000, `torn free (body + column) ${loose + stump} tris is outside the sheet's 17-29k`)
}
// ── BETA M357 ooze (Alex 12-01 ~14:3x: "slime oozing out like it's sprouting from the soup"): no feet, a POOL; the node rock sinks under it ──
{ const R = championParts(CHAMP2_MODEL, 'rooted'), ST = championParts(CHAMP2_MODEL, 'stump')
  const angles = Array.from({ length: 16 }, (_, i) => i / 16 * Math.PI * 2)
  // the pool is there, and wider than every root of the column (the body rises OUT of it: nothing of its base stands outside the soup)
  const rootR = Math.max(...R.limbs.filter(l => l.b[1] < 0.02 && l.a[1] < 0.1 && Math.hypot(l.a[0], l.a[2]) < 0.2).map(l => Math.hypot(l.b[0], l.b[2]) + l.rb))
  ok(angles.every(a => poolRim(a) > rootR + 0.08), `the pool's rim does not reach past the column's roots (${rootR.toFixed(2)})`)
  ok(poolRim(0) * CHAMP2.height > 2.4, `the pool (${(poolRim(0) * CHAMP2.height).toFixed(2)} m) is smaller than the node rock it lies over (2.4 m)`)
  // NO SEAM: all round, the pool's surface climbs the column and runs INTO the skin (the soup meets the body, no gap, no foot)
  ok(angles.every(a => championField(R, Math.cos(a) * POOL.col, poolHeight(POOL.col, a), Math.sin(a) * POOL.col) < 0), 'the pool does not run into the rooted column (a seam / a gap where the body meets the soup)')
  ok(angles.every(a => championField(ST, Math.cos(a) * POOL.col, poolHeight(POOL.col, a), Math.sin(a) * POOL.col) < 0), 'torn free, the pool does not run into the torn column left standing in it')
  // ...and CLIMBS it: where the soup's surface leaves the skin it has risen up the column (a meniscus), not met it flat (a foot line)
  for (const [nm, P] of [['rooted', R], ['torn column', ST]] as const) {
    const exits = angles.map(a => { let r = 0.05; while (r < poolRim(a) && championField(P, Math.cos(a) * r, poolHeight(r, a), Math.sin(a) * r) < 0) r += 0.004; return poolHeight(r, a) })
    ok(Math.min(...exits) > 0.05 && exits.reduce((m, e) => m + e, 0) / exits.length > 0.065, `${nm}: the pool meets the column flat (it leaves the skin at ${Math.min(...exits).toFixed(3)}): no meniscus, a seam`)
  }
  ok(angles.every(a => poolHeight(poolRim(a) * 0.5, a) > 0.02 && poolHeight(poolRim(a) * 1.01, a) === 0), 'the pool has no body (a decal) or no rim')
  const pg = poolGeometry(), pt = championTris(pg), rt = championTris(championGeometry(CHAMP2_MODEL, 'rooted'))
  ok(pt > 500 && pt < 4000 && pt + rt < 35000, `pool ${pt} tris + rooted ${rt} is outside the budget (pool 0.5-4k, together < 35k)`)
  const bb = pg.boundingBox!; ok(bb.min.y < 0 && bb.max.y < 0.2, `the pool stands up off the ground (${bb.max.y.toFixed(3)}) or floats on it (${bb.min.y.toFixed(3)}: no skirt)`)
  // it FACES UP (12-01 first prod shot: wound downward, the pool was culled and never drawn): every top triangle's face normal is +y
  { const P = pg.attributes.position, I = pg.index!, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); let up = 0, n = 0
    for (let i = 0; i < I.count; i += 3) { A.fromBufferAttribute(P, I.getX(i)); B.fromBufferAttribute(P, I.getX(i + 1)); C.fromBufferAttribute(P, I.getX(i + 2))
      if (Math.max(A.y, B.y, C.y) <= 0) continue; n++; if (B.clone().sub(A).cross(C.clone().sub(A)).y > 0) up++ }
    ok(n > 0 && up / n > 0.9, `the pool faces down (${up}/${n} top faces up): culled, it is never drawn`)
    const N = pg.attributes.normal; let ny = 0; for (let i = 0; i < N.count; i++) ny += N.getY(i)
    ok(ny / N.count > 0.5, `the pool's normals point down (mean y ${(ny / N.count).toFixed(2)}): it would light from below`) }
  const slope = poolGeometry((x, z) => x * 0.2), sb = slope.boundingBox!; ok(sb.max.y - sb.min.y > 0.2, 'the pool does not lie on the ground\'s slope')
  // THE SURFACE: the walker's goop, no emissive, near-black, the ground's wet env; DRIVEN (the rim creeps with time; the tear pulls it up)
  const PM = poolMaterial('#7fae5a')
  ok(PM.emissive.r === 0 && PM.emissive.g === 0 && PM.emissive.b === 0, `the pool has an emissive (${PM.emissive.getHexString()}): no Hollow glows`)
  ok(champLuma(PM) < 0.06 && PM.color.equals(walker.color) && PM.roughness === walker.roughness, 'the pool is not the walker\'s goop')
  ok(!!PM.envMap && PM.envMap === walker.envMap, 'the pool does not borrow the ground the way the walker does')
  const sh = { uniforms: {} as Record<string, { value: number }>, vertexShader: '#include <begin_vertex>', fragmentShader: '' }
  ;(PM.onBeforeCompile as unknown as (s: typeof sh) => void)(sh)
  ok(/transformed\.xz \*= 1\.0 \+ creep \* rim/.test(sh.vertexShader) && /sin\(uT/.test(sh.vertexShader), 'the pool\'s rim is static: it does not creep with time')
  ok(/uPull/.test(sh.vertexShader.split('#include <begin_vertex>')[1] ?? ''), 'the tear does not pull the pool')
  ;(PM.userData.setDrive as (d: { t: number; pull: number }) => void)({ t: 7, pull: 0.5 })
  ok(sh.uniforms.uT?.value === 7 && sh.uniforms.uPull?.value === 0.5, 'the pool\'s drive does not reach its shader')
  // THE ROCK sinks under the pool while it is there (rooted, or torn free with the column left in it), back when the champion leaves
  ok(moundHidden([{ nodeId: 'n1', root: 1 }], 'n1'), 'rooted at its node, the node rock still stands inside the column')
  ok(moundHidden([{ nodeId: 'n1', root: 0 }], 'n1'), 'torn free, the rock pokes up through the pool it left at the node')
  ok(!moundHidden([], 'n1'), 'the champion left the page (fell / sank home) and the rock did not come back')
  ok(!moundHidden([{ nodeId: 'n1' }], 'n1'), 'flag off (no root), the old champion hid the rock')
  ok(!moundHidden([{ nodeId: 'n2', root: 1 }], 'n1'), 'a champion at another node hid this one\'s rock')
  const layer = readFileSync(new URL('./combat-layer.tsx', import.meta.url), 'utf8'), nm = layer.slice(layer.indexOf('function NodeMound'), layer.indexOf('function NodeMound') + 2600)
  ok(/moundHidden\(allChamps\(c\.current\), n\.id\)/.test(nm) && /<group ref=\{rock\}>[\s\S]*icosahedronGeometry args=\{\[2\.4[\s\S]*dripsGeometry[\s\S]*<\/group>/.test(nm), 'combat-layer NodeMound does not sink its rock (and drips) under the pool')
  ok(/<NodeMound [^>]*\sc=\{c\}/.test(layer), 'NodeMound is not handed the fight (it cannot see the champion)')
  // THE TEAR: strands stretch (thin as it heaves) and SNAP once it is free; each its own beat; none left after
  ok(TEAR_STRANDS.length >= 4, 'the tear has too few strands')
  ok(strandR(0, 0, -1) === 0 && strandR(0, 0.3, -1) > strandR(0, 0.95, -1) && strandR(0, 0.95, -1) > 0, 'the strands do not stretch thinner through the tear')
  const snaps = TEAR_STRANDS.map((_, i) => strandSnap(i)); ok(new Set(snaps).size === snaps.length, 'the strands all snap on one beat')
  ok(TEAR_STRANDS.every((_, i) => strandR(i, 1, 0.05) > 0 && strandSpan(i, 0.05) === 1), 'torn free, the strands do not hold a beat before they snap')
  ok(TEAR_STRANDS.every((_, i) => strandR(i, 1, 2) === 0 && strandSpan(i, 2) === 0), 'the strands never snap (still strung after 2 s)')
  ok(strandSpan(0, strandSnap(0) + SNAP_RECOIL / 2) > 0 && strandSpan(0, strandSnap(0) + SNAP_RECOIL / 2) < 1, 'a snapped strand does not fall back into the pool')
}
console.log(`champion-body: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
process.exit(fails.length ? 1 : 0)
