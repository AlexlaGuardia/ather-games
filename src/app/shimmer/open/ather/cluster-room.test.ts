// BETA M262 s2: npx tsx src/app/shimmer/open/ather/cluster-room.test.ts
import { clusterParty, roomId, toCluster, fromCluster, mergeLanding, CLUSTER_ZONE, MERGE_SIDE_STEP, plotRoom, sameCluster, besideHost } from './cluster-room'
import { plotZone, hostOfZone, roomOfZone, lobbyZoneOf } from './plot-visit'
import { clusterFrame, relQuarter, type Quarter } from './cluster'
import { quarterLanding, NW_STEP } from './green-landing'
import { HOME_LANDING, GATE } from './plot'
import { sanitizePartyCode } from '@/lib/party'

let fails = 0
const ok = (c: unknown, m: string) => { if (!c) { fails++; console.log(`  FAIL ${m}`) } }
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e
const angEq = (a: number, b: number) => near(Math.atan2(Math.sin(a - b), Math.cos(a - b)), 0)
const Q: Quarter[] = ['ne', 'nw', 'sw', 'se']

// the party code
const p = clusterParty('c_0123456789abcdef01')
ok(p === 'CL0123456789', `party from the id (${p})`)
ok(p && sanitizePartyCode(p) === p, 'the code survives lib/party sanitizing unchanged')
ok(clusterParty(null) === null && clusterParty('c_') === null, 'no cluster, no party')
ok(roomId(p!, CLUSTER_ZONE) === 'party_CL0123456789__open:cluster', 'room id = the server\'s party instance id')
ok(roomId(p!, CLUSTER_ZONE).length < 64, 'room id short')

// round trips
for (const q of Q) {
  const a = { x: -150.3, z: 230.7, yaw: 0.4 }
  const b = fromCluster(toCluster(a, q), q)
  ok(near(a.x, b.x) && near(a.z, b.z) && angEq(a.yaw, b.yaw), `round trip ${q}`)
}
ok((() => { const a = toCluster({ x: 3, z: 4, yaw: 1 }, 'ne'); return a.x === 3 && a.z === 4 && a.yaw === 1 })(), 'ne is the cluster frame itself')
ok((() => { const g = toCluster({ ...GATE, yaw: 0 }, 'sw'); return near(g.x, GATE.x) && near(g.z, GATE.z) })(), 'the Green\'s centre is the same spot for all')

// ★ the core: what I send, a mate draws where HER view has me. My own garden centre (0,0 in my view) must land, in her view,
// on the garden cluster.ts places for my quarter (relQuarter(hers, mine)).
for (const me of Q) for (const her of Q) {
  if (me === her) continue
  const wire = toCluster({ x: 0, z: 0, yaw: 0 }, me)
  const seen = fromCluster(wire, her)
  const mate = clusterFrame(her, [{ quarter: me, name: 'm', owned: [] }]).mates[0]
  ok(near(seen.x, mate.x) && near(seen.z, mate.z), `★ ${me} -> ${her}: my garden centre shows on my garden in her view (${seen.x},${seen.z} vs ${mate.x},${mate.z})`)
  // and my landing spot (HOME_LANDING in my view) shows on the spot facing my plot in hers
  const land = fromCluster(toCluster(HOME_LANDING, me), her), want = quarterLanding(relQuarter(her, me))
  // (the nw spot steps NW_STEP = 2 m off the Chordstone's line in each view: the gate + stone face each viewer, not the frame)
  ok(Math.hypot(land.x - want.x, land.z - want.z) <= Math.abs(NW_STEP) + 1e-3, `★ ${me} -> ${her}: my landing shows on her spot facing my plot`)
  // a facing: I look toward my own garden's centre; she sees me looking toward my garden in her view
  const f = fromCluster(toCluster({ x: -50, z: 50, yaw: Math.atan2(-(0 - -50), -(0 - 50)) }, me), her)
  ok(angEq(f.yaw, Math.atan2(-(mate.x - f.x), -(mate.z - f.z))), `${me} -> ${her}: the facing turns with the frame`)
}

