// node test: npx tsx src/app/shimmer/open/shared/zone-owner.test.ts (BETA M348 s1: host bubbles, who runs each Wilds zone)
import { ZONE_M, ZONE_MARGIN, ZONE_TILE_M, ZONE_SUB, zoneAt, zoneOfNode, outside, stepOwners, settleClaims, zonesOf, ownerAt, rankOf, type Owners, type Member } from './zone-owner'
import { TILE_M, tileOf } from '../ather/wilds-world'
import { SUB } from '../ather/nodes'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

// the grid IS the node grid
ok(ZONE_TILE_M === TILE_M && ZONE_SUB === SUB && ZONE_M === 200, `zone = one node subsection (${ZONE_M} m; mirrors TILE_M ${TILE_M} / SUB ${SUB})`)
{ // a node's continent coords (page.tsx rawNodes: gi = tx * SUB + i, i from the tile-local cell) land in the zone under its spot
  let bad = 0
  for (const [x, z] of [[0, 0], [-499, -499], [499, 499], [2365, 785], [-1234.5, 3999], [501, -501]]) {
    const { tx, ty } = tileOf(x, z), lx = x - tx * TILE_M, lz = z - ty * TILE_M
    const i = Math.floor((lx + TILE_M / 2) / (TILE_M / SUB)), j = Math.floor((lz + TILE_M / 2) / (TILE_M / SUB))
    if (zoneOfNode({ gi: tx * SUB + i, gj: ty * SUB + j, x, z }) !== zoneAt(x, z).id) bad++
  }
  ok(bad === 0, `zoneAt agrees with a node's gi/gj on 6 spots incl. tile seams (${bad} off)`)
}
ok(zoneAt(-500, 0).id === '0,2' && zoneAt(-500.01, 0).id === '-1,2' && zoneAt(99.9, 99.9).id === '2,2' && zoneAt(100, 100).id === '3,3', 'cells split on the 200 m lines (tile 0 spans -500..500)')
ok(outside(0, 0, '2,2') === 0 && Math.abs(outside(130, 0, '2,2') - 30) < 1e-9 && Math.abs(outside(130, 140, '2,2') - Math.hypot(30, 40)) < 1e-9, 'outside(): 0 in the square, edge / corner distance past it')

const order = ['A', 'B', 'C']
const at = (id: string, x: number, z: number): Member => ({ id, x, z })
ok(rankOf(order)('A', 'C') < 0 && rankOf(order)('C', 'X') < 0 && rankOf(order)('X', 'Y') < 0 && rankOf([])('b', 'a') > 0, 'rank: lobby order, then the seatless by id')

// ── two members enter the same zone ──
{
  let o: Owners = {}
  o = stepOwners(o, [at('B', 0, 0)], order).owners                    // B first into 2,2
  const r = stepOwners(o, [at('B', 0, 0), at('A', 10, 10)], order)    // A (better rank) walks in after
  ok(r.owners['2,2'] === 'B' && !r.handovers.length, 'first in wins: B keeps 2,2 when better-ranked A walks in')
  const both = stepOwners({}, [at('B', 0, 0), at('A', 10, 10)], order)
  ok(both.owners['2,2'] === 'A', 'the same instant: the better rank claims it (A)')
  const flip = stepOwners({}, [at('A', 10, 10), at('B', 0, 0)], order)
  ok(eq(both.owners, flip.owners), 'every client gets the same answer whatever order its roster lists us in')
}

