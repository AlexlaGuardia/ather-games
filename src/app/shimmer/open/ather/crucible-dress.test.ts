// BETA M493 s10: the Crucible's cover + props pass, walked by numbers. Run: npx tsx src/app/shimmer/open/ather/crucible-dress.test.ts
// Pins: every floor + every street is dressed (coverage per chamber / street arm / Dawn quarter / Throne side / Vault), the same map
// every match (seeded), pads + doors + stairs + the Throne aisle + the Vault walk stay CLEAR, nothing stands over an opening or off
// an edge, the dressing seals no pocket (walk graph) and every cluster can be stood behind, every pad still climbs to the Vault,
// the props collide (the walker's solids + the real walker), and the frame cost stays one draw call under a part budget.
import { buildCrucible, walkGrid, climbRoute, crucibleGround, withCrucible, CRUCIBLE_SEED, CRUCIBLE, type Crucible, type WalkGrid } from './crucible-map'
import { DRESS_KINDS, crucibleDressFromUrl, type DressCluster } from './crucible-dress'
import { terrainWorld, type Shape } from '../terrain-world'
import { createLoco, tickLocomotion } from '../shared/locomotion'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const AT = { x: -300, z: 300, y: 140 }
const sig = (c: Crucible) => JSON.stringify(c.parts.map(p => [p.kind, p.x0, p.y0, p.z0, p.x1, p.y1, p.z1]))
const isDress = (k: string) => (DRESS_KINDS as readonly string[]).includes(k)

const c = buildCrucible(CRUCIBLE_SEED, AT), bare = buildCrucible(CRUCIBLE_SEED, AT, { dress: false })
const props = c.parts.filter(p => isDress(p.kind))

// ── seeded: the same map every match; the dressing is its own stream (s9's parts are untouched, in order) ──
ok(sig(c) === sig(buildCrucible(CRUCIBLE_SEED, AT)), 'the same seed dressed a different map')
ok(sig(c) !== sig(buildCrucible('other', AT)), 'a different seed dressed the same map')
ok(JSON.stringify(c.parts.slice(0, bare.parts.length).map(p => [p.kind, p.x0, p.z0, p.y1])) === JSON.stringify(bare.parts.map(p => [p.kind, p.x0, p.z0, p.y1])), 'the dressing moved an s9 part')
ok(bare.props.length === 0 && !bare.parts.some(p => isDress(p.kind)), '{ dress: false } is the bare s9 graybox')
ok(crucibleDressFromUrl('?crucible=1') && !crucibleDressFromUrl('?crucible=1&cdress=0'), '&cdress=0 turns the dressing off, default on')

// ── ★ COVERAGE: every City chamber, every street arm, every Dawn quarter, both sides of the Throne, the Vault ──
const per = (z: string) => c.props.filter(p => p.zone === z)
const MIN: [string, number][] = [['NW', 40], ['NE', 40], ['SE', 40], ['SW', 40], ['st-N', 8], ['st-E', 8], ['st-S', 8], ['st-W', 8],
  ['dawn-NW', 30], ['dawn-NE', 30], ['dawn-SE', 30], ['dawn-SW', 30], ['throne-W', 12], ['throne-E', 12], ['vault', 2]]
for (const [z, n] of MIN) ok(per(z).length >= n, `zone ${z}: ${per(z).length} clusters, want >= ${n}`)
// variety: a chamber / a Dawn quarter is not one prop repeated; every street arm has a market stall
for (const z of ['NW', 'NE', 'SE', 'SW', 'dawn-NW', 'dawn-NE', 'dawn-SE', 'dawn-SW']) ok(new Set(per(z).map(p => p.set)).size >= 4, `zone ${z}: only ${new Set(per(z).map(p => p.set)).size} kinds of prop`)
for (const z of ['st-N', 'st-E', 'st-S', 'st-W']) ok(per(z).some(p => p.set === 'stall'), `street ${z}: no market stall`)
// spread: no big empty stretch on a combat floor (every 40 m square of the City + Dawn surface that is free floor holds a prop)
for (const level of [0, 1]) {
  const f = c.floors[level], B = 40
  let empty = 0, total = 0
  for (let z = f.z0; z + B <= f.z1 + 1e-6; z += B) for (let x = f.x0; x + B <= f.x1 + 1e-6; x += B) {
    total++
    if (!c.props.some(p => p.level === level && p.x >= x && p.x < x + B && p.z >= z && p.z < z + B)) empty++
  }
  ok(empty / total <= 0.12, `floor ${level}: ${empty} of ${total} 40 m squares hold no prop`)
}

