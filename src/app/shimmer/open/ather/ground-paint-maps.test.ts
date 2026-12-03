// M367 s2: npx tsx src/app/shimmer/open/ather/ground-paint-maps.test.ts
// The Paint brush on EVERY World Builder map whose ground is the comic ground (the Wilds, Ather v2, Moonwell Glade, Nyx, the Home
// Green), never the Dash floor (its own sand mesh); each map's published layer carries its own `gpaint` to the game.
import { readFileSync } from 'node:fs'
import { toolUsable, paintOn, type MapKind } from '../../dev/editors/builder-layout'
import { parseGladeLayer, gladeLayerEmpty } from './glade-layer'
import { greenPublishedPaint, greenPublishedProps, GREEN_TILE_CENTER, GREEN_SIZE } from '../../world/green-builder'
import { nyxLayerPaint } from '../continent/nyx-layer'
import { cleanLayer, layerSize } from '../../world/builder'
import { paintGround, gpKey, gpCell, terrainOf, pathOf } from './ground-paint'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

const wilds: MapKind = { green: false, solo: false, nyx: false, dash: false }
const nyx: MapKind = { green: false, solo: false, nyx: true, dash: false }
const glade: MapKind = { green: false, solo: true, nyx: false, dash: false }
const dash: MapKind = { green: false, solo: true, nyx: false, dash: true }
const green: MapKind = { green: true, solo: true, nyx: false, dash: false }
for (const [n, m] of [['the Wilds', wilds], ['Nyx', nyx], ['Moonwell Glade', glade], ['the Home Green', green]] as const) ok(paintOn(m) && toolUsable('paint', m), `Paint works on ${n}`)
ok(!paintOn(dash) && !toolUsable('paint', dash), 'Paint is off on the Dash course (its floor is not the comic ground)')
ok(!toolUsable('raise', green) && !toolUsable('water', green) && toolUsable('paint', green), 'the Green still sculpts nothing: Paint is its only ground tool')

// the Glade: its layer's paint goes to the game, a layer without paint has no key
const gp = paintGround(undefined, -212, 212, 6, 'terrain', 6)
const gpp = paintGround(gp, -200, 212, 4, 'path', 1)
const G = parseGladeLayer({ v: 1, tiles: {}, gpaint: gpp })
ok(!!G.gpaint && Object.keys(G.gpaint).length === Object.keys(gpp).length, `the Glade layer carries its paint (${Object.keys(gpp).length} cells)`)
ok(!!G.gpaint && Object.entries(gpp).every(([k, v]) => G.gpaint![k] === v), 'the Glade paint arrives cell for cell (terrain + path bits)')
ok(!('gpaint' in parseGladeLayer({ v: 1, tiles: {} })) && !gladeLayerEmpty(G), 'no paint = no key; a layer with only paint is not empty')
ok(!('gpaint' in parseGladeLayer({ v: 1, tiles: {}, gpaint: { '1_1': 999, x: 3 } })), 'junk paint is dropped')

// the Green: only the cells on its tile go out
const gx = GREEN_TILE_CENTER.x, gz = GREEN_TILE_CENTER.z, half = GREEN_SIZE / 2
const onTile = paintGround(undefined, gx, gz, 6, 'terrain', 2)
const far = { [gpKey(gpCell(gx + half + 20), gpCell(gz))]: 3, [gpKey(gpCell(gx), gpCell(gz - half - 20))]: 16 }
const edge = { [gpKey(gpCell(gx + half - 1), gpCell(gz))]: 4 }
const GP = greenPublishedPaint({ v: 1, props: [], gpaint: { ...onTile, ...far, ...edge, bad: 1, '2_2': 300 } })
ok(Object.keys(onTile).every(k => GP[k] === onTile[k]), `the Green's own cells go out (${Object.keys(onTile).length})`)
ok(Object.keys(far).every(k => !(k in GP)), 'a cell off the Green tile is not sent')
ok(Object.keys(edge).every(k => GP[k] === 4), 'a cell just inside the tile edge is sent')
ok(!('bad' in GP) && !('2_2' in GP), 'junk is dropped')
ok(Object.keys(greenPublishedPaint({ v: 1 })).length === 0 && Object.keys(greenPublishedPaint(null)).length === 0, 'nothing published = no paint')
ok(greenPublishedProps({ v: 1, gpaint: onTile }).length === 0, 'paint is not scenery: the props stay as they were')

// Nyx: the continent's paint, null when none
const NP = nyxLayerPaint({ v: 1, tiles: {}, gpaint: { '100_-40': 17 } })
ok(!!NP && NP['100_-40'] === 17 && terrainOf(17) === 1 && pathOf(17) === 1, 'Nyx carries its paint (terrain + path in one cell)')
ok(nyxLayerPaint({ v: 1, tiles: {} }) === null && nyxLayerPaint('junk') === null, 'Nyx with no paint = null')

// the draft / publish store is map-agnostic: a Glade-shaped and a Green-shaped layer keep their paint through cleanLayer
for (const [n, raw] of [['glade', { v: 1, tiles: { glade: { '5': 3 } }, water: {}, falls: {}, gpaint: gpp }], ['green', { v: 1, tiles: {}, water: {}, falls: {}, props: [], gpaint: onTile }]] as const) {
  const L = cleanLayer(raw)
  ok(!!L.gpaint && Object.keys(L.gpaint).length === Object.keys(raw.gpaint).length && (layerSize(L) as { gpaint?: number }).gpaint === Object.keys(raw.gpaint).length, `cleanLayer keeps the ${n} paint (Save / Publish carry it)`)
}

// the wiring
const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
const ed = src('../../dev/editors/TerrainEditor.tsx'), page = src('./page.tsx'), cont = src('../continent/page.tsx'), route = src('../green-edits/route.ts')
ok(!/brush === 'paint' && !solo && !nyx/.test(ed) && /brush === 'paint' && canPaint && /.test(ed), 'the editor shows the Paint panel on every paint map (not only the Wilds)')
ok(/const canPaint = paintOn\(/.test(ed) && (ed.match(/!canPaint/g) ?? []).length >= 2 && /gpaint=\{canPaint && /.test(ed), 'the stroke, the scripted stroke and Fly all ask canPaint')
ok(/brush !== 'place' && opts\.current\.brush !== 'paint'\) return/.test(ed), 'a Paint stroke on the Green is not refused as a sculpt')
ok(/zone\.kind === 'plot'\) \{ setGroundPaint\(greenLayer\.gpaint\)/.test(page) && /zone\.kind === 'glade'\) \{ setGroundPaint\(gladeLayer\.gpaint\)/.test(page) && /setGroundPaint\(groundPaintLive\(\)\)/.test(page), 'the game: home wears the Green paint, the Glade its paint, the Wilds the live Wilds paint')
ok((page.match(/setGroundPaint\(/g) ?? []).length === 3, 'the game sets the paint only in the zone effect')
ok(/setGroundPaint\(gpaint\)/.test(cont), 'the continent hands its paint to the ground')
ok(/greenPublishedPaint\(j\)/.test(route) && /\{ gpaint \}/.test(route), 'GET green-edits sends the Green paint')

console.log(fails ? `\n${fails} FAILED` : '\nall pass')
process.exit(fails ? 1 : 0)
