// M367 s1: npx tsx src/app/shimmer/open/ather/ground-paint.test.ts
import { paintGround, cleanGroundPaint, groundPaintTexture, terrainOf, pathOf, terrainLayer, isGpCode, gpKey, GP_CELL, GP_TERRAIN, type GroundPaint } from './ground-paint'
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
const sp = Object.keys(paintGround(undefined, 0, 0, 20, 'terrain', 2, 0.3, rnd)).length
ok(sp > full * 0.2 && sp < full * 0.4, `spray at 0.3: ${sp} of ${full} cells`)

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
ok(/texture\(uGP, guv\)/.test(mix) && /uniform sampler2D uGP;/.test(src), 'comic GLSL samples uGP')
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

console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
