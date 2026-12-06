// M367 s1: npx tsx src/app/shimmer/open/ather/ground-paint.test.ts
import { paintGround, paintStroke, gpPick, GP_GLSL, cleanGroundPaint, groundPaintTexture, terrainOf, pathOf, terrainLayer, isGpCode, gpKey, GP_CELL, GP_TERRAIN, type GroundPaint } from './ground-paint'
import { gpCell, gpTexScale, GP_TEX_MAX, GP_TEX_TEXELS } from './ground-paint'
import { mergeEdits, type Edits } from './wilds-edits'
import { readFileSync } from 'node:fs'
import { cleanLayer, sameLayer, layerSize } from '../../world/builder'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

// a terrain dab: every cell in the circle takes the code, only terrain bits
const t1 = paintGround(undefined, 10, 10, 4, 'terrain', 6)
const n1 = Object.keys(t1).length
ok(n1 >= 9 && n1 <= 16, `terrain dab r4 at 2 m cells: ${n1} cells (pi*4^2/4 ~ 12.6)`)
ok(Object.values(t1).every(v => terrainOf(v) === 6 && pathOf(v) === 0), 'terrain dab writes terrain=6 (sand), path untouched (0)')
ok(t1[gpKey(4, 4)] === 6 && !(gpKey(0, 0) in t1), 'the centre cell is painted, a far cell is not')

// the store, as the editor holds it (mergeEdits: 0 = remove)
const store: Edits = {}
mergeEdits(store, { 'gpaint/': t1 })
const S = () => store['gpaint/'] as GroundPaint
// paths over it: terrain bits survive, path bits set
const p1 = paintGround(S(), 10, 10, 2, 'path', 1)
ok(Object.keys(p1).length > 0 && Object.values(p1).every(v => pathOf(v) === 1), 'path dab writes path=1')
mergeEdits(store, { 'gpaint/': p1 })
const both = S()[gpKey(4, 4)]
ok(terrainOf(both) === 6 && pathOf(both) === 1, `Paths mode never touches terrain: centre = terrain ${terrainOf(both)}, path ${pathOf(both)}`)
// terrain over a path: path bits survive
const t2 = paintGround(S(), 10, 10, 2, 'terrain', 7)
mergeEdits(store, { 'gpaint/': t2 })
ok(terrainOf(S()[gpKey(4, 4)]) === 7 && pathOf(S()[gpKey(4, 4)]) === 1, 'Terrain mode never touches paths: re-paint terrain keeps the path')
// terrain eraser: path stays, the terrain-only cells vanish from the store
const e1 = paintGround(S(), 10, 10, 6, 'terrain', 0)
mergeEdits(store, { 'gpaint/': e1 })
ok(Object.values(S()).every(v => terrainOf(v) === 0 && pathOf(v) === 1), 'terrain eraser: only path cells remain, their path intact')
// path eraser: the store empties (procedural ground everywhere, byte-for-byte)
mergeEdits(store, { 'gpaint/': paintGround(S(), 10, 10, 6, 'path', 0) })
ok(!store['gpaint/'], 'path eraser after terrain eraser: the layer key is gone (procedural again)')
// a no-op dab reports nothing (no dirty, no undo step of nothing)
ok(Object.keys(paintGround(undefined, 10, 10, 4, 'terrain', 0)).length === 0, 'erasing nothing changes nothing')

