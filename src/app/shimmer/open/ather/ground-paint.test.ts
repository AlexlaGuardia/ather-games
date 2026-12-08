// M367 s1: npx tsx src/app/shimmer/open/ather/ground-paint.test.ts
import { paintGround, paintStroke, gpPick, GP_GLSL, GP_GLSL_WIN, GP_GLSL_WIN_REF, gpPickWin, gpPaintWindow, gpWindowCells, gpWindowStale, gpFadeR, GPW_STEP_M, GPW_REACH_M, cleanGroundPaint, groundPaintTexture, terrainOf, pathOf, terrainLayer, isGpCode, gpKey, GP_CELL, GP_TERRAIN, type GroundPaint } from './ground-paint'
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
ok(/gpPickW\(uGP, uGPM, uGPRect, wp\)/.test(mix) && /uniform sampler2D uGP;/.test(src) && /uniform sampler2D uGPM;/.test(src) && /GP_GLSL_WIN \+/.test(src), 'comic GLSL reads uGP through GP_GLSL_WIN (s3: the soft read, not a nearest texel; M445: over the packed window; s2: the same-here mask first)')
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


// ── M445 paint window: the GPU holds a packed window of the layer round the camera, never the whole map ─────────────────────────
{
  // a random layer, 2 m cells, ~600 x 400 cells, ~25% painted (terrain codes, paths, both)
  let sd = 445; const rnd = () => ((sd = (sd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  const L: GroundPaint = {}
  for (let k = 0; k < 60000; k++) { const i = -300 + Math.floor(rnd() * 600), j = -150 + Math.floor(rnd() * 400), r = rnd(); L[gpKey(i, j)] = r < 0.4 ? 1 + Math.floor(rnd() * 7) : r < 0.7 ? 0x10 : 0x10 | (1 + Math.floor(rnd() * 7)) }
  // paint whole blocks too (so the soft read sees solid strokes, not only speckle)
  for (let j = 10; j < 40; j++) for (let i = -20; i < 60; i++) L[gpKey(i, j)] = 3
  for (let j = 50; j < 80; j++) for (let i = -60; i < -10; i++) L[gpKey(i, j)] = i < -35 ? 0x10 : 0x12   // M445 s2: solid street blocks (path alone, path over terrain 2)
  const T = groundPaintTexture(L)!, n = gpWindowCells(200, T.cell)
  ok(n % 8 === 0 && n * T.cell / 2 >= 200 + GPW_REACH_M && n === 256, `low-tier window ${n} cells (${n * T.cell} m) reaches the fog far + ${GPW_REACH_M} m each way`)
  const W = gpPaintWindow(T, 37.3, 81.9, n)
  ok(W.data.length === n * n / 2 && W.w === n / 4 && W.h === n / 2, `packed 8 cells a texel: ${W.w}x${W.h} texels, ${W.data.length} B (the full layer: ${T.data.length} B)`)
  ok(W.data.length <= 48 * 1024, 'the window fits the comic-check budget (tiles + 64 KB, the calm noise 16 KB of it)')
  ok(W.ci0 % 8 === 0 && W.cj0 % 8 === 0 && W.x0 === T.x0 + W.ci0 * T.cell, 'the window sits on the full texture grid (8-cell aligned)')
  // inside the fade ring round any camera the window may hold, the window reads EXACTLY what the full texture reads: no seam
  const [r0, r1] = gpFadeR(W)
  ok(r1 > 200 && r0 < r1 && r1 <= n * T.cell / 2 - GPW_STEP_M - 2 * T.cell, `fade ring [${r0}, ${r1}] m: past the low fog far, inside the nearest edge`)
  const cx = W.x0 + n * T.cell / 2, cz = W.z0 + n * T.cell / 2
  let same = 0, diff = 0, painted = 0
  for (let s = 0; s < 40000; s++) {
    // a camera anywhere the window still serves (up to GPW_STEP_M off centre), a point up to r1 from it
    const ex = cx + (rnd() * 2 - 1) * GPW_STEP_M, ez = cz + (rnd() * 2 - 1) * GPW_STEP_M, a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r1
    const x = ex + Math.cos(a) * d, z = ez + Math.sin(a) * d
    const A = gpPick(T, x, z), B = gpPickWin(W, x, z)
    if (A[0] === B[0] && A[1] === B[1]) same++; else diff++
    if (A[0] || A[1]) painted++
  }
  ok(diff === 0 && painted > 2000, `window read === full read at 40000 points within the fade ring (${painted} painted, ${diff} differ)`)
  // M445 s2: the FAST read (gpPick now, the shipped GLSL's twin) === the pre-s2 read (frozen here as pickRef) at every point,
  // and the window's SAME-HERE mask (gpPickWin's one-fetch shortcut) is set on a real share of texels and never changes a read
  const fr0 = (v: number) => v - Math.floor(v)
  const hR = (x: number, y: number) => { let a = fr0(x * 0.1031), b = fr0(y * 0.1031), c = fr0(x * 0.1031); const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fr0((a + b) * c) }
  const nR = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const m = (p: number, q: number, t: number) => p + (q - p) * t; return m(m(hR(i, j), hR(i + 1, j), f), m(hR(i, j + 1), hR(i + 1, j + 1), f), g) }
  const pickRef = (x: number, z: number): [number, number] => {
    const wx = nR(x * 0.45 + 3.1, z * 0.45 + 3.1) - 0.5, wz = nR(x * 0.45 + 17.7, z * 0.45 + 17.7) - 0.5
    const gx = (x - T.x0) / T.cell - 0.5 + wx * 0.5, gz = (z - T.z0) / T.cell - 0.5 + wz * 0.5
    const i0 = Math.floor(gx), j0 = Math.floor(gz); let f = gx - i0, g = gz - j0; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g)
    const w = [(1 - f) * (1 - g), f * (1 - g), (1 - f) * g, f * g], tc = [0, 0, 0, 0]; let P = 0, Tt = 0
    for (let k = 0; k < 4; k++) { const ci = i0 + (k % 2), cj = j0 + (k >> 1); if (ci < 0 || cj < 0 || ci >= T.w || cj >= T.h) continue; const o = (cj * T.w + ci) * 4; tc[k] = T.data[o]; if (T.data[o + 1] > 0) P += w[k]; if (tc[k] > 0) Tt += w[k] }
    const cut = 0.5 + (nR(x * 1.3 + 7.3, z * 1.3 + 7.3) - 0.5) * 0.5 + (nR(x * 3.7 + 11.1, z * 3.7 + 11.1) - 0.5) * 0.3
    let best = 0, bw = 0
    for (let k = 0; k < 4; k++) { if (!tc[k]) continue; let sm = 0; for (let m = 0; m < 4; m++) if (tc[m] === tc[k]) sm += w[m]; if (sm > bw) { bw = sm; best = tc[k] } }
    return [Tt > cut ? best : 0, P > cut ? 1 : 0]
  }
  let refSame = 0, refDiff = 0, rim = 0, maskHit = 0, maskHitS2 = 0, s2Bad = 0
  const nibW = (ci: number, cj: number) => (W.data[((cj >> 1) * W.w + (ci >> 2)) * 4 + (ci & 3)] >> ((cj & 1) * 4)) & 15
  for (let s = 0; s < 60000; s++) {
    const x = cx + (rnd() * 2 - 1) * 200, z = cz + (rnd() * 2 - 1) * 200, A = pickRef(x, z), B = gpPick(T, x, z), C = gpPickWin(W, x, z)
    if (A.join() === B.join() && B.join() === C.join()) refSame++; else refDiff++
    // M445 s4: mask = the 3 x 3 bit at the cell the point is IN (the shipped read); mask2 = the s2 4 x 4 bit at floor(p - 0.5) (variant 'prev')
    const gx = Math.floor((x - W.x0) / W.cell), gz = Math.floor((z - W.z0) / W.cell)
    if ((W.mask[gz * (W.wc >> 3) + (gx >> 3)] >> (gx & 7)) & 1) maskHit++; else rim++
    const hx = Math.floor((x - W.x0) / W.cell - 0.5), hz = Math.floor((z - W.z0) / W.cell - 0.5)
    if ((W.mask2[hz * (W.wc >> 3) + (hx >> 3)] >> (hx & 7)) & 1) { maskHitS2++; const v = nibW(hx, hz); if ([v & 7, v & 8 ? 1 : 0].join() !== A.join()) s2Bad++ }
  }
  ok(refDiff === 0, `fast read === pre-s2 read === window read (s4 mask first) at 60000 points (${refDiff} differ)`)
  ok(maskHit > 20000 && rim > 5000, `the same-here mask answers ${maskHit} of 60000 points in one fetch; ${rim} (stroke rims) take the full read`)
  // M445 s4: the reach claim the R bit rests on, straight: the warped blend corner floor(g) is floor(p) - 1 or floor(p) at every point
  // (so its 2 x 2 stays in the 3 x 3 round floor(p)), and a dense rim sweep: the window read (R bit first) === the full read
  let reachBad = 0, denseDiff = 0
  for (let s = 0; s < 200000; s++) {
    const x = cx + (rnd() * 2 - 1) * 200, z = cz + (rnd() * 2 - 1) * 200
    const px = (x - T.x0) / T.cell, gx = px - 0.5 + (nR(x * 0.45 + 3.1, z * 0.45 + 3.1) - 0.5) * 0.5
    const pz = (z - T.z0) / T.cell, gz = pz - 0.5 + (nR(x * 0.45 + 17.7, z * 0.45 + 17.7) - 0.5) * 0.5
    if (Math.floor(gx) < Math.floor(px) - 1 || Math.floor(gx) > Math.floor(px) || Math.floor(gz) < Math.floor(pz) - 1 || Math.floor(gz) > Math.floor(pz)) reachBad++
    if (gpPickWin(W, x, z).join() !== gpPick(T, x, z).join()) denseDiff++
  }
  ok(reachBad === 0 && denseDiff === 0, `s4 reach: the blend corner stays in [floor(p) - 1, floor(p)] (${reachBad} off) and the R-bit window read === the full read at 200000 points (${denseDiff} differ)`)
  ok(s2Bad === 0 && maskHitS2 > 15000, `the s2 bit (mask2, variant 'prev') still answers the true read wherever set (${maskHitS2} hits, ${s2Bad} wrong)`)
  ok(maskHit > maskHitS2 * 1.08, `s4: the 3 x 3 bit at the point's own cell answers more points than the s2 4 x 4 bit (${maskHit} vs ${maskHitS2}): a narrower rim`)
  ok(W.mask.length === (W.wc >> 3) * W.hc && W.mask2.length === W.mask.length && W.data.length + W.mask.length <= 48 * 1024, `mask ${W.mask.length} B, one bit a cell (window + mask ${W.data.length + W.mask.length} B <= 48 KB; the s2 mask2 is CPU-side unless 'prev' runs)`)
  ok(/vec2 gpPickW\(sampler2D t, sampler2D m, vec4 rect, vec2 wp\)/.test(GP_GLSL_WIN) && /T <= 0\.09 && P <= 0\.09/.test(GP_GLSL_WIN) && /T > 0\.09 && T < 0\.91/.test(GP_GLSL_WIN) && /T >= 0\.91/.test(GP_GLSL_WIN) && !/gpPickW/.test(GP_GLSL),
    'GP_GLSL_WIN: the mask first (gpPickW), the cut only on a rim (0.09 / 0.91), as the JS twin')
  ok(/texelFetch\(m, ivec2\(c\.x >> 3, c\.y\), 0\)/.test(GP_GLSL_WIN) && />> \(c\.x & 7\)\) & 1/.test(GP_GLSL_WIN), 'the GLSL reads the mask a bit a cell, as gpWindowMask packs it')
  // M445 s4: the shipped wrapper reads R at floor(p) (no - 0.5); 'prev' reads G at floor(p - 0.5) over the s3 rim read
  const wrapOf = (nm: string) => GP_GLSL_WIN.slice(GP_GLSL_WIN.indexOf(`vec2 ${nm}(`), GP_GLSL_WIN.indexOf('\n}\n', GP_GLSL_WIN.indexOf(`vec2 ${nm}(`)))
  const wS = wrapOf('gpPickW'), wP = wrapOf('gpPickW1'), wM = wrapOf('gpPickWm')
  ok(/float\(sz\.x\)\)\)\);/.test(wS) && /, 0\)\.r;/.test(wS) && /return gpPick\(t, rect, wp\)/.test(wS) && /float\(sz\.x\)\) - 0\.5\)\);/.test(wP) && /, 0\)\.r;/.test(wP) && /return gpPickS3\(/.test(wP) && /, 0\)\.r;/.test(wM) && /return gpPickS3\(/.test(wM),
    's4 GLSL: gpPickW = the mask at the point\'s cell + the deduped read; gpPickW1 (prev) = its mask at floor(p - 0.5) + the s3 read; gpPickWm (m3) = the s4 mask + the s3 read')
  // M445 s4: the deduped rim read: the GLSL's texel choice (lines below, matched verbatim) mirrored here, against a fetch per cell, over
  // every i0 parity and both window edges (0 past them): each of the 4 cells decodes the same nibble from the texel the dedupe picked
  const DD = ['  if (tB.x != tA.x) b1 = gpwT(t, ivec2(tB.x, tA.y), tsz);', '  if (tB.y != tA.y) { b2 = gpwT(t, ivec2(tA.x, tB.y), tsz); if (tB.x != tA.x) b3 = gpwT(t, tB, tsz); else b3 = b2; } else b3 = b1;']
  const gpS = GP_GLSL_WIN.slice(GP_GLSL_WIN.indexOf('vec2 gpPick('), GP_GLSL_WIN.indexOf('vec2 gpPickS3('))
  const tex = (tx: number, ty: number): number[] => tx < 0 || ty < 0 || tx >= W.w || ty >= W.h ? [0, 0, 0, 0] : Array.from(W.data.subarray((ty * W.w + tx) * 4, (ty * W.w + tx) * 4 + 4))
  const nibOf = (b: number[], ci: number, cj: number) => (cj & 1 ? b[ci & 3] >> 4 : b[ci & 3] & 15)
  let ddBad = 0, ddN = 0
  for (let j0 = -2; j0 < W.hc + 1; j0 += 1) for (let i0 = -2; i0 < W.wc + 1; i0 += (j0 % 7 === 0 ? 1 : 5)) {
    const tA = [i0 >> 2, j0 >> 1], tB = [(i0 + 1) >> 2, (j0 + 1) >> 1]
    const b0 = tex(tA[0], tA[1]); let b1 = b0, b2 = b0, b3 = b0
    if (tB[0] !== tA[0]) b1 = tex(tB[0], tA[1])
    if (tB[1] !== tA[1]) { b2 = tex(tA[0], tB[1]); b3 = tB[0] !== tA[0] ? tex(tB[0], tB[1]) : b2 } else b3 = b1
    const got = [nibOf(b0, i0, j0), nibOf(b1, i0 + 1, j0), nibOf(b2, i0, j0 + 1), nibOf(b3, i0 + 1, j0 + 1)]
    const want = [[i0, j0], [i0 + 1, j0], [i0, j0 + 1], [i0 + 1, j0 + 1]].map(([ci, cj]) => ci < 0 || cj < 0 || ci >= W.wc || cj >= W.hc ? 0 : nibW(ci, cj))
    ddN++; if (got.join() !== want.join()) ddBad++
  }
  ok(DD.every(l => gpS.includes(l)) && /ivec2 tsz = textureSize\(t, 0\), tA = ivec2\(i0\.x >> 2, i0\.y >> 1\), tB = ivec2\(\(i0\.x \+ 1\) >> 2, \(i0\.y \+ 1\) >> 1\);/.test(gpS) && ddBad === 0 && ddN > 5000,
    `s4 deduped rim read: the texel the GLSL picks holds each of the 4 cells (${ddN} corners incl. both edges, ${ddBad} wrong)`)
  ok(/vec2 gpPickRef\(/.test(GP_GLSL_WIN_REF) && /int tc\[4\]/.test(GP_GLSL_WIN_REF) && !/float gpH/.test(GP_GLSL_WIN_REF), 'the pre-s2 read rides along as gpPickRef (the same-page A/B), sharing the helpers')
  // the edge: just past the window the read is unpainted (the shader never draws it: r1 is short of it)
  ok(gpPickWin(W, W.x0 - 3 * T.cell, cz).join() === '0,0' && gpPickWin(W, W.x0 + (n + 3) * T.cell, cz).join() === '0,0', 'past the window edge reads unpainted')
  // re-centre: stale once the camera walks GPW_STEP_M, and a re-packed window agrees with the old one where both reach
  ok(!gpWindowStale(W, cx + GPW_STEP_M - 1, cz) && gpWindowStale(W, cx + GPW_STEP_M + 1, cz) && gpWindowStale(W, cx, cz - GPW_STEP_M - 1), 'stale past GPW_STEP_M (either axis)')
  const W2 = gpPaintWindow(T, cx + 45, cz - 10, n, W)
  ok(W2.data === W.data && W2.ci0 !== Math.floor(((37.3 - T.x0) / T.cell - n / 2) / 8) * 8, 'a re-centre re-packs into the same bytes (texSubImage, no new texture)')
  const W1 = gpPaintWindow(T, 37.3, 81.9, n)
  let agree = 0, bad = 0
  for (let s = 0; s < 8000; s++) { const x = cx + 45 + (rnd() * 2 - 1) * 150, z = cz - 10 + (rnd() * 2 - 1) * 150; const a1 = gpPickWin(W1, x, z), a2 = gpPickWin(W2, x, z); if (a1.join() === a2.join()) agree++; else bad++ }
  ok(bad === 0 && agree === 8000, `old window and re-centred window read the same ground where both reach (${bad} differ): a walk across a re-centre has no seam`)
  // the GLSL twin: same packing (column = byte, row parity = nibble, terrain low 3 bits, path bit 3)
  ok(/texelFetch\(t, ivec2\(c\.x >> 2, c\.y >> 1\), 0\)/.test(GP_GLSL_WIN) && /b\[c\.x & 3\]/.test(GP_GLSL_WIN) && /\(c\.y & 1\) == 1 \? v >> 4 : v & 15/.test(GP_GLSL_WIN) && /float\(v & 7\), \(v & 8\) != 0/.test(GP_GLSL_WIN), 'GP_GLSL_WIN unpacks what gpPaintWindow packs')
  ok(/textureSize\(t, 0\) \* ivec2\(4, 2\)/.test(GP_GLSL_WIN) && !/gpwQ/.test(GP_GLSL), 'the packed read counts cells (4 x 2 a texel); the Fly view keeps the plain read')
  // M445 s3: gpPickW issues the cell's texel fetch BEFORE the mask test (one fetch latency on a hit, not two in a row) and decodes
  // that texel exactly as gpwQ does (the same nibble); the s2 shape rides along as gpPickW0 (variant 'prev')
  const pw = GP_GLSL_WIN.slice(GP_GLSL_WIN.indexOf('vec2 gpPickW('), GP_GLSL_WIN.indexOf('vec2 gpPickW1('))
  const gq = GP_GLSL_WIN.slice(GP_GLSL_WIN.indexOf('vec4 gpwQ('), GP_GLSL_WIN.indexOf('float gpH('))
  const dec = (s: string) => (s.match(/int v = int\(b\[c\.x & 3\] \* 255\.0 \+ 0\.5\);\s*v = \(c\.y & 1\) == 1 \? v >> 4 : v & 15;/) ?? [''])[0].replace(/\s+/g, ' ')
  const iFetch = pw.indexOf('texelFetch(t, ivec2(c.x >> 2, c.y >> 1), 0)'), iMask = pw.indexOf('>> (c.x & 7)) & 1')
  ok(pw.length > 0 && iFetch > 0 && iMask > iFetch && !/gpwQ/.test(pw) && dec(pw) !== '' && dec(pw) === dec(gq) && /float\(v & 7\), \(v & 8\) != 0 \? 1\.0 : 0\.0/.test(pw) && /return gpPick\(t, rect, wp\)/.test(pw) && /vec2 gpPickW1\(/.test(GP_GLSL_WIN),
    'gpPickW fetches the cell before the mask test and decodes it as gpwQ does (s3); the s3 read rides along as gpPickW1 (s4)')
  const look = readFileSync('src/app/shimmer/open/ather/ground-look.tsx', 'utf8')
  ok(/uGPFade\.w/.test(look) && /gpFollow\(cam\.matrixWorld\.elements\[12\], cam\.matrixWorld\.elements\[14\]\)/.test(look) && !/new THREE\.DataTexture\(t\.data/.test(look), 'the game ground uploads the window (never the full layer) and follows the camera, fading at the ring')
  ok(/gpPickW\(uGP, uGPM, uGPRect, wp\)/.test(look) && /gpPickW1\(uGP, uGPM2, uGPRect, wp\)/.test(look) && /if \(v === 'prev'\) gpMask2\(\)/.test(look) && /prev: 5, m3: 6/.test(look),
    's4: the shipped read takes the s4 mask (uGPM); variant prev takes the s2 mask (uGPM2, uploaded on asking); m3 rides along')
}
console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
