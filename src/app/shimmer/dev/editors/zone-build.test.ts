// BETA M84 s2: build on a Creative-mode zone (pure). Run: npx tsx src/app/shimmer/dev/editors/zone-build.test.ts
import { ZONE_PARTS, partGroup, canSet, setPart, movePart, deletePart, partAt, zoneSnap, roofOver, wallsRect } from './zone-build'
import { zoneParts, zonePartBoxes } from '../../open/ather/zone-parts'
import { cleanZones, cleanBuild, type Zone, type ZonePiece } from '../../world/builder-zones'
import { cleanLayer, sameLayer, type Layer } from '../../world/builder'
import { FURNITURE } from '../../open/ather/furniture'
import { quad } from '../../open/ather/build-prefs'
import { TABLE_ITEM } from '../../open/ather/rooms'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

// a 12 x 10 m zone far from the home plot (the plot's squares / gate / Gregory are NOT there: only the zone counts)
const Z: Zone = { id: 'z1', x0: 400, z0: -300, x1: 412, z1: -290, h: 3, tag: null, prev: {} }
const furn = ZONE_PARTS.find(id => partGroup(id) === 'furniture' && FURNITURE[id].solid)!
const qOf = (p: ZonePiece) => quad(p.x, p.z, FURNITURE[p.item].w, FURNITURE[p.item].d, p.q) as [number, number][]

ok(!ZONE_PARTS.includes(TABLE_ITEM) && !ZONE_PARTS.some(id => FURNITURE[id].shaft), 'no planning table, no lift')
ok(['walls', 'floors', 'roofs', 'furniture'].every(g => ZONE_PARTS.some(id => partGroup(id) === g)), 'walls + floors + furniture offered')
ok(partGroup('goldwood_panel') === 'walls' && partGroup('stone_slab') === 'floors', 'panels are walls, slabs are floors')

// place a wall, a floor, a furniture piece: free (no bag, no owned ground), zone-local
let z = Z
const w1 = setPart(z, 'goldwood_panel', 3, 1, 0, 1000); ok(w1.ok, 'a wall panel sets inside the zone (no bag)'); if (w1.ok) z = w1.zone
const f1 = setPart(z, 'goldwood_slab_wide', 6, 5, 0, 1001); ok(f1.ok, 'a floor slab sets'); if (f1.ok) z = f1.zone
const p1 = setPart(z, furn, 6, 5, 0, 1002); ok(p1.ok, `furniture (${furn}) stands ON the slab (the player's slab rule)`); if (p1.ok) z = p1.zone
ok(z.build?.length === 3 && z.build.every(p => Number.isFinite(p.x)), '3 parts on the zone')
ok(Z.build === undefined, 'pure: the old zone is untouched')
ok(!setPart(z, 'goldwood_panel', 3, 1, 0, 1003).ok, 'a second wall on the first refuses (overlap)')
ok(!setPart(z, 'stone_slab', 6, 5, 0, 1004).ok, 'slab on slab refuses')
const out = setPart(z, 'goldwood_panel', 11.8, 5, 0)
ok(!out.ok && out.why.includes('zone'), 'over the zone edge refuses (the site, not the plot)')
ok(!setPart(z, TABLE_ITEM, 3, 8, 0).ok, 'the planning table is not a zone part')
ok(setPart(z, 'goldwood_panel', 3, 8, 0.5).ok, 'a wall at 45 deg sets')

// move / turn / delete
const pid = z.build![0].id
const mv = movePart(z, pid, 2, 8, 1); ok(mv.ok && mv.zone.build!.find(p => p.id === pid)!.x === 2 && mv.zone.build!.find(p => p.id === pid)!.q === 1, 'move + turn a wall')
ok(movePart(z, pid, 3, 1, 1).ok, 'turning in place ignores itself')
const fid = z.build![2].id
ok(!movePart(z, pid, z.build![2].x, z.build![2].z, 0).ok, 'moving a wall onto the furniture refuses')
const dz = deletePart(z, fid); ok(dz.build!.length === 2 && !dz.build!.some(p => p.id === fid), 'delete one part')
ok(deletePart(deletePart(dz, dz.build![0].id), dz.build![1].id).build === undefined, 'deleting the last part leaves no build key')