// the merge landing: the asker on her spot, the friend a step beside it, both facing the gate
const spot = quarterLanding('nw')
const a = mergeLanding(spot, true), b = mergeLanding(spot, false)
ok(a.x === spot.x && a.z === spot.z, 'the asker lands on her spot')
ok(near(Math.hypot(b.x - spot.x, b.z - spot.z), MERGE_SIDE_STEP), 'the friend lands a step beside it')
ok(Math.hypot(b.x - GATE.x, b.z - GATE.z) < 8, 'still by the gate')
// both, in the cluster frame, stand together whatever quarter the friend has
for (const fq of ['nw', 'sw', 'se'] as Quarter[]) {
  const askerWire = toCluster(mergeLanding(HOME_LANDING, true), 'ne')
  const friendWire = toCluster(mergeLanding(quarterLanding(relQuarter(fq, 'ne')), false), fq)
  const d = Math.hypot(askerWire.x - friendWire.x, askerWire.z - friendWire.z)
  ok(d >= MERGE_SIDE_STEP - Math.abs(NW_STEP) - 1e-3 && d <= MERGE_SIDE_STEP + Math.abs(NW_STEP) + 1e-3, `★ friend in ${fq}: lands ${d.toFixed(2)} m from the asker on the asker's side`)
}

// ★ M217 s2: the room choice (plotRoom), the roster zone that carries it, and the landing beside the host
{
  const R = { party: 'CL0123456789', quarter: 'sw' as const }
  const base = { onPlot: true, self: 'p_me', chord: 'CHORD1', mine: null, visit: null }
  const v = plotRoom({ ...base, visit: { host: 'p_ash', room: R } })
  ok(v?.zone === CLUSTER_ZONE && v.party === R.party && v.quarter === 'sw' && !v.hosting, `★ a visit to a cluster member joins HER cluster's room, in HER frame, as a visitor (${JSON.stringify(v)})`)
  const pv = plotRoom({ ...base, visit: { host: 'p_ash', room: null } })
  ok(pv?.zone === plotZone('p_ash') && pv.party === null && !pv.hosting, 'a visit to a plain plot is as before (open:plot:<host>, the chord)')
  ok(plotRoom({ ...base, chord: null, visit: { host: 'p_ash', room: null } }) === null, 'no chord, no plain-plot visit')
  const home = plotRoom({ ...base, mine: R })
  ok(home?.zone === CLUSTER_ZONE && home.party === R.party && home.hosting, '★ a cluster member at home: her cluster room, and she HOSTS there (answers a visitor)')
  ok(plotRoom({ ...base, chord: null, mine: R })?.hosting === true, 'chord or no chord')
  const solo = plotRoom(base)
  ok(solo?.zone === plotZone('p_me') && solo.hosting && solo.party === null, 'a plain plot: open:plot:<self>, hosting')
  ok(plotRoom({ ...base, onPlot: false, mine: R }) === null, 'off the plot: no plot room')
  // the roster zone round trip
  const z = lobbyZoneOf({ kind: 'plot', folded: true, arriving: false, visiting: null, self: 'p_ab12cd34', room: R })
  ok(z.length <= 48 && /^[A-Za-z0-9:_-]+$/.test(z), `roster zone survives server clean_zone (${z})`)
  ok(hostOfZone(z) === 'p_ab12cd34', 'the host is still read from it (whereOf / hostHome)')
  ok(JSON.stringify(roomOfZone(z)) === JSON.stringify(R), 'and her room + quarter')
  ok(roomOfZone(plotZone('p_ab12cd34')) === null && roomOfZone('open:wilds') === null, 'a plain plot zone has no room')
  ok(hostOfZone('open:plot:p_ab12cd34:CL01:xx') === null, 'a junk tail is refused')
  ok(lobbyZoneOf({ kind: 'plot', folded: true, arriving: false, visiting: 'p_x', self: 'p_me', room: R }) === plotZone('p_x'), 'visiting: the host\'s plain zone (a visitor carries no room)')
  ok(sameCluster(R, R.party) && !sameCluster(R, 'CLFFFFFF') && !sameCluster(null, R.party) && !sameCluster(R, null), 'a mate of my own cluster is not visited')
  const h = { x: 3, z: -4, yaw: 0.7 }, b = besideHost(h)
  ok(near(Math.hypot(b.x - h.x, b.z - h.z), MERGE_SIDE_STEP) && b.yaw === h.yaw, '★ the visitor lands a step beside her, facing as she faces')
}

console.log(fails ? `❌ cluster-room: ${fails} failed` : '✅ cluster-room: all passed')
if (fails) process.exit(1)
