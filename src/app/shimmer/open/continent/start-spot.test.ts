// M331: a new keeper starts ON the road out of Ashfeld. Run: npx tsx src/app/shimmer/open/continent/start-spot.test.ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { nearestRoad, junctionAt, routeBetween, type Region } from '../region'
import { startOnRoad, startOnRoute, START_PAST_RIM } from './start-spot'

const meta = JSON.parse(readFileSync(join(process.cwd(), 'public/open/continent.json'), 'utf8'))
const R = { meta } as unknown as Region   // the network readers only touch meta
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

const s = startOnRoad(R)
ok(!!s, 'the network joins Ashfeld to Millbrook')
if (s) {
  const n = nearestRoad(R, s.x, s.z)
  ok(!!n.road && n.d < n.road.width / 2, `the start is on a road (d ${n.d.toFixed(1)} m < half its width ${n.road ? n.road.width / 2 : '?'})`)
  ok(!junctionAt(R, s.x, s.z), 'the start is past the square pad (on the edge, not the square)')
  const sq = meta.network.junctions.find((j: { place?: string }) => j.place === 'ashfeld')
  const fromSq = Math.hypot(s.x - sq.x, s.z - sq.z)
  ok(fromSq > sq.r && fromSq < sq.r + START_PAST_RIM + 15, `the start is just out of Ashfeld's square (${fromSq.toFixed(1)} m from its centre)`)
  // facing down the road toward Millbrook: a step forward along heading (-sin yaw, -cos yaw) gets closer to the next
  // route point than a step back, and stays on the road
  const route = routeBetween(R, 'ashfeld', 'millbrook')!
  const hx = -Math.sin(s.yaw), hz = -Math.cos(s.yaw)
  const ahead = nearestRoad(R, s.x + hx * 10, s.z + hz * 10)
  ok(!!ahead.road && ahead.d < ahead.road.width / 2, '10 m ahead is still road')
  const mb = meta.places.find((p: { id: string }) => p.id === 'millbrook')
  const toEnd = (x: number, z: number) => { let b = Infinity, kb = 0; route.pts.forEach((p, k) => { const d = Math.hypot(p[0] - x, p[1] - z); if (d < b) { b = d; kb = k } }); return kb }
  ok(toEnd(s.x + hx * 30, s.z + hz * 30) >= toEnd(s.x - hx * 30, s.z - hz * 30), 'it faces down the road, away from the square')
  ok(Math.hypot(s.x + hx * 30 - mb.x, s.z + hz * 30 - mb.z) < Math.hypot(s.x - mb.x, s.z - mb.z), 'and toward Millbrook')
}
// the old rule's spot is what this row fixed: off every road on today's map (guards that the test can tell them apart)
const old = startOnRoute(R), on = nearestRoad(R, old.x, old.z)
ok(on.d > 12, `the old route-dot start is off the road (${on.d.toFixed(1)} m)`)

console.log(fails.length ? fails.map(f => '  ✗ ' + f).join('\n') : '', `\nstart-spot: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
