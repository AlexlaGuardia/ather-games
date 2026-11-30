// road-kit.ts (M325). Run: npx tsx src/app/shimmer/open/shared/road-kit.test.ts
import { readFileSync } from 'node:fs'
import { heartland, roadsV2On, densify, offsetLine, bends, runsOutside, dashes, chevrons, ccwTangent, rightOf, arrowXZ, KIT } from './road-kit'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e

// the tier rule: paved/road = Citadel heartland, trail/pass = frontier
ok(heartland('paved') && heartland('road') && !heartland('trail') && !heartland('pass'), 'heartland by kind')
ok(roadsV2On('?roads=v2') && !roadsV2On('') && !roadsV2On('?roads=ribbon'), 'roads=v2 flag (default off)')

// densify keeps ends and spacing
const L = densify([[0, 0], [10, 0], [10, 10]], 2.5)
ok(L.length === 9 && near(L[8][0], 10) && near(L[8][1], 10), `densify ${L.length}`)

// right of travel: heading -z (up the screen), right is +x
const r = rightOf([0, -1]); ok(near(r[0], 1) && near(r[1], 0), 'right of -z is +x')
const off = offsetLine([[0, 0], [0, -10]], 2); ok(near(off[0][0], 2) && near(off[1][0], 2), 'offset right')

// bend radius on a true circle of radius 50, turning right when travelling along it
const circ: [number, number][] = []
for (let a = 0; a <= Math.PI; a += 2.5 / 50) circ.push([Math.cos(-a) * 50, Math.sin(-a) * 50])   // decreasing a = ccw from above
const B = bends(circ)
const mid = B[Math.floor(B.length / 2)]
ok(Math.abs(mid.r - 50) < 2, `bend radius ${mid.r.toFixed(1)} ≈ 50`)
// travelling ccw from above, the centre is on the LEFT (drive on the right, roundabout rule): turn = -1
ok(mid.turn === -1, `ccw circle turns left (${mid.turn})`)
ok(bends([[0, 0], [10, 0], [20, 0], [30, 0], [40, 0]]).every(b => b.r === Infinity), 'straight = no bend')

// ccw tangent: the centre is on the driver's left
for (const a of [0, 1, 2.5, 4]) {
  const t = ccwTangent(a), left: [number, number] = [-rightOf(t)[0], -rightOf(t)[1]]
  ok(near(left[0], -Math.cos(a)) && near(left[1], -Math.sin(a)), `ccw: centre on the left at a=${a}`)
}

// paint stops at pads
const straight = densify([[-50, 0], [50, 0]], 2.5)
const runs = runsOutside(straight, [{ x: 0, z: 0, r: 10 }])
ok(runs.length === 2, `two runs around a pad (${runs.length})`)
ok(runs.every(ix => ix.every(i => Math.abs(straight[i][0]) >= 10 + KIT.padGap)), 'no run point inside the pad')

// dashes: 3 on / 6 off over 90 m = 10 dashes of 3 m
const D = dashes([[0, 0], [45, 0], [90, 0]], 3, 6)
ok(D.length === 10, `10 dashes (${D.length})`)
ok(D.every(d => near(d.pts[d.pts.length - 1][0] - d.pts[0][0], 3, 1e-6)), 'each dash 3 m, across a vertex too')
// rumble blocks: off = 0 alternates indices every 1.5 m
const RB = dashes([[0, 0], [9, 0]], 1.5, 0)
ok(RB.length === 6 && RB.every((d, i) => d.i === i), `6 alternating rumble blocks (${RB.length})`)

// chevrons: a tight right-hand bend (r 30) has posts on the OUTSIDE (left of travel) and both boards' arrows mirror
const tight: [number, number][] = []
for (let a = 0; a <= Math.PI / 2; a += 2.5 / 30) tight.push([Math.cos(a) * 30, Math.sin(a) * 30])   // increasing a: turns right (r 30)
const tb = bends(tight); ok(tb[Math.floor(tb.length / 2)].turn === 1, 'increasing-a arc turns right')
const C = chevrons(tight, 6)
ok(C.posts.length >= 3, `chevron posts on a tight bend (${C.posts.length})`)
ok(C.posts.every(([x, z]) => Math.hypot(x, z) > 30 + 6), 'posts on the outside of the bend')
ok(C.boards.length === C.posts.length * 2 && C.boards.every((b, i) => i % 2 === 0 ? b.flip === 1 : b.flip === -1), 'forward driver sees right arrows, reverse sees left')
const wide: [number, number][] = []
for (let a = 0; a <= Math.PI / 2; a += 2.5 / 300) wide.push([Math.cos(a) * 300, Math.sin(a) * 300])
ok(chevrons(wide, 6).posts.length === 0, 'no chevrons on a sweeping bend')

ok(arrowXZ(0, 0, [1, 0]).length === 12 + 6, 'arrow = shaft (2 tris) + head (1 tri)')

// the shipped network: there are heartland roads with bends tight enough for rumble + chevrons, and frontier roads
const net = JSON.parse(readFileSync(new URL('../../../../../public/open/continent.json', import.meta.url), 'utf8')).network as { edges: { kind: string; width: number; pts: [number, number][] }[] }
let rumbleM = 0, chev = 0, front = 0
for (const e of net.edges) {
  if (!heartland(e.kind)) { front++; continue }
  const line = densify(e.pts), b = bends(line)
  rumbleM += b.filter(q => q.r < KIT.rumbleR).length * KIT.step
  chev += chevrons(line, e.width / 2, b).posts.length
}
ok(front > 0, `frontier edges exist (${front})`)
ok(rumbleM > 0, `rumble metres on the network (${rumbleM})`)
console.log(`  network: ${net.edges.length} edges, ${front} frontier, ~${rumbleM} m rumble, ${chev} chevron posts`)

if (fails.length) { console.log(`FAIL ${fails.length}:\n  ${fails.join('\n  ')}`); process.exit(1) }
console.log(`PASS ${pass}`)
