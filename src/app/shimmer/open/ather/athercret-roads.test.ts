// BETA M395 s2: the path network v2 behind ?athercret=1 (athercret-roads.ts): the place graph (connected, min degree 2), the
// baked links, the road split over paving, the road's sculpt width, the kerbs. npx tsx src/app/shimmer/open/ather/athercret-roads.test.ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseAthercret, pavedAt } from './athercret'
import { parseLinks, withLinks, splitRoads, athercretNetwork, placeGraph, graphConnected, kerbTriangles, easeGrade, resample, LINKS_V2, DEAD_ENDS, ROAD_HW, ROAD_SCULPT_HW, ROAD_STEP, type Place } from './athercret-roads'
import { roadField, clearing, PATH_HALF, type Network, type Path } from './network'
import { ATC } from './lingston'

let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const read = (f: string) => JSON.parse(readFileSync(join(process.cwd(), 'public/open/wilds', f), 'utf8'))
const net = read('network-s1.json') as Network, g = parseAthercret(read('athercret-s1.json')), links = parseLinks(read('athercret-links-s2.json'))
ok(!!g && !!links, 'athercret-s1.json + athercret-links-s2.json parse')

// ── links + graph ──
ok(links?.length === LINKS_V2.length && LINKS_V2.every(([a, b]) => links!.some(p => p.a === a && p.b === b)), `the bake holds the ${LINKS_V2.length} planned links`)
ok(!!links && links.every(p => p.pts.every(q => typeof q[2] === 'number')), 'every baked link carries its height profile (the sculpt needs it)')
const places: Place[] = [...net.settlements.map(s => ({ id: s.id, x: s.x, z: s.z })), { id: 'greg', x: -300, z: 300 }, { id: 'lingston', x: ATC.x, z: ATC.z }]
const before = placeGraph(net.paths, places), v2 = withLinks(net, links ?? [])
const G = placeGraph(v2.paths, places)
ok(graphConnected(G), 'v2: every place reachable from every other')
const low = [...G].filter(([id, s]) => s.size < 2 && !DEAD_ENDS.includes(id)).map(([id, s]) => `${id}:${s.size}`)
ok(!low.length, `v2: every place has 2+ links (DEAD_ENDS ${DEAD_ENDS.join(',')} excepted) ${low.join(' ')}`)
ok(DEAD_ENDS.every(id => G.get(id)!.size === 1), 'the dead ends still have their one link')
ok([...before].filter(([, s]) => s.size < 2).length >= 3, 'before v2, 3+ places had fewer than 2 links (the test can fail)')
ok(G.get('lingston')!.size >= 2, `Lingston sits on 2+ links (${[...G.get('lingston')!].join(',')})`)
ok(['s1-0', 's1-5'].every(id => G.get(id)!.size >= 2), 'Tansybrake + Elderdelve: 2 links each')
ok(withLinks(v2, links ?? []).paths.length === v2.paths.length, 'links merge once (no doubles)')

