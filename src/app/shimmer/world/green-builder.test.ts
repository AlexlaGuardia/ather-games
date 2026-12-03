// BETA M272 s1b: the home Green as a World Builder map (green-builder.ts). npx tsx src/app/shimmer/world/green-builder.test.ts
import { readFileSync } from 'fs'
import { GREEN_N, GREEN_SIZE, GREEN_TILE_CENTER, GREEN_KEEP_OUTS, sampleGreenBase, greenGround, greenKeepOut, greenRefusal, greenPublishedProps, onGreenTile } from './green-builder'
import { BUILDER_MAPS } from './builder'
import { paletteOf, SCENERY_MAPS } from '../open/ather/scenery'
import { GATE, CHORDSTONE, GREEN_LAMPS, HOME_LANDING } from '../open/ather/plot'
import { FREE_SPOTS } from '../open/ather/green-landing'

let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

// 1. a builder map, its tile centred on the gate, all of it ground
ok((BUILDER_MAPS as readonly string[]).includes('green') && (SCENERY_MAPS as readonly string[]).includes('green'), "'green' is a builder map and a scenery map")
ok(GREEN_TILE_CENTER.x === GATE.x && GREEN_TILE_CENTER.z === GATE.z && GREEN_SIZE === 128, `the tile: ${GREEN_SIZE} m round the gate`)
const B = sampleGreenBase()
ok(B.h.length === GREEN_N * GREEN_N && B.voidV.every(v => v === 0), 'every vertex of the Green tile is ground (no void)')
{ const g = greenGround(GATE.x + 10, GATE.z - 10); ok(Number.isFinite(g) && Math.abs(g - 2) < 1.5, `the Green's ground sits at the square's level (${g.toFixed(2)} m)`) }

// 2. the kit: the Wilds' plain scenery + Pearlwood; no Mirebough, no nodes, no rooms, nothing that floats
const kit = paletteOf('green'), ks = new Set(kit.map(k => k.k)), wilds = new Set(paletteOf('wilds').map(k => k.k))
ok(ks.has('decor:pearlwood') && !ks.has('decor:mirebough'), 'the Green kit lists Pearlwood, not Mirebough')
ok(!kit.some(k => k.group === 'Nodes' || k.group === 'Rooms' || k.floats), 'no node, room or floating piece on the Green')
ok(kit.length > 40 && [...wilds].every(k => ks.has(k) || k.startsWith('node:')), `the Wilds' plain kit is on the Green too (${kit.length} kinds)`)
ok(!wilds.has('decor:pearlwood') && !new Set(paletteOf('glade').map(k => k.k)).has('decor:pearlwood'), 'Pearlwood stays off the Wilds + Glade kits')

// 3. the keep-outs: gate, Chordstone, every lamp, every landing spot
const tree = (x: number, z: number, s = 1) => ({ k: 'decor:pearlwood', x, z, s })
ok(greenKeepOut(tree(GATE.x, GATE.z)) === 'the gate', 'a Pearlwood on the gate is refused')
ok(greenKeepOut(tree(CHORDSTONE.x, CHORDSTONE.z)) !== null, 'on the Chordstone: refused')
ok(GREEN_LAMPS.every(l => greenKeepOut(tree(l.x, l.z)) !== null), 'on any lamp: refused')
ok(greenKeepOut(tree(HOME_LANDING.x, HOME_LANDING.z)) !== null && FREE_SPOTS.every(f => greenKeepOut(tree(f.x, f.z)) !== null), 'on any landing spot (home + the free four): refused')
ok(GREEN_KEEP_OUTS.length >= 1 + 2 + 1 + 4 + 8, `${GREEN_KEEP_OUTS.length} keep-outs (gate + trunks + stone + 4 lamps + 8 landings)`)
// a crown counts: a tree whose middle is clear but whose canopy reaches the stone is refused; the same spot clears for a small rock
{ const dx = CHORDSTONE.x - GATE.x, dz = CHORDSTONE.z - GATE.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L
  const at = (d: number) => ({ x: CHORDSTONE.x + ux * d, z: CHORDSTONE.z + uz * d })
  const p = at(2.6); ok(greenKeepOut(tree(p.x, p.z)) !== null, "a Pearlwood 2.6 m off the Chordstone: its crown reaches it, refused")
  const L0 = GREEN_LAMPS[0], ox = L0.x - GATE.x, oz = L0.z - GATE.z, ol = Math.hypot(ox, oz), o = { x: L0.x + ox / ol * 1.5, z: L0.z + oz / ol * 1.5 }
  ok(greenKeepOut(tree(o.x, o.z)) === 'a lamp' && greenKeepOut(tree(o.x, o.z, 0.3)) === null, 'judged by its own size: 1.5 m out past a lamp a full Pearlwood is refused, one at 0.3 scale clears') }
