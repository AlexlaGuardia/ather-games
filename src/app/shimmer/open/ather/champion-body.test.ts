// BETA M357 model s1: the reworked champion's body holds the RULED brief (CANON design-briefs/hollow-champion.md, 12-01).
// Run: npx tsx src/app/shimmer/open/ather/champion-body.test.ts
import { championParts, championField, championGeometry, championTris, partsTop, CHAMP_VARIANTS, CHAMP_VARIANT_IDS } from './champion-body'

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
console.log(`champion-body: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
process.exit(fails.length ? 1 : 0)
