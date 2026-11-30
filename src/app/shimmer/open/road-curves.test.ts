// M327 ROAD CURVES on the real continent (tools/worldmap/road_network.py shape_curves): no paved/road bend tighter than
// its minimum radius where the road is free to move, every bend banked toward its outside, and the bank really in the
// ground the car rolls on. Minimums pinned as LITERALS (paved 90 m, road 60 m: R = v^2 / 14, the Courser's latMax, at
// 80 / 65 mph), so re-tuning the export cannot quietly pass this.
// npx tsx src/app/shimmer/open/road-curves.test.ts [regionName]   (default continent)
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta, type RegionEdge } from './region'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const NAME = process.argv[2] ?? 'continent'
const meta = JSON.parse(readFileSync(`public/open/${NAME}.json`, 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync(`public/open/${NAME}.bin.gz`))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
const RMIN: Record<string, number> = { paved: 90, road: 60 }
const BANK_MAX: Record<string, number> = { paved: 6, road: 5 }

/** the edge's own pts (every 5 m; a reshaped pt is exported to the cm so its radius reads true), its free flags + bank */
const dense = (e: RegionEdge) => e.pts.map((q, k) => ({ x: q[0], z: q[1], free: e.free?.[k] === '1', bank: e.bank?.[k] ?? 0 }))
const K = 2   // +-10 m chord on the 5 m pts, the export's own measure (the minimum radius is read here)
let freeM = 0, allM = 0, tight = 0, worst = Infinity, worstAt = '', bankWrong = 0, banked = 0, groundWrong = 0, groundChecked = 0, maxBank = 0
for (const e of (meta.network?.edges ?? []) as RegionEdge[]) {
  if (!(e.kind in RMIN)) continue
  const D = dense(e)
  for (let i = 0; i < D.length - 1; i++) { const L = Math.hypot(D[i + 1].x - D[i].x, D[i + 1].z - D[i].z); allM += L; if (D[i].free && D[i + 1].free) freeM += L }
  maxBank = Math.max(maxBank, ...D.map(d => Math.abs(d.bank)))
  ok(Math.max(...D.map(d => Math.abs(d.bank))) <= BANK_MAX[e.kind] + 0.05, `${e.id} bank over ${BANK_MAX[e.kind]} deg`)
  const circ = (i: number, k: number) => {
    const a = D[i - k], b = D[i], c = D[i + k]
    const cross = (b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x)
    const r = Math.abs(cross) < 1e-9 ? Infinity : Math.hypot(b.x - a.x, b.z - a.z) * Math.hypot(c.x - b.x, c.z - b.z) * Math.hypot(a.x - c.x, a.z - c.z) / (2 * Math.abs(cross))
    return { a, b, c, cross, r }
  }
  const KL = 5   // +-25 m: a BEND, not a 0.4 m wobble (a 40 m-period wobble reads R ~110 m on the short chord)
  for (let i = KL; i < D.length - KL; i++) {
    const { a, b, c, cross, r } = circ(i, K)
    if (a.free && b.free && c.free) {
      if (r / RMIN[e.kind] < worst) { worst = r / RMIN[e.kind]; worstAt = `${e.id} (${e.kind}) R ${r.toFixed(1)} m at ${b.x.toFixed(0)}, ${b.z.toFixed(0)}` }
      if (r < RMIN[e.kind]) tight++
    }
    // a real bend (tighter than 2x the minimum over +-25 m, and turning the same way over +-10 m) on free road is banked,
    // and toward its OUTSIDE: the bend turns toward +n when cross > 0, so the n side is the inside and the bank is < 0
    const L = circ(i, KL)
    if (b.free && L.r < 2 * RMIN[e.kind] && Math.sign(L.cross) === Math.sign(cross)) {
      banked++
      if (!(Math.sign(b.bank) === -Math.sign(cross) && Math.abs(b.bank) > 1)) bankWrong++
      // ...and IN THE GROUND: 4 m either side of the centre line, the outside stands higher by ~8 m * tan(bank)
      if (Math.abs(b.bank) > 3 && !R.deckAt(b.x, b.z) && !R.tunnelAt(b.x, b.z)) {
        const tx = c.x - a.x, tz = c.z - a.z, tl = Math.hypot(tx, tz), nx = -tz / tl, nz = tx / tl
        const rise = R.groundAt(b.x + nx * 4, b.z + nz * 4) - R.groundAt(b.x - nx * 4, b.z - nz * 4)
        const want = 8 * Math.tan(b.bank * Math.PI / 180)
        groundChecked++
        if (!(Math.sign(rise) === Math.sign(want) && Math.abs(rise - want) < 0.35)) groundWrong++
      }
    }
  }
}
ok(allM > 20000, `paved + road length ${allM.toFixed(0)} m (the continent has ~30 km of them)`)
ok(freeM / allM > 0.4, `only ${(freeM / allM * 100).toFixed(0)}% of paved/road is free to hold the minimum radius`)
ok(tight === 0, `${tight} free paved/road samples tighter than the minimum (worst ${worst.toFixed(2)} x its minimum: ${worstAt})`)
ok(banked > 500 && bankWrong / banked < 0.02, `bends banked the wrong way or flat: ${bankWrong} of ${banked}`)
ok(groundChecked > 200 && groundWrong / groundChecked < 0.05, `ground not tilted as the bank says: ${groundWrong} of ${groundChecked}`)
ok(maxBank >= 4.5, `the steepest bank is only ${maxBank.toFixed(1)} deg`)
console.log(`${NAME}: paved+road ${(allM / 1000).toFixed(1)} km, free ${(freeM / allM * 100).toFixed(0)}%, tightest free bend ${worst.toFixed(2)} x its minimum (${worstAt}), ` +
  `banked bends ${banked} (wrong ${bankWrong}), ground tilt checked ${groundChecked} (wrong ${groundWrong}), max bank ${maxBank.toFixed(1)} deg`)
console.log(`road-curves: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
process.exit(fails.length ? 1 : 0)