// a clear spot well out on the Green takes both
const clear = { x: GATE.x + 20, z: GATE.z + 20 }
ok(greenKeepOut(tree(clear.x, clear.z)) === null && onGreenTile(tree(clear.x, clear.z)), 'a Pearlwood 28 m out on the Green: clear')
ok(greenRefusal(tree(GATE.x + 70, GATE.z)) === 'Pearlwood: off the Green' && greenRefusal(tree(GATE.x, GATE.z)) === 'Pearlwood: too close to the gate', 'the refusal lines name why')

// 4. the published read: junk, a Glade-only kind, a piece on a keep-out and one off the tile are dropped; the good ones kept
const rock = kit.find(k => k.group !== 'Trees' && k.solid)!.k
const raw = { props: [
  { id: 'p1', k: 'decor:pearlwood', x: clear.x, z: clear.z, q: 0, s: 1 },
  { id: 'p2', k: rock, x: clear.x - 8, z: clear.z, q: 0, s: 1 },
  { id: 'p3', k: 'decor:mirebough', x: clear.x + 8, z: clear.z, q: 0, s: 1 },
  { id: 'p4', k: 'decor:pearlwood', x: GATE.x, z: GATE.z, q: 0, s: 1 },
  { id: 'p5', k: 'decor:pearlwood', x: GATE.x + 300, z: GATE.z, q: 0, s: 1 },
  { id: 'p6', k: 'nope', x: clear.x, z: clear.z - 8, q: 0, s: 1 },
] }
ok(greenPublishedProps(raw).map(p => p.id).join() === 'p1,p2', `the published Green keeps p1 (Pearlwood) + p2 (${rock}), drops Mirebough, the gate's, the far one, junk`)
ok(greenPublishedProps(null).length === 0 && greenPublishedProps({ v: 1 }).length === 0, 'nothing published = the bare Green')

// 5. wiring: the route, the store, the editor, the game
const rd = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
ok(/greenPublishedProps/.test(rd('../open/green-edits/route.ts')) && /green: join\(ROOT, 'src\/app\/shimmer\/world\/green-edits\.json'\)/.test(rd('../save-builder/route.ts')), 'GET /shimmer/open/green-edits serves the cleaned pieces of the live layer the store publishes')
const ed = rd('../dev/editors/TerrainEditor.tsx')
ok(/setMap\(isBuilderMap\(q\) \? q : /.test(ed), "editor: ?map=green opens the Green (was falling back to the Wilds)")
ok(/green \? 'green' : (nyx \? 'nyx' : )?'wilds', green \? greenRefusal : (nyx \? nyxRefusal : )?undefined\)/.test(ed) && /if \(green && opts\.current\.brush !== 'place' && opts\.current\.brush !== 'paint'\) return/.test(ed), 'editor: the Green palette + its refusal; no sculpt on the Green (M367 s2: Place + Paint only)')
const page = rd('../open/ather/page.tsx')
ok(/useGreenLayer\(zone\.kind === 'plot'\)/.test(page) && /sceneryBoxes\(greenScenery\)/.test(page) && /zone\.kind === 'plot' && greenScenery\.length > 0 && <SceneryView items=\{greenScenery\} \/>/.test(page), 'page: home draws the Green pieces and the walker is blocked by the solid ones')

console.log(fails ? `\n${fails} FAILED` : '\nall pass'); process.exit(fails ? 1 : 0)