// pick: the furniture over the slab wins, the slab elsewhere
ok(partAt(z, 6, 5, qOf)?.id === fid, 'click on furniture over a slab picks the furniture')
ok(partAt(z, 6.9, 5.9, qOf)?.item === 'goldwood_slab_wide', 'click on the bare slab picks the slab')
ok(partAt(z, 10, 9, qOf) === null, 'empty ground picks nothing')

// persistence: survives cleanZones / cleanLayer and counts in sameLayer
const L: Layer = { v: 1, tiles: {}, water: {}, falls: {}, zones: [z] }
const back = cleanLayer(JSON.parse(JSON.stringify(L)))
ok(JSON.stringify(back.zones?.[0].build) === JSON.stringify(z.build), 'the build round-trips through the route cleaner')
ok(!sameLayer(L, { ...L, zones: [dz] }), 'a build change is a layer change (autosave sees it)')
ok(sameLayer(L, back), 'unchanged build = same layer')
const junk = cleanBuild([{ id: 'a', item: 'nope', x: 1, z: 1, q: 0 }, { id: 'b', item: 'goldwood_panel', x: 99, z: 1, q: 0 }, { id: 'c', item: 'goldwood_panel', x: 1, z: 1, q: 0 }, { id: 'c', item: 'goldwood_panel', x: 2, z: 1, q: 0 }, { id: 'd', item: 'goldwood_panel', x: 'x', z: 1, q: 0 }, null], 12, 10)
ok(junk.length === 1 && junk[0].id === 'c', 'junk parts dropped (unknown item, outside, duplicate id, bad number)')
ok(cleanZones({ zones: [{ ...Z }] })[0].build === undefined, 'a zone with no build has no build key')
ok(cleanZones({ zones: [] }).length === 0, 'deleting the zone = the build goes with it (it lives on the zone)')