// ── ★ CLEAR: pads, inner doors, stairs (flights, foot, top), the Throne aisle, the Vault walk (independent numbers, not DRESS's) ──
const dist = (p: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number) => Math.hypot(Math.max(p.x0 - x, 0, x - p.x1), Math.max(p.z0 - z, 0, z - p.z1))
for (const pad of c.pads) { const n = props.filter(p => p.level === 0 && dist(p, pad.x, pad.z) < 8).length; ok(n === 0, `pad ${pad.id}: ${n} props within 8 m`) }
for (const d of c.doors) { const n = props.filter(p => p.level === 0 && dist(p, d.x, d.z) < 7).length; ok(n === 0, `an inner door: ${n} props within 7 m`) }
for (const s of c.stairs) {
  const on = props.filter(p => p.level === s.level && p.x0 < s.x1 + 4 && p.x1 > s.x0 - 4 && p.z0 < s.z1 + 4 && p.z1 > s.z0 - 4).length
  ok(on === 0, `stair on floor ${s.level}: ${on} props within 4 m of its flights`)
  ok(!props.some(p => p.level === s.level && dist(p, s.foot.x, s.foot.z) < 6), `stair on floor ${s.level}: a prop by its foot`)
  ok(!props.some(p => p.level === s.level + 1 && dist(p, s.top.x, s.top.z) < 6), `stair on floor ${s.level}: a prop by its top`)
}
ok(!props.some(p => p.level === 2 && p.x0 < c.cx + 16 && p.x1 > c.cx - 16), 'the Throne aisle (|x| < 16) has a prop in it')
ok(!props.some(p => p.level === 3 && p.x0 < c.cx + 10 && p.x1 > c.cx - 10), "the Vault's walk to the wooden door (|x| < 10) has a prop in it")
ok(!props.some(p => p.level === 0 && dist(p, c.centre.x, c.centre.z) < 12), 'a prop on the centre plaza')

