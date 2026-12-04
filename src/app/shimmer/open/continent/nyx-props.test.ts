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
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../region'
import { footWorld, tickFoot, stepOut } from '../on-foot'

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
ok(!paletteOf('nyx').some(s => s.group === 'Nodes' || s.group === 'Rooms' || s.floats || (s.only && s.only !== 'nyx')), 'the Nyx kit: no nodes, rooms, floating pieces or garden decor')
// M335: plus Nyx's own pieces (only: 'nyx', the cash register)
ok(paletteOf('nyx').filter(s => s.only !== 'nyx').length === paletteOf('wilds').length - 1 && paletteOf('nyx').some(s => s.only === 'nyx'), `the Nyx kit = the Wilds' kit minus its node, plus Nyx's own (${paletteOf('nyx').length} vs ${paletteOf('wilds').length})`)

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

// ── the walker, on the REAL continent (on-foot.ts footWorld + tickFoot, as the page's Driver): the solid pieces hold it ──
{ const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
  const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
  const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
  const sx = 455, sz = -293   // open, dry, gentle ground east of Rune Hold (m330-nyx-props-check's spot)
  const placed = sceneryPlaced(nyxTestPropsAt(sx, sz), (x, z) => R.groundAt(x, z)), boxes = sceneryBoxes(placed)
  const rock = boxes[0], chest = boxes[1]
  const walk = (bx: typeof boxes, zOff: number) => {
    const fw = footWorld(R, null, bx), x = sx - 12, z = sz + zOff, s = stepOut({ x, y: R.groundAt(x, z) + 0.05, z }, { vx: 0, vz: 0 })
    let topY = -Infinity
    for (let i = 0; i < 400; i++) { tickFoot(fw, R, s, { mvX: 1, mvZ: 0, fwdX: 1, fwdZ: 0, rightX: 0, rightZ: -1, jumpKey: false, crouchKey: false, dt: 1 / 60 } as never); if (s.px > rock.x0 && s.px < rock.x1) topY = Math.max(topY, s.py) }
    return { x: s.px, topY } }
  const free = walk([], -3), held = walk(boxes, -3), beside = walk(boxes, -11)
  ok(free.x > chest.x1 + 5 && free.topY < rock.y1 - 0.5, `no pieces: the walk goes straight on, on the ground (x ${free.x.toFixed(1)}, ${free.topY.toFixed(2)} at the rock)`)
  ok(held.topY > rock.y1 - 0.05, `the rock is solid: the walker climbs onto its top, never through it (${held.topY.toFixed(2)} vs top ${rock.y1.toFixed(2)})`)
  ok(held.x < chest.x0 && held.x > chest.x0 - 0.6, `the chest stops it at its face (x ${held.x.toFixed(2)}, face ${chest.x0.toFixed(2)})`)
  ok(beside.x > chest.x1 + 5, `8 m north of the row nothing stops it (x ${beside.x.toFixed(1)})`) }

// ── the dev-server test hook (a local check stands these; never in a production build) ──
{ const t = nyxTestPropsAt(100, -50)
  ok(t.length === NYX_TEST_KINDS.length && t.every(p => cleanProp(p) !== null && placeableOn('nyx', p.k)), 'the test pieces are real, placeable Nyx pieces')
  ok(t.some(p => isSolid(p)) && t.some(p => p.k === 'tree:grove'), 'the test set has a solid piece and a model piece') }

// ── the page: mounted once, boxes to the Driver (source pins: a refactor that drops either fails here) ──
{ const src = readFileSync(new URL('./page.tsx', import.meta.url), 'utf8')
  ok(/setNyxProps\(props\)/.test(src), 'the page keeps the layer\'s props')
  ok(/<SceneryView items=\{nyxScenery\}/.test(src), 'the page draws them (SceneryView)')
  ok(/nyxBoxes = useMemo\(\(\) => \[\.\.\.zonePartBoxes\(nyxParts\), \.\.\.sceneryBoxes\(nyxScenery\)\]/.test(src) && /driverBoxes = useMemo\(\(\) => \(course && spine\?\.act === 1 \? \[\.\.\.nyxBoxes, \.\.\.courseBoxes\(course, courseGround\)\] : nyxBoxes\)/.test(src) && /zoneBoxes=\{driverBoxes\}/.test(src), 'the solid ones go to the Driver with the zones\' boxes (M402 s1 bdfa85a2: + the act-1 course boxes, nyxBoxes in both branches)')
  ok(!/nyxClearOn\(\)[^\n]*nyxScenery|nyxScenery[^\n]*nyxClearOn\(\)/.test(src), 'shown with and without ?nyxclear=1 (no flag gate)') }
{ const ed = readFileSync(new URL('../../dev/editors/TerrainEditor.tsx', import.meta.url), 'utf8')
  ok(/const canPlace = solo \|\| map === 'wilds' \|\| nyx\b/.test(ed) && /nyx \? 'nyx' : 'wilds'/.test(ed), 'the World Builder offers Place on Nyx, with the Nyx kit') }

console.log(fails ? `\n${fails} FAILED` : '\nall pass'); process.exit(fails ? 1 : 0)