// spray density: about that share of cells, deterministic with an injected rnd
let s = 1; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
const full = Object.keys(paintGround(undefined, 0, 0, 20, 'terrain', 2)).length
const spD = paintGround(undefined, 0, 0, 20, 'terrain', 2, 0.3, rnd), sp = Object.keys(spD).length
// M367 s3 (meaning changed: spray % = the soft rim, never holes): the solid core (R * (0.45 + 0.55 * 0.3) = 12.3 m) is EVERY cell
let coreN = 0, coreMiss = 0
for (let j = gpCell(-12); j <= gpCell(12); j++) for (let i = gpCell(-12); i <= gpCell(12); i++) if (Math.hypot((i + 0.5) * GP_CELL, (j + 0.5) * GP_CELL) <= 12) { coreN++; if (!(gpKey(i, j) in spD)) coreMiss++ }
ok(coreN > 100 && coreMiss === 0, `spray at 0.3: the core is solid (${coreN} cells, ${coreMiss} missing)`)
ok(sp < full && sp > coreN, `spray at 0.3: a feathered rim (${sp} cells: more than the core ${coreN}, fewer than the full disc ${full})`)
// M367 s3: a fast drag = ONE stroke (paintStroke sweeps a capsule), and the shader read (gpPick, GP_GLSL's twin) has no holes
const stroke = paintStroke(undefined, 0, 0, 40, 18, 3, 'terrain', 6)
const dots = { ...paintGround(undefined, 0, 0, 3, 'terrain', 6), ...paintGround(undefined, 40, 18, 3, 'terrain', 6) }
ok(Object.keys(stroke).length > Object.keys(dots).length * 4, `a 44 m drag between two ticks lays ${Object.keys(stroke).length} cells, not 2 dabs (${Object.keys(dots).length})`)
// a curved stroke the way the editor lays it: a dab every tick, each swept from the last
const curve: GroundPaint = {}, pts: [number, number][] = []
for (let k = 0; k <= 24; k++) { const a = k / 24 * Math.PI; pts.push([30 * Math.cos(a), 30 * Math.sin(a) * 0.6]) }
for (let k = 0; k < pts.length; k++) Object.assign(curve, paintStroke(curve, ...(pts[Math.max(0, k - 1)]), ...pts[k], 2.5, 'terrain', 6, 0.5, rnd))
const ct = groundPaintTexture(curve)!
let inN = 0, inHole = 0, outN = 0, outHit = 0, edgeOn = 0, edgeN = 0
const segD = (x: number, z: number) => { let d = 1e9; for (let k = 1; k < pts.length; k++) { const [ax, az] = pts[k - 1], [bx, bz] = pts[k], dx = bx - ax, dz = bz - az, h = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(x - ax - dx * h, z - az - dz * h)) } return d }
for (let z = -6; z <= 26; z += 0.13) for (let x = -36; x <= 36; x += 0.13) {
  const d = segD(x, z), [tc] = gpPick(ct, x, z)
  if (d < 0.6) { inN++; if (tc !== 6) inHole++ }
  else if (d > 6.5) { outN++; if (tc) outHit++ }
  else if (d > 1.8 && d < 4.5) { edgeN++; if (tc) edgeOn++ }
}
ok(inN > 3000 && inHole === 0, `a curved drag read like the shader: ${inN} samples down the stroke, ${inHole} holes`)
ok(outN > 3000 && outHit === 0, `nothing painted away from the stroke (${outHit} of ${outN})`)
ok(edgeOn > edgeN * 0.1 && edgeOn < edgeN * 0.9, `the rim is soft (a mix, not a hard square edge): ${edgeOn} of ${edgeN} rim samples painted`)
// a single 2 m cell never reads as a square: its painted footprint is round-ish (rounded corners: the cell corners stay bare)
const one = groundPaintTexture({ [gpKey(0, 0)]: 0x10 })!
let cornerOn = 0, mid = 0
for (const [x, z] of [[0.05, 0.05], [1.95, 0.05], [0.05, 1.95], [1.95, 1.95]]) if (gpPick(one, x, z)[1]) cornerOn++
for (let z = 0.8; z <= 1.2; z += 0.05) for (let x = 0.8; x <= 1.2; x += 0.05) if (gpPick(one, x, z)[1]) mid++
ok(cornerOn <= 1 && mid >= 60, `one path cell reads as a soft blob, not a square: centre ${mid}/81, corners ${cornerOn}/4`)
// ...and over 40 lone cells the square's CORNER zones (past 1 m from the centre, inside the cell) stay mostly bare: a nearest-texel
// read paints ~55% of them (a square), the soft read ~31% (a round blob)
let czN = 0, czOn = 0
for (let ci = 0; ci < 40; ci++) { const i = ci * 5, t1c = groundPaintTexture({ [gpKey(i, 3)]: 0x10 })!
  for (let z = 6; z < 8; z += 0.05) for (let x = i * 2; x < i * 2 + 2; x += 0.05) if (Math.hypot(x - i * 2 - 1, z - 7) > 1) { czN++; czOn += gpPick(t1c, x, z)[1] } }
ok(czOn / czN < 0.42, `lone cells read round, not square: ${(100 * czOn / czN).toFixed(0)}% of the corner zones painted (a square = ~55%)`)
// the twin is the shader: the GLSL carries the same constants + steps
ok(/vec2 gpPick\(sampler2D t, vec4 rect, vec2 wp\)/.test(GP_GLSL) && /texelFetch/.test(GP_GLSL) && /wv \* 0\.5/.test(GP_GLSL) && /\* 0\.5 \+ \(gpN\(wp \* 3\.7 \+ 11\.1\) - 0\.5\) \* 0\.3/.test(GP_GLSL), 'GP_GLSL = gpPick (texelFetch, warp 0.5, cut noise 0.5 + grain 0.3)')
// OLD DATA (s1/s2 layers, 2 m cells) still loads and reads the same cells
const OLD = { v: 1, tiles: {}, water: {}, falls: {}, gpaint: { '4_4': 6, '5_4': 6, '6_4': 0x16, '7_4': 0x10 } }
const oc = cleanGroundPaint(OLD), ot = groundPaintTexture(oc)!
ok(JSON.stringify(oc) === JSON.stringify(OLD.gpaint) && ot.cell === GP_CELL && GP_CELL === 2, 'an s1/s2 layer loads as it was saved (2 m cells, same keys)')
ok(gpPick(ot, 9, 9)[0] === 6 && gpPick(ot, 11, 9)[0] === 6 && gpPick(ot, 13, 9).join() === '6,1' && gpPick(ot, 15, 9)[1] === 1, 'old cells read at their centres: sand, sand, sand+path, path')

