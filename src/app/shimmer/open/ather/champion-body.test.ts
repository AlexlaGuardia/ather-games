// BETA M357 model s1: the reworked champion's body holds the RULED brief (CANON design-briefs/hollow-champion.md, 12-01).
// Run: npx tsx src/app/shimmer/open/ather/champion-body.test.ts
import { championParts, championField, championGeometry, championTris, partsTop, CHAMP_VARIANTS, CHAMP_VARIANT_IDS, CHAMP2_MODEL, champMaterial, champLuma, flingPoints } from './champion-body'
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
console.log(`champion-body: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
process.exit(fails.length ? 1 : 0)