// ── the owner leaves ── (literal spots, not ZONE_MARGIN-relative: a spot computed off the constant moves with it and goes blind)
ok(ZONE_MARGIN > 25 && ZONE_MARGIN < 40, `margin ${ZONE_MARGIN} m: past a stride's wobble on a seam (> 25), well inside a 200 m zone (< 40)`)
{
  let o: Owners = { '2,2': 'A' }
  const edge = stepOwners(o, [at('A', 125, 0), at('B', 0, 0)], order)   // A just over the seam, inside the margin
  ok(edge.owners['2,2'] === 'A' && !edge.handovers.length, 'an owner a step past the seam keeps it (margin, no flapping)')
  ok(edge.owners['3,2'] === 'A', '... and claims the empty zone it stepped into')
  o = edge.owners
  const gone = stepOwners(o, [at('A', 140, 0), at('B', 0, 0)], order)
  ok(gone.owners['2,2'] === 'B' && eq(gone.handovers, [{ zone: '2,2', from: 'A', to: 'B', why: 'left' }]), 'owner walks out past the margin: 2,2 hands to B, who is in it (one handover, why=left)')
  const dc = stepOwners({ '2,2': 'A' }, [at('B', 0, 0), at('C', 20, 0)], order)
  ok(dc.owners['2,2'] === 'B' && eq(dc.handovers, [{ zone: '2,2', from: 'A', to: 'B', why: 'gone' }]), 'owner drops off the roster: hands to the best rank still in it (B over C), why=gone')
  const empty = stepOwners({ '2,2': 'A' }, [at('A', 600, 0)], order)
  ok(!('2,2' in empty.owners) && eq(empty.handovers, [{ zone: '2,2', from: 'A', to: null, why: 'left' }]), 'nobody left in it: the zone empties (to=null), its fight goes home')
  const away = stepOwners({ '2,2': 'A' }, [at('A', 600, 0), at('B', 0, 450)], order)
  ok(!('2,2' in away.owners), 'a member in ANOTHER zone never inherits it (no radius-to-host)')
}

// ── three members across zones: each runs their own, nobody's radius matters ──
{
  const ms = [at('A', 0, 0), at('B', 1400, 0), at('C', -2600, 3000)]
  const { owners } = stepOwners({}, ms, order)
  ok(owners['2,2'] === 'A' && owners[zoneAt(1400, 0).id] === 'B' && owners[zoneAt(-2600, 3000).id] === 'C' && Object.keys(owners).length === 3, 'three members in three zones, 1.4 km / 4 km apart: three owners')
  ok(eq(zonesOf(owners, 'B'), [zoneAt(1400, 0).id]) && ownerAt(owners, -2600, 3000) === 'C' && ownerAt(owners, 5000, 5000) === null, 'zonesOf / ownerAt read the book; an empty zone has no owner')
  const again = stepOwners(owners, ms, order)
  ok(eq(again.owners, owners) && !again.handovers.length, 'steady state: nothing changes hands')
  const join = stepOwners(owners, [...ms.slice(0, 2), at('C', 1410, 5)], order)
  ok(join.owners[zoneAt(1400, 0).id] === 'B' && !(zoneAt(-2600, 3000).id in join.owners) && join.handovers.length === 1, 'C walks to B\'s zone: B keeps it (first in), C\'s old zone empties')
}

// ── two clients that claimed in the same instant settle by rank ──
{
  const ms = [at('A', 0, 0), at('B', 10, 0)]
  const bView: Owners = { '2,2': 'B' }
  const s = settleClaims(bView, [{ from: 'A', zones: ['2,2'] }], ms, order)
  ok(s.owners['2,2'] === 'A' && eq(s.handovers, [{ zone: '2,2', from: 'B', to: 'A', why: 'yield' }]), 'B hears A claim 2,2 too: the better rank keeps it, B yields (its fight goes to A)')
  const aView: Owners = { '2,2': 'A' }
  const t = settleClaims(aView, [{ from: 'B', zones: ['2,2'] }], ms, order)
  ok(t.owners['2,2'] === 'A' && !t.handovers.length, 'A hears B\'s claim: A keeps it, both books now agree')
  const stale = settleClaims({}, [{ from: 'B', zones: ['9,9'] }, { from: 'Z', zones: ['2,2'] }], ms, order)
  ok(!('9,9' in stale.owners) && !('2,2' in stale.owners), 'a claim on a zone the claimant is far from, or from someone not here, is ignored')
  const fill = settleClaims({}, [{ from: 'B', zones: ['2,2'] }], ms, order)
  ok(fill.owners['2,2'] === 'B' && !fill.handovers.length, 'a claim on a zone I had no word of is taken as is')
}

console.log(fails ? `\n${fails} FAILED` : '\nall pass')
process.exit(fails ? 1 : 0)
