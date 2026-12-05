// BETA M456: re-level a painted road (road-relevel.ts traceRoad + road-level.ts levelRoad), on a synthetic road and on Alex's
// PUBLISHED Nyx layer (world/nyx-edits.json, read only: nothing here writes a file).
//   npx tsx src/app/shimmer/open/ather/road-relevel.test.ts
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { traceRoad } from './road-relevel'
import { levelRoad, resample } from './road-level'
import { paintStroke, pathNear, FLORA_PATH_MARGIN, type GroundPaint } from './ground-paint'
import { cleanEdits, mergeEdits, type Edits } from './wilds-edits'
import { makeRegion, type RegionMeta } from '../region'
import { applyNyxLayer, nyxBrushTile, nyxTiles } from '../../world/nyx-builder'

let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

// ── the trace, on a painted hairpin ──
{
  const line: [number, number][] = [[0, 0], [60, 0], [70, 10], [60, 20], [0, 20]]
  const gp: GroundPaint = {}
  for (let i = 1; i < line.length; i++) Object.assign(gp, paintStroke(gp, line[i - 1][0], line[i - 1][1], line[i][0], line[i][1], 2, 'path', 1, 1))
  const t = traceRoad(gp, 30, 0)
  ok(!!t, 'trace: a click on the painted road finds it')
  if (t) {
    const ends = [t.pts[0], t.pts[t.pts.length - 1]].sort((a, b) => a[1] - b[1])
    ok(Math.hypot(ends[0][0] - 0, ends[0][1]) < 4 && Math.hypot(ends[1][0] - 0, ends[1][1] - 20) < 4, `trace: it runs end to end round the bend (${JSON.stringify(ends.map(p => p.map(Math.round)))})`)
    ok(t.length > 130 && t.length < 160, `trace: length ${t.length.toFixed(0)} m (painted ~144 m)`)
    ok(t.width >= 3 && t.width <= 6, `trace: width read off the paint ${t.width} m (painted 4 m)`)
    const off = Math.max(...t.pts.map(p => Math.min(...line.slice(1).map((b, i) => { const a = line[i], dx = b[0] - a[0], dz = b[1] - a[1], u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(p[0] - a[0] - dx * u, p[1] - a[1] - dz * u) }))))
    ok(off < 2 + 1, `trace: the line stays on the painted road, a hairpin included (worst ${off.toFixed(2)} m off its middle; half-width 2 m + 1 m)`)
  }
  ok(traceRoad(gp, 30, 40) === null, 'trace: a click off the road is nothing')
  ok(traceRoad(null, 0, 0) === null && traceRoad({}, 0, 0) === null, 'trace: no paint, nothing')
  const far = traceRoad(gp, 30, 0, 20)
  ok(!!far && far.length < 45, `trace: it stops at the reach (${far?.length.toFixed(0)} m within 20 m of the click)`)
}

// ── M456: the flora keep-out reads the path paint (the continent's trees ask pathNear with FLORA_PATH_MARGIN) ──
{
  const gp: GroundPaint = paintStroke({}, 0, 0, 40, 0, 2, 'path', 1, 1)
  ok(pathNear(gp, 20, 0, FLORA_PATH_MARGIN), 'flora: none on the painted road')
  ok(pathNear(gp, 20, 5, FLORA_PATH_MARGIN), 'flora: none right beside it (inside the margin)')
  ok(!pathNear(gp, 20, 9, FLORA_PATH_MARGIN), 'flora: free past the margin')
  ok(!pathNear(paintStroke({}, 0, 0, 40, 0, 2, 'terrain', 3, 1), 20, 0, FLORA_PATH_MARGIN), 'flora: TERRAIN paint is not a path')
  ok(!pathNear(null, 0, 0, 4), 'flora: no paint, no keep-out')
}

// ── Alex's published Nyx layer: the roads round the Passage's east mouth, re-levelled on a COPY of the edits ──
{
  const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
  const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
  const pubText = readFileSync('src/app/shimmer/world/nyx-edits.json', 'utf8')
  const pub = JSON.parse(pubText), gp = pub.gpaint as GroundPaint
  const regionWith = (E: Edits) => { const R = makeRegion(JSON.parse(JSON.stringify(meta)), new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength))); applyNyxLayer(R.meta as never, R.h, E); return R }
  const E0 = cleanEdits(pub), R0 = regionWith(E0)
  const tiles = nyxTiles(R0.meta as never, R0.h).map(t => nyxBrushTile(R0.meta as never, t.tx, t.ty))
  const east = meta.network!.tunnels![0].pts.at(-1)!
  const stepOf = (R: ReturnType<typeof regionWith>, pts: [number, number][]) => { const S = resample(pts); let m = 0; for (let i = 1; i < S.length; i++) m = Math.max(m, Math.abs(R.heightAt(S[i].x, S[i].z) - R.heightAt(S[i - 1].x, S[i - 1].z)) / Math.max(1e-6, S[i].s - S[i - 1].s)); return m }
  // every painted road within 120 m of the east mouth, clicked every 24 m: the roughest is the loop Alex means
  const clicks: [number, number][] = []
  for (let z = east[1] - 120; z <= east[1] + 120; z += 24) for (let x = east[0] - 120; x <= east[0] + 120; x += 24) if (traceRoad(gp, x, z, 12)) clicks.push([x, z])
  let worst = { before: 0, after: 0, at: [0, 0] as [number, number], len: 0, moved: 0 }
  for (const [x, z] of clicks) {
    const t = traceRoad(gp, x, z)!
    const E = JSON.parse(JSON.stringify(E0)) as Edits
    const d = levelRoad(R0.heightAt.bind(R0), tiles, E, t.pts, { width: t.width })
    mergeEdits(E, d)
    const before = stepOf(R0, t.pts), after = stepOf(regionWith(E), t.pts)
    if (before > worst.before) worst = { before, after, at: [x, z], len: t.length, moved: Object.values(d).reduce((a, m) => a + Object.keys(m).length, 0) }
  }
  ok(clicks.length >= 5, `nyx: ${clicks.length} clicks land on painted roads round the east mouth`)
  console.log(`  roughest: click (${worst.at.map(Math.round)}), ${worst.len.toFixed(0)} m, ${worst.moved} vertices moved, worst 1 m step ${worst.before.toFixed(2)} -> ${worst.after.toFixed(2)} m`)
  ok(worst.before > 0.4, `nyx fixture: the published road is rough (a ${worst.before.toFixed(2)} m step in 1 m)`)
  ok(worst.after <= 0.35, `nyx: re-levelled, the worst 1 m step along it is ${worst.after.toFixed(2)} m`)
  ok(readFileSync('src/app/shimmer/world/nyx-edits.json', 'utf8') === pubText, 'nyx: the published file is untouched')
}

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS')
process.exit(fails ? 1 : 0)