// ── the split ──
if (g && links) {
  const A = athercretNetwork(net, links, g), paved = (x: number, z: number) => pavedAt(g, x, z)
  ok(A.roads.length > 0, `paved stretches become roads (${A.roads.length} road pieces)`)
  ok(A.roads.every(r => r.hw === ROAD_SCULPT_HW && r.pts.every(([x, z]) => paved(x, z))), 'every road piece lies wholly on paving, sculpt width = road + kerbs')
  const trailPaved = A.trails.paths.flatMap(p => resample(p.pts).slice(1, -1)).filter(([x, z]) => paved(x, z)).length
  const allPts = A.trails.paths.reduce((s, p) => s + resample(p.pts).length, 0)
  ok(trailPaved / allPts < 0.02, `trails keep off the paving (${trailPaved} of ${allPts} trail samples paved: only short runs)`)
  const len = (ps: readonly Path[]) => ps.reduce((s, p) => { let L = 0; for (let k = 1; k < p.pts.length; k++) L += Math.hypot(p.pts[k][0] - p.pts[k - 1][0], p.pts[k][1] - p.pts[k - 1][1]); return s + L }, 0)
  ok(Math.abs(len(A.field.paths) - len(A.net.paths)) < 5, `split keeps the network's length (${(len(A.field.paths) / 1000).toFixed(2)} vs ${(len(A.net.paths) / 1000).toFixed(2)} km)`)
  const untouched = A.trails.paths.filter(p => net.paths.includes(p)).length
  ok(untouched > 0, `a path that never meets paving is the same object (${untouched})`)
  const grade = (ps: readonly Path[]) => Math.max(...ps.map(r => Math.max(0, ...r.pts.map((q, k) => k ? Math.abs(q[2]! - r.pts[k - 1][2]!) / Math.hypot(q[0] - r.pts[k - 1][0], q[1] - r.pts[k - 1][1]) : 0))))
  const gRoad = grade(A.roads), gRaw = grade(splitRoads(A.net.paths, paved).roads.map(r => ({ ...r, pts: resample(net.paths.concat(links).find(p => p.a === r.a && p.b === r.b)!.pts).filter(q => r.pts.some(w => w[0] === q[0] && w[1] === q[1])) })))
  console.log(`  road max grade ${gRoad.toFixed(3)} (the paths under them ${gRaw.toFixed(3)})`)
  ok(gRoad <= gRaw + 0.005, 'the road grade is no steeper than the path it eases')
  // the sculpt: a point 8 m off a road's middle is ON the road (flat at its height); the same off a trail is not
  const F = roadField(A.field)!, r = A.roads.find(p => p.pts.length > 6)!, [x0, z0] = r.pts[3], [x1, z1] = r.pts[4]
  const tx = x1 - x0, tz = z1 - z0, l = Math.hypot(tx, tz), px = x0 - (tz / l) * 8, pz = z0 + (tx / l) * 8
  const nr = F.near(px, pz, 70)
  ok(!!nr && nr.hw === ROAD_SCULPT_HW && nr.d < nr.hw, `the sculpt lays the road's full width (8 m off: d ${nr?.d.toFixed(1)} < hw ${nr?.hw})`)
  ok(clearing(A.field)(px, pz), 'no tree 8 m off a road\'s middle (the clearing takes its width)')
  ok(!clearing(net)(px, pz) || F.near(px, pz, 70)!.hw === ROAD_SCULPT_HW, 'flag-off clearing is today\'s')
  // flag off: today's field unchanged (no hw -> PATH_HALF)
  const F0 = roadField(net)!, t = net.paths[0].pts[5]
  ok(F0.near(t[0], t[1], 70)!.hw === PATH_HALF, 'flag off: every path keeps PATH_HALF')
  ok(athercretNetwork(net, [], null).roads.length === 0, 'no grid = no roads')
}

// ── pieces ──
const sp = splitRoads([{ a: 'a', b: 'b', pts: [[0, 0, 0], [200, 0, 10]] }], x => x >= 64 && x <= 136)
ok(sp.roads.length === 1 && sp.trails.length === 2, `a path across one paved stretch -> trail, road, trail (${sp.trails.length}/${sp.roads.length})`)
ok(sp.trails[0].pts.at(-1)![0] === sp.roads[0].pts[0][0] && sp.roads[0].pts.at(-1)![0] === sp.trails[1].pts[0][0], 'pieces share their boundary points')
ok(splitRoads([{ a: 'a', b: 'b', pts: [[0, 0, 0], [200, 0, 0]] }], x => x >= 96 && x <= 104).roads.length === 0, 'a paved run under ROAD_MIN_PTS stays a path')
const eg = easeGrade([[0, 0, 0], [8, 0, 10], [16, 0, 0], [24, 0, 10], [32, 0, 0]])
ok(eg[0][2] === 0 && eg[4][2] === 0 && Math.abs(eg[2][2]! - 4) < 0.01, 'easeGrade pins the ends and evens the middle')
const k = kerbTriangles([[0, 0], [10, 0]], () => 0)
ok(k.length === 2 * 3 * 2 * 9, `kerbs: 2 sides x 3 faces x 2 tris (${k.length / 9} tris)`)
const zs = k.filter((_, i) => i % 3 === 2), ys = k.filter((_, i) => i % 3 === 1)
ok(Math.min(...zs.map(Math.abs)) >= ROAD_HW - 1e-6, 'kerbs stand outside the road surface (|z| >= ROAD_HW)')
ok(Math.max(...ys) > 0.25, 'the kerb is raised above the road')
console.log(`athercret-roads.test: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