// codes clamp, clean drops junk
ok(Object.values(paintGround(undefined, 0, 0, 1, 'terrain', 99)).every(v => v === GP_TERRAIN.length), 'terrain code clamps to the last type')
ok(Object.values(paintGround(undefined, 0, 0, 1, 'path', 5)).every(v => pathOf(v) === 1), 'path code clamps to 1')
const c = cleanGroundPaint({ gpaint: { '1_2': 3, '3_4': 0x13, 'x_1': 2, '5_5': 0, '6_6': 9, '7_7': 0x23, '8_8': 1.5 } })
ok(JSON.stringify(c) === JSON.stringify({ '1_2': 3, '3_4': 0x13 }), `cleanGroundPaint keeps only valid cells: ${JSON.stringify(c)}`)
ok(Object.keys(cleanGroundPaint(null)).length === 0 && Object.keys(cleanGroundPaint({ gpaint: [1] })).length === 0, 'clean: junk = empty')
ok(isGpCode(0x17) && !isGpCode(0) && !isGpCode(0x08), 'isGpCode: terrain 7 + path ok, 0 / terrain 8 not')

// the ground layer each terrain code wears (GROUND: grass 0, loam 1, path 2, stone 3, sand 4, soil 5)
ok([1, 2, 3, 4, 5, 6, 7].map(terrainLayer).join() === '0,0,0,1,5,4,3' && terrainLayer(0) === -1, 'terrainLayer: bands = grass, loam, soil, sand, stone')

// the texture: bbox, R = terrain, G = path
const tex = groundPaintTexture({ '-2_3': 4, '1_5': 0x10, '0_4': 0x15 })!
ok(tex.w === 4 && tex.h === 3 && tex.x0 === -2 * GP_CELL && tex.z0 === 3 * GP_CELL, `texture box ${tex.w}x${tex.h} at (${tex.x0}, ${tex.z0})`)
const at = (i: number, j: number) => { const o = ((j - 3) * tex.w + (i + 2)) * 4; return [tex.data[o], tex.data[o + 1]] }
ok(at(-2, 3).join() === '4,0' && at(1, 5).join() === '0,1' && at(0, 4).join() === '5,1' && at(-1, 3).join() === '0,0', 'texel R = terrain, G = path, unpainted = 0')
ok(groundPaintTexture({}) === null, 'nothing painted = no texture')

