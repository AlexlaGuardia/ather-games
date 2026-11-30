// M327 helper: plan every town on two exports and diff them (buildings per town + moved ones). Not a gate.
// npx tsx scripts/m327-plan-diff.mts <nameA> <nameB>
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { planTowns } from '../src/app/shimmer/open/towns/plan'
const load = (n: string) => { const meta = JSON.parse(readFileSync(`public/open/${n}.json`, 'utf8')) as RegionMeta; const raw = gunzipSync(readFileSync(`public/open/${n}.bin.gz`)); return makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2)) }
const [A, B] = [load(process.argv[2]), load(process.argv[3])].map(r => new Map(planTowns(r).map(p => [p.place, p])))
let diff = 0
for (const [id, pa] of A) {
  const pb = B.get(id)!
  const key = (b: { x: number; z: number; yaw: number }) => `${b.x.toFixed(2)},${b.z.toFixed(2)},${b.yaw.toFixed(3)}`
  const sb = new Set(pb.buildings.map(key)), sa = new Set(pa.buildings.map(key))
  const gone = pa.buildings.filter(b => !sb.has(key(b))).length, added = pb.buildings.filter(b => !sa.has(key(b))).length
  const dy = Math.max(0, ...pa.buildings.filter(b => sb.has(key(b))).map(b => { const o = pb.buildings.find(q => key(q) === key(b))!; return Math.abs(o.y0 - b.y0) }))
  if (gone || added || dy > 0.01 || pa.buildings.length !== pb.buildings.length) { diff++; console.log(`${id}: ${pa.buildings.length} -> ${pb.buildings.length}, gone ${gone}, new ${added}, max floor dy ${dy.toFixed(2)}`) }
}
console.log(`towns differing: ${diff} of ${A.size}`)
