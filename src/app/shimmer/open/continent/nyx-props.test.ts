// M330 PLACE MODE ON NYX: the World Builder's placed scenery on the continent. The store keeps a piece's optional `role` (unread
// today: the next row's props-as-POI), Nyx takes the Wilds' plain scenery and no node, the published layer's props are read the
// builder's way, they stand on the region's ground, and the solid ones become the walker's boxes. The page (continent/page.tsx)
// draws them with SceneryView and hands the boxes to the Driver with the zones'.
//   npx tsx src/app/shimmer/open/continent/nyx-props.test.ts
import { readFileSync } from 'node:fs'
import { cleanProp, cleanProps, propsCanon, type Prop } from '../../world/builder-props'
import { cleanLayer } from '../../world/builder'
import { placeableOn, paletteOf, sceneryPlaced, sceneryBoxes, SCENERY_MAPS, isSolid } from '../ather/scenery'
import { nyxLayerProps, nyxTestPropsAt, NYX_TEST_KINDS } from './nyx-layer'

let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
function P(id: string, k: string, o: Partial<Prop> = {}): Prop { return { id, k, x: 10, z: 20, q: 0, s: 1, ...o } }

// ── the role: optional, kept, never invented ──
{ const c = cleanProp({ ...P('p1', 'prop:chest'), role: 'shop' }); ok(c?.role === 'shop', `a plain piece keeps its role (${c?.role})`) }
{ const c = cleanProp(P('p1', 'prop:chest')); ok(!!c && !('role' in c), 'no role in = no role out (a layer without one stays byte-identical)') }
for (const bad of ['', 'Shop', 'a', 'shop!', 'x'.repeat(30), 7]) { const c = cleanProp({ ...P('p1', 'prop:chest'), role: bad }); ok(!!c && !('role' in c), `a junk role is dropped, the piece kept (${JSON.stringify(bad)})`) }
{ const c = cleanProp({ ...P('s1', 'filler:grass-tall'), role: 'shop' }); ok(!!c && !('role' in c), 'a scattered piece never carries a role') }
ok(JSON.stringify(propsCanon([P('p1', 'prop:chest', { role: 'shop' })])) !== JSON.stringify(propsCanon([P('p1', 'prop:chest')])), 'a role change is a layer change (sameLayer sees it)')
{ const L = cleanLayer({ v: 1, tiles: {}, water: {}, falls: {}, props: [{ ...P('p1', 'prop:chest'), role: 'station' }] }); ok(L.props?.[0]?.role === 'station', 'the builder layer (draft / publish) carries the role through') }

// ── Nyx's palette: the Wilds' plain scenery, no node, no room, nothing that floats ──
ok((SCENERY_MAPS as readonly string[]).includes('nyx'), "'nyx' is a scenery map")
ok(placeableOn('nyx', 'filler:rock-large') && placeableOn('nyx', 'prop:chest') && placeableOn('nyx', 'tree:grove') && placeableOn('nyx', 'filler:fence'), 'Nyx takes rocks, props, trees, fences')
ok(!placeableOn('nyx', 'node:tensacia') && placeableOn('wilds', 'node:tensacia'), 'no node on Nyx (the Wilds keep their Tensacia node)')
ok(!paletteOf('nyx').some(s => s.group === 'Nodes' || s.group === 'Rooms' || s.floats || s.only), 'the Nyx kit: no nodes, rooms, floating pieces or garden decor')
ok(paletteOf('nyx').length === paletteOf('wilds').length - 1, `the Nyx kit = the Wilds' kit minus its node (${paletteOf('nyx').length} vs ${paletteOf('wilds').length})`)

// ── the published layer's props, the game's way ──
{ const raw = { v: 1, tiles: {}, props: [P('p1', 'filler:rock-large'), P('p2', 'node:tensacia'), P('p3', 'room:cooking'), { id: 'p4', k: 'BAD' }, P('p5', 'prop:chest', { role: 'shop' }), P('p1', 'prop:chest')] }
  const got = nyxLayerProps(raw)
  ok(got.map(p => p.id).join() === 'p1,p5', `junk, a node, a room and a repeated id are not drawn (${got.map(p => p.id).join()})`)
  ok(got[1].role === 'shop', 'the role rides along to the game (unread)') }
ok(nyxLayerProps(null).length === 0 && nyxLayerProps({ v: 1 }).length === 0, 'no layer / no props = nothing')
{ const live = JSON.parse(readFileSync(new URL('../../world/nyx-edits.json', import.meta.url), 'utf8'))
  ok(nyxLayerProps(live).length === cleanProps(live).length, `the live Nyx layer reads cleanly (${nyxLayerProps(live).length} props)`) }

// ── standing + blocking ──
{ const ground = (x: number, z: number) => (x > 1000 ? NaN : 5 + x * 0.1 + z * 0)
  const ps = [P('p1', 'filler:rock-large', { x: 0, z: 0 }), P('p2', 'filler:grass-tall', { x: 3, z: 0 }), P('p3', 'prop:chest', { x: 2000, z: 0 }), P('p4', 'filler:rock-large', { x: 6, z: 0, solid: false })]
  const placed = sceneryPlaced(ps, ground)
  ok(placed.length === 3 && Math.abs(placed[0].y - 5) < 1e-9 && Math.abs(placed[1].y - 5.3) < 1e-9, `pieces stand on the region's ground; off the land not drawn (${placed.map(p => `${p.id}@${p.y.toFixed(2)}`).join(' ')})`)
  const boxes = sceneryBoxes(placed)
  ok(boxes.length === 1 && boxes[0].x0 < 0 && boxes[0].x1 > 0 && boxes[0].y1 > 5 + 1, `only the solid rock blocks (grass never, the owner's toggle off wins): ${boxes.length} box`) }

// ── the dev-server test hook (a local check stands these; never in a production build) ──
{ const t = nyxTestPropsAt(100, -50)
  ok(t.length === NYX_TEST_KINDS.length && t.every(p => cleanProp(p) !== null && placeableOn('nyx', p.k)), 'the test pieces are real, placeable Nyx pieces')
  ok(t.some(p => isSolid(p)) && t.some(p => p.k === 'tree:grove'), 'the test set has a solid piece and a model piece') }

// ── the page: mounted once, boxes to the Driver (source pins: a refactor that drops either fails here) ──
{ const src = readFileSync(new URL('./page.tsx', import.meta.url), 'utf8')
  ok(/setNyxProps\(props\)/.test(src), 'the page keeps the layer\'s props')
  ok(/<SceneryView items=\{nyxScenery\}/.test(src), 'the page draws them (SceneryView)')
  ok(/nyxBoxes = useMemo\(\(\) => \[\.\.\.zonePartBoxes\(nyxParts\), \.\.\.sceneryBoxes\(nyxScenery\)\]/.test(src) && /zoneBoxes=\{nyxBoxes\}/.test(src), 'the solid ones go to the Driver with the zones\' boxes')
  ok(!/nyxClearOn\(\)[^\n]*nyxScenery|nyxScenery[^\n]*nyxClearOn\(\)/.test(src), 'shown with and without ?nyxclear=1 (no flag gate)') }
{ const ed = readFileSync(new URL('../../dev/editors/TerrainEditor.tsx', import.meta.url), 'utf8')
  ok(/const canPlace = solo \|\| map === 'wilds' \|\| nyx\b/.test(ed) && /nyx \? 'nyx' : 'wilds'/.test(ed), 'the World Builder offers Place on Nyx, with the Nyx kit') }

console.log(fails ? `\n${fails} FAILED` : '\nall pass'); process.exit(fails ? 1 : 0)