// ── on the surface: no prop overhangs an edge or an opening (corners + centre each over its own level's floor/deck) ──
{
  let off = 0
  for (const p of props) {
    const g = c.parts.filter(q => q.level === p.level && (q.kind === 'floor' || q.kind === 'deck'))
    for (const [x, z] of [[p.x0, p.z0], [p.x1, p.z0], [p.x0, p.z1], [p.x1, p.z1], [(p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2]]) if (!g.some(q => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1)) { off++; break }
  }
  ok(off === 0, `${off} props overhang an edge or an opening`)
  ok(props.every(p => p.y0 >= c.floors[p.level].y - CRUCIBLE.FLOOR_H * 0 - 0.3 && p.y1 <= c.floors[p.level].y + 9), 'a prop leaves its floor (sunk, or taller than 9 m)')
}

// ── ★ REACHABILITY: the dressing seals no pocket, and every cluster can be stood behind ──
function reach(g: WalkGrid, from: { x: number; z: number }): Uint8Array {
  const seen = new Uint8Array(g.nx * g.nz), q: number[] = []
  // the nearest free cell to `from`
  let s = -1, best = Infinity
  for (let k = 0; k < g.nx * g.nz; k++) if (!g.blocked[k]) { const x = g.x0 + (k % g.nx) + 0.5, z = g.z0 + Math.floor(k / g.nx) + 0.5, d = Math.hypot(x - from.x, z - from.z); if (d < best) { best = d; s = k } }
  if (s < 0) return seen
  seen[s] = 1; q.push(s)
  for (let h = 0; h < q.length; h++) {
    const k = q[h], i = k % g.nx
    for (const m of [i > 0 ? k - 1 : -1, i < g.nx - 1 ? k + 1 : -1, k - g.nx, k + g.nx]) if (m >= 0 && m < seen.length && !seen[m] && !g.blocked[m]) { seen[m] = 1; q.push(m) }
  }
  return seen
}
const startOf = (t: Crucible, level: number) => level === 0 ? t.pads[0] : t.stairs.find(s => s.level === level - 1)!.top
const pocket = (t: Crucible, level: number) => { const g = walkGrid(t, level), r = reach(g, startOf(t, level)); let free = 0, lost = 0; for (let k = 0; k < r.length; k++) if (!g.blocked[k]) { free++; if (!r[k]) lost++ } return { g, r, frac: lost / free } }
for (let level = 0; level < 4; level++) {
  const a = pocket(bare, level), b = pocket(c, level)
  ok(b.frac <= a.frac + 0.002, `floor ${level}: the dressing sealed pockets (${(100 * b.frac).toFixed(2)}% of free floor unreachable, bare ${(100 * a.frac).toFixed(2)}%)`)
  // every cluster on this floor has a reachable free cell within 3 m of it: cover you can actually get behind
  const behind = (p: DressCluster, w: { g: WalkGrid; r: Uint8Array }) => { for (let z = Math.floor(p.z0 - 3 - w.g.z0); z <= Math.ceil(p.z1 + 3 - w.g.z0); z++) for (let x = Math.floor(p.x0 - 3 - w.g.x0); x <= Math.ceil(p.x1 + 3 - w.g.x0); x++) { if (x < 0 || z < 0 || x >= w.g.nx || z >= w.g.nz) continue; if (w.r[x + z * w.g.nx]) return true } return false }
  // (a room the BARE map already seals is the design's, not the dressing's: the Vault's pedestal room behind the sealed wooden door)
  const lone = c.props.filter(p => p.level === level && !behind(p, b) && behind(p, a))
  if (level === 3) ok(c.props.some(p => p.level === 3 && behind(p, b)), 'the Vault: no prop in the antechamber you can reach')
  ok(lone.length === 0, `floor ${level}: ${lone.length} clusters nobody can reach (${lone.slice(0, 3).map(p => `${p.set}@${(p.x - c.cx).toFixed(0)},${(p.z - c.cz).toFixed(0)}`).join(' ')})`)
}
// every pad still climbs City -> Dawn -> Throne -> the Vault's door over the dressed map (this seed + two more)
for (const t of [c, buildCrucible('a', AT), buildCrucible('b', AT)]) {
  const gs = [0, 1, 2, 3].map(l => walkGrid(t, l))
  ok(t.pads.every(p => !!climbRoute(t, gs, p)), `seed ${t.seed}: a pad cannot climb the dressed map`)
}

// ── ★ COLLISION: the walker's solids see the props, and the real walker stops at a fallen lintel ──
for (const set of ['crates', 'lintel', 'column', 'vat', 'stall'] as const) {
  const k = c.props.find(p => p.set === set && p.level === 0)
  ok(!!k, `no ${set} on the City`)
  if (!k) continue
  const y = c.floors[0].y + 0.5
  ok(c.solids(k.x0, y, k.z0, k.x1, y + 0.1, k.z1).some(p => isDress(p.kind)) && !bare.solids(k.x0, y, k.z0, k.x1, y + 0.1, k.z1).length, `${set}: the walker's solids do not see it`)
}
{
  const L = c.props.find(p => p.set === 'lintel' && p.level === 0)!
  const base = () => -1e3, ground = crucibleGround(c, base)
  const world = terrainWorld(withCrucible({ ground: base, solids: () => [], water: () => [] } as Shape, c))
  const sx = L.x1 + 2.5, s = createLoco(sx, ground(sx, L.z), L.z)
  for (let i = 0; i < 300; i++) tickLocomotion(s, { mvX: -1, mvZ: 0, fwdX: -1, fwdZ: 0, rightX: 0, rightZ: -1, jumpKey: false, crouchKey: false, dt: 1 / 60 }, world)
  ok(s.px > L.x - 0.3 && Math.abs(s.py - c.floors[0].y) < 0.2, `the walker went through a fallen lintel (x ${s.px.toFixed(2)}, the lintel's middle ${L.x.toFixed(2)}, y ${s.py.toFixed(2)})`)
  // control: the same walk on the bare map runs straight through that spot
  const w0 = terrainWorld(withCrucible({ ground: base, solids: () => [], water: () => [] } as Shape, bare)), s0 = createLoco(sx, ground(sx, L.z), L.z)
  for (let i = 0; i < 300; i++) tickLocomotion(s0, { mvX: -1, mvZ: 0, fwdX: -1, fwdZ: 0, rightX: 0, rightZ: -1, jumpKey: false, crouchKey: false, dt: 1 / 60 }, w0)
  ok(s0.px < L.x - 1, `control: on the bare map the walker did not pass the lintel's spot (${s0.px.toFixed(2)})`)
}

// ── frame cost: still one instanced mesh (crucible-view), so the cost is parts; under a budget ──
ok(c.parts.length <= 4600, `the dressed map is ${c.parts.length} parts (budget 4600; s9 was ${bare.parts.length})`)
console.log(`  parts s9 ${bare.parts.length} -> s10 ${c.parts.length} (+${c.parts.length - bare.parts.length}), clusters ${c.props.length}: ` + MIN.map(([z]) => `${z} ${per(z).length}`).join(', '))

console.log(`crucible-dress: ${pass} passed, ${fails.length} failed`)
for (const f of fails.slice(0, 30)) console.log('  FAIL ' + f)
process.exit(fails.length ? 1 : 0)