// ── M84 s4: ANCHOR MODE + ROOF OVER WALLS ──
{
  const B: Zone = { id: 'zb', x0: 0, z0: 0, x1: 12, z1: 12, h: 0, tag: null, prev: {} }
  let b = B
  const a1 = setPart(b, 'goldwood_panel_wide', 4, 4, 0, 2000); ok(a1.ok, 'anchor: wall A set'); if (a1.ok) b = a1.zone
  const A = b.build![0]
  ok(partGroup('roof_gable_tile') === 'roofs' && partGroup('upper_floor') === 'roofs' && partGroup('goldwood_bench') === 'furniture', 'roofs + upper pieces are their own group')
  const grid = zoneSnap(b, 'goldwood_panel_wide', 6.2, 4.1, 0, 0.25, false)
  ok(grid.x === 6.25 && grid.z === 4 && grid.anchor === null, `Anchor off: the zone grid (6.25, 4: a 0.25 m gap) (${grid.x}, ${grid.z})`)
  const fl = zoneSnap(b, 'goldwood_panel_wide', 6.2, 4.1, 0, 0.25, true)
  ok(fl.x === 6 && fl.z === 4 && fl.anchor === A.id, `Anchor on: the 2nd wall lands FLUSH end to end (6, 4) on A (${fl.x}, ${fl.z}, ${fl.anchor})`)
  const free = zoneSnap(b, 'goldwood_panel_wide', 6.13, 3.96, 0, 0, true)
  ok(free.x === 6 && free.z === 4, `Free snap + Anchor: still flush (${free.x}, ${free.z})`)
  const lx = zoneSnap(b, 'goldwood_panel_wide', 2.65, 4.9, 1, 0.25, true)   // a turned wall off A's west end: the corner of an L
  const qa = quad(lx.x, lx.z, 2, 0.3, 1), xs = qa.map(v => v[0]), zs = qa.map(v => v[1])
  ok(lx.anchor === A.id && Math.abs(Math.max(...xs) - 3) < 1e-6 && Math.abs(Math.min(...zs) - 3.85) < 1e-6, `a turned wall meets A's end in a clean L corner (east face x 3, north edge 3.85) (${lx.x}, ${lx.z})`)
  ok(zoneSnap(b, 'goldwood_panel_wide', 9.5, 9.5, 0, 0.25, true).anchor === null, 'nothing in reach: the grid')
  ok(zoneSnap(b, 'roof_flat_tile', 6.2, 4.1, 0, 0.25, true).anchor === null, 'a roof never anchors to a wall (layers apart: it rests on top)')
  const s1 = setPart(b, 'goldwood_slab_wide', 9, 9, 0, 2001); if (s1.ok) b = s1.zone
  const on = zoneSnap(b, 'goldwood_bench', 9.1, 9.05, 0, 0.25, true)
  ok(on.anchor === b.build![1].id && canSet(b, 'goldwood_bench', on.x, on.z, 0).ok, `furniture over a slab snaps ONTO it (${on.x}, ${on.z})`)
  ok(zoneSnap(b, 'goldwood_panel_wide', 4.5, 4.05, 0, 0.25, true, A.id).anchor !== A.id, 'a part being moved never anchors to itself')
  b = deletePart(b, b.build![1].id)
  ok(!roofOver(b).ok, 'Roof over walls with one wall refuses')
  for (const [x, z2] of [[6.2, 4.1], [4, 8], [6.2, 8.1]] as const) { const g = zoneSnap(b, 'goldwood_panel_wide', x, z2, 0, 0.25, true); const r = setPart(b, 'goldwood_panel_wide', g.x, g.z, 0, 2100 + x * 10 + z2); if (r.ok) b = r.zone }
  ok(JSON.stringify(b.build!.map(p => [p.x, p.z])) === '[[4,4],[6,4],[4,8],[6,8]]', `two flush pairs of walls (${JSON.stringify(b.build!.map(p => [p.x, p.z]))})`)
  ok(JSON.stringify(wallsRect(b)) === JSON.stringify({ x0: 3, z0: 3.85, x1: 7, z1: 8.15 }), 'the walls\' outer rectangle')
  const r1 = roofOver(b, 'tile')
  const roofs = r1.ok ? r1.zone.build!.filter(p => partGroup(p.item) === 'roofs') : []
  ok(r1.ok && roofs.length === 2 && roofs.every(p => p.item === 'roof_gable_tile' && p.q === 0 && p.z === 6) && roofs.map(p => p.x).join() === '4,6',
    `a 4.3 m span: two gable sections along the 4 m side (${roofs.map(p => `${p.item}@${p.x},${p.z}q${p.q}`).join(' ')})`)
  if (r1.ok) {
    const r2 = roofOver(r1.zone, 'turf')
    ok(r2.ok && r2.zone.build!.filter(p => partGroup(p.item) === 'roofs').map(p => p.item).join() === 'roof_gable_turf,roof_gable_turf' && r2.zone.build!.length === 6, 'again with Turf: the old roof is replaced, not doubled')
    const rp = zoneParts([{ ...r1.zone, x0: 100, z0: 50 }], () => 2)
    const roofBoxes = zonePartBoxes(rp.filter(p => p.item.startsWith('roof'))), wallBoxes = zonePartBoxes(rp.filter(p => p.item.includes('panel')))
    ok(rp.length === 6 && roofBoxes.length > 0 && roofBoxes.every(q => q.y0 >= 2 + 4.5), `in the game the roof stands on the wall tops (its boxes from y ${Math.min(...roofBoxes.map(q => q.y0)).toFixed(2)}: a walker passes under)`)
    ok(wallBoxes.some(q => q.y0 <= 2.01 && q.y1 >= 6.7), 'the walls block from the ground up')
  }
  const nar: Zone = { ...B, build: [{ id: 'n1', item: 'goldwood_panel_wide', x: 4, z: 4, q: 0 }, { id: 'n2', item: 'goldwood_panel_wide', x: 4, z: 6, q: 0 }] }
  const r3 = roofOver(nar)
  ok(r3.ok && r3.zone.build!.filter(p => p.item === 'roof_flat_tile').length === 2, 'a span a gable cannot take (2.3 m): flat roof tiles over it')
  const tight: Zone = { ...B, z1: 8.2, build: [{ id: 't1', item: 'goldwood_panel_wide', x: 6, z: 4, q: 0 }, { id: 't2', item: 'goldwood_panel_wide', x: 6, z: 8, q: 0 }] }
  const r4 = roofOver(tight)
  ok(!r4.ok && /fit/.test(r4.why), `a roof that would hang over the zone edge refuses (${r4.ok ? '' : r4.why})`)
}

console.log(fails ? `\n${fails} FAILED` : '\nall pass')
process.exit(fails ? 1 : 0)