// the comic GLSL reads the layer (ground-look.tsx): the terrain codes map to the same ground layers as terrainLayer
const src = readFileSync('src/app/shimmer/open/ather/ground-look.tsx', 'utf8')
const mix = src.slice(src.indexOf('const COMIC_MIX'), src.indexOf("].join('\\n')", src.indexOf('const COMIC_MIX')))
ok(/gpPick\(uGP, uGPRect, wp\)/.test(mix) && /uniform sampler2D uGP;/.test(src) && /GP_GLSL \+/.test(src), 'comic GLSL reads uGP through GP_GLSL (s3: the soft read, not a nearest texel)')
const fly = readFileSync('src/app/shimmer/dev/editors/BuilderFly.tsx', 'utf8')
ok(/gpPick\(uGP, uGPRect, vGPW\)/.test(fly) && /\+ GP_GLSL/.test(fly) && /onBeforeCompile=\{flyPaintPatch\}/.test(fly) && !/PlaneGeometry\(PAINT_CELL/.test(fly), 'the Fly view drapes the same read on the terrain (no flat quads)')
ok(/if \(pc > 0\) gpL = 2;/.test(mix), 'a painted path wears the path layer (2), over any terrain')
const glslMap = [4, 5, 6, 7].map(c => +(new RegExp(`tc == ${c}\\) gpL = (\\d)`).exec(mix)?.[1] ?? -9))
ok(glslMap.join() === [4, 5, 6, 7].map(terrainLayer).join(), `GLSL terrain codes 4..7 -> layers ${glslMap} = terrainLayer`)
ok(!/\bL\b(?! =)/.test(mix.slice(mix.indexOf("uMean[gpL]") + 10)), 'after the paint read the comic block uses gpL only')
ok(/setGroundPaint\(groundPaintLive\(\)\)/.test(readFileSync('src/app/shimmer/open/ather/page.tsx', 'utf8')), 'the game hands the live layer to the ground')

// the builder layer carries it (draft save / Publish): kept by cleanLayer, counted, and a change is a different layer
const LA = cleanLayer({ v: 1, tiles: {}, water: {}, falls: {}, gpaint: { '1_1': 2, '2_1': 0x10, 'junk': 3 } })
ok(JSON.stringify(LA.gpaint) === JSON.stringify({ '1_1': 2, '2_1': 16 }) && layerSize(LA).gpaint === 2, 'cleanLayer keeps gpaint (junk dropped), layerSize counts it')
ok(!sameLayer(LA, cleanLayer({ v: 1, tiles: {}, water: {}, falls: {}, gpaint: { '1_1': 3, '2_1': 0x10 } })) && sameLayer(LA, cleanLayer(JSON.parse(JSON.stringify(LA)))), 'sameLayer sees a paint change, not a round trip')
ok(!('gpaint' in cleanLayer({ v: 1, tiles: {}, water: {}, falls: {} })), 'no paint = no gpaint key (an unpainted layer is byte-identical to before)')

// BETA M398 (magi-gpcap 12-06): the texture's size cap never drops a painted cell. Every painted cell maps to a texel INSIDE the
// texture, and that texel carries its path (a path cell's texel is a path) and a terrain (a terrain cell's texel is painted).
const covers = (m: GroundPaint) => {
  const t = groundPaintTexture(m)!; let bad = 0
  for (const [k, v] of Object.entries(m)) {
    const [i, j] = k.split('_').map(Number), x = (i + 0.5) * GP_CELL, z = (j + 0.5) * GP_CELL
    const a = Math.floor((x - t.x0) / t.cell), b = Math.floor((z - t.z0) / t.cell)
    if (a < 0 || b < 0 || a >= t.w || b >= t.h) { bad++; continue }
    const o = (b * t.w + a) * 4
    if ((pathOf(v) && !t.data[o + 1]) || (terrainOf(v) && !t.data[o]) || t.data[o + 3] !== 255) bad++
  }
  return { t, bad }
}
// Alex's published ather2 paint (2513 x 1228 cells: the old 2048 cap cut everything east of x ~572)
const A2 = cleanGroundPaint(JSON.parse(readFileSync('src/app/shimmer/world/ather2-edits.json', 'utf8')))
const c2 = covers(A2), east = Object.keys(A2).filter(k => +k.split('_')[0] * GP_CELL > 600 && pathOf(A2[k])).length
ok(c2.bad === 0 && east > 0 && c2.t.cell === GP_CELL, `ather2 paint: all ${Object.keys(A2).length} cells inside a ${c2.t.w}x${c2.t.h} texture at one texel a cell (${east} path cells east of x 600), ${c2.bad} dropped`)
ok(c2.t.w * c2.t.h <= GP_TEX_TEXELS && c2.t.w <= GP_TEX_MAX, `ather2 texture ${(c2.t.w * c2.t.h * 4 / 1048576).toFixed(1)} MB within the ${(GP_TEX_TEXELS * 4 / 1048576).toFixed(0)} MB budget`)
// a box past both caps (12 km x 9 km, sparse strokes at the far corners) coarsens, stays in budget, and still drops nothing
const far: GroundPaint = {}
for (let d = 0; d < 40; d++) { far[gpKey(-3000 + d, -2000)] = 0x10; far[gpKey(3000 - d, 2500)] = 0x13; far[gpKey(0, d)] = 5; far[gpKey(2999, -2000 + d)] = 0x10 }
far[gpKey(-3000, -1999)] = 5   // a terrain-only cell sharing a coarse texel with a path cell (after it): the path must survive
const cf = covers(far)
ok(cf.bad === 0 && cf.t.cell > GP_CELL && cf.t.w * cf.t.h <= GP_TEX_TEXELS && cf.t.w <= GP_TEX_MAX && cf.t.h <= GP_TEX_MAX, `a 6000x4500-cell box: ${cf.t.w}x${cf.t.h} at ${cf.t.cell} m a texel, in budget, ${cf.bad} dropped`)
ok(gpTexScale(2513, 1228) === 1 && gpTexScale(4096, 1024) === 1 && gpTexScale(4097, 10) === 2 && gpTexScale(3000, 3000) === 2, 'gpTexScale: 1 while it fits, the smallest k past a cap')
// the soft read (gpPick, the shader's twin) sees the far-east paint: a path cell's centre deep in a stroke reads as path
const deep = Object.keys(A2).find(k => { const [i, j] = k.split('_').map(Number); return i * GP_CELL > 600 && [-1, 0, 1].every(di => [-1, 0, 1].every(dj => pathOf(A2[gpKey(i + di, j + dj)]))) })
ok(!!deep && gpPick(c2.t, (+deep!.split('_')[0] + 0.5) * GP_CELL, (+deep!.split('_')[1] + 0.5) * GP_CELL)[1] === 1, `gpPick reads the path at cell ${deep} (east of x 600)`)

console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
