// BETA M367 s1 (Alex 12-02 + 12-03 ~15:3x): the CREATIVE TERRAIN PAINT layer. The World Builder's Paint brush sprays which comic
// ground a spot wears (M286 s5 COMIC MIX, ?ground2=comic) into a sparse per-map layer; the comic ground shader reads it.
// One cell = GP_CELL metres (world coords, key "i_j"), one byte packs BOTH layers so the Terrain / Paths toggle can never cross:
//   low 4 bits  = TERRAIN code (0 = procedural, 1..7 = GP_TERRAIN[code - 1])
//   high 4 bits = PATH code    (0 = none,       1    = a path)
// Terrain mode only ever rewrites the low bits, Paths mode only the high bits (paintGround). 0 everywhere = the key is removed
// (mergeEdits' rule), so an erased cell is byte-for-byte the procedural ground again. Rides in the layer as `gpaint`.
// PURE. No three, no React, no DOM (the save route's cleanLayer reads cleanGroundPaint).

export type GroundPaint = Record<string, number>   // "i_j" -> packed code
export const GP_CELL = 2
/** the terrain codes, in order (code = index + 1): the comic grass bands, then the other ground types */
export const GP_TERRAIN = ['light', 'mid', 'dark', 'loam', 'soil', 'sand', 'stone'] as const
export type GpTerrain = typeof GP_TERRAIN[number]
export const GP_PATHS = ['path'] as const
export type GpMode = 'terrain' | 'path'
/** the most painted cells a layer keeps. BETA M572 (Alex 12-12 "raise the cap + warn"): 400 000 -> 1 000 000 (4 km2 of 2 m cells).
 *  Measured on a copy of Alex's real ather2 draft (400k cells, 7.0 MB) grown to 1M: layer 15.4 MB raw / 2.5 MB gzip; server save
 *  (parse + cleanLayer + stringify) ~1.7 s vs ~0.8 s; game load (parse + clean + texture) ~2.1 s vs ~0.8 s; the texture keeps one
 *  texel a cell (2513 x 1467, under GP_TEX_TEXELS). 1.5M doubles that again (22 MB, ~3.5 s), so 1M. Every reader caps here
 *  (cleanGroundPaint), the editor's brush refuses past it (capPaintDelta) and the save route reports any cut (groundPaintOver). */
export const GROUND_PAINT_MAX = 1_000_000
/** the editor's counter turns to a warning at this share of the cap */
export const GROUND_PAINT_WARN = 0.9
export type PaintLevel = 'ok' | 'near' | 'full'
export const paintLevel = (n: number, max = GROUND_PAINT_MAX): PaintLevel => n >= max ? 'full' : n >= max * GROUND_PAINT_WARN ? 'near' : 'ok'
/** the texture the game builds is at most this many texels a side (the game is desktop only, M305: every desktop WebGL2 GPU takes
 *  4096; Alex's UHD 630 takes 16384) ... */
export const GP_TEX_MAX = 4096
/** ... and at most this many texels in all (RGBA: 16 MB, the most the old 2048 x 2048 cap could ever cost). BETA M398 (magi-gpcap
 *  12-06): the old cap CUT the box at 2048 cells a side, so Alex's ather2 paint (2513 cells east-west) lost everything east of
 *  x ~572. Now a box that fits keeps one texel a cell; a bigger one coarsens to k x k cells a texel (the texel = path if ANY of its
 *  cells is a path, terrain = its first painted cell's), so every painted cell always lands inside the texture. */
export const GP_TEX_TEXELS = 2048 * 2048
/** the cells-per-texel factor for a w x h cell box: 1 when it fits, else the smallest k that fits both caps */
export function gpTexScale(w: number, h: number): number {
  let k = 1
  while (Math.ceil(w / k) > GP_TEX_MAX || Math.ceil(h / k) > GP_TEX_MAX || Math.ceil(w / k) * Math.ceil(h / k) > GP_TEX_TEXELS) k++
  return k
}
const KEY = /^-?\d{1,6}_-?\d{1,6}$/

export const gpCell = (v: number) => Math.floor(v / GP_CELL)
export const gpKey = (i: number, j: number) => `${i}_${j}`
export const terrainOf = (v: number | undefined) => (v ?? 0) & 0x0f
export const pathOf = (v: number | undefined) => ((v ?? 0) >> 4) & 0x0f
/** a valid packed value: terrain 0..7, path 0..1, not both 0 */
export const isGpCode = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0 && v < 256 && terrainOf(v) <= GP_TERRAIN.length && pathOf(v) <= GP_PATHS.length
/** the GROUND layer (ground-look GROUND: grass 0, loam 1, path 2, stone 3, sand 4, soil 5) a terrain code wears; -1 = procedural */
export function terrainLayer(code: number): number {
  return code <= 0 ? -1 : code <= 3 ? 0 : [1, 5, 4, 3][code - 4] ?? -1
}

/** the cells a dab sets: in `mode` only, to `code` (0 = the eraser, back to procedural for that layer only). Returns ONLY the
 *  cells whose packed value changes, with their NEW value (0 = remove the key), so the editor merges it as one undo step.
 *  M367 s3 (Alex 12-04 "spraying squares with gaps"): a dab is a SOFT ROUND stroke, never per-cell holes. Every cell whose centre
 *  is inside the solid CORE takes the dab; `density` (0..1, the spray %) only sets how wide the feathered rim is and how thickly
 *  it fills: core = R * (0.45 + 0.55 * density), and a rim cell takes the dab with a chance that falls off to 0 at R (rnd
 *  injectable for tests). Holding the brush keeps dabbing (the 50 ms tick), so the rim fills in like a spray can. The ground
 *  shader (GP_GLSL) then rounds and feathers the cell edges, so a stroke never reads as squares. */
export function paintGround(cur: GroundPaint | undefined, x: number, z: number, r: number, mode: GpMode, code: number, density = 1, rnd: () => number = Math.random): GroundPaint {
  return paintStroke(cur, x, z, x, z, r, mode, code, density, rnd)
}

/** M367 s3: a dab swept from (x0, z0) to (x1, z1) (a capsule), so a fast drag between two brush ticks lays ONE continuous stroke
 *  instead of a dotted line of dabs. paintGround = a zero-length stroke. */
export function paintStroke(cur: GroundPaint | undefined, x0: number, z0: number, x1: number, z1: number, r: number, mode: GpMode, code: number, density = 1, rnd: () => number = Math.random): GroundPaint {
  const d: GroundPaint = {}, R = Math.max(r, GP_CELL * 0.75)
  const max = mode === 'terrain' ? GP_TERRAIN.length : GP_PATHS.length
  const c = Math.max(0, Math.min(max, Math.round(code)))
  const dn = Math.max(0, Math.min(1, density)), core = Math.max(GP_CELL, R * (0.45 + 0.55 * dn))
  const dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz
  for (let j = gpCell(Math.min(z0, z1) - R); j <= gpCell(Math.max(z0, z1) + R); j++) for (let i = gpCell(Math.min(x0, x1) - R); i <= gpCell(Math.max(x0, x1) + R); i++) {
    const cx = (i + 0.5) * GP_CELL, cz = (j + 0.5) * GP_CELL
    const h = L2 > 0 ? Math.max(0, Math.min(1, ((cx - x0) * dx + (cz - z0) * dz) / L2)) : 0
    const dist = Math.hypot(cx - (x0 + dx * h), cz - (z0 + dz * h))
    if (dist > R) continue
    if (dist > core && rnd() >= dn * (1 - (dist - core) / Math.max(1e-6, R - core))) continue   // the feathered rim
    const k = gpKey(i, j), old = cur?.[k] ?? 0
    const nv = mode === 'terrain' ? (old & 0xf0) | c : (old & 0x0f) | (c << 4)
    if (nv !== old) d[k] = nv
  }
  return d
}

/** BETA M456 (Alex 12-05 "the grass is clashing with it"): is a painted PATH cell within `r` m of (x, z)? Generated flora (the
 *  continent's tree scatter) asks this with a margin, so nothing grows on a painted road or right at its edge. */
export const FLORA_PATH_MARGIN = 4   // m: no generated tree stands within this of a painted path cell
export function pathNear(gp: GroundPaint | null | undefined, x: number, z: number, r: number): boolean {
  if (!gp) return false
  for (let j = gpCell(z - r); j <= gpCell(z + r); j++) for (let i = gpCell(x - r); i <= gpCell(x + r); i++) {
    if (!pathOf(gp[gpKey(i, j)])) continue
    const dx = Math.max(i * GP_CELL - x, 0, x - (i + 1) * GP_CELL), dz = Math.max(j * GP_CELL - z, 0, z - (j + 1) * GP_CELL)
    if (dx * dx + dz * dz <= r * r) return true
  }
  return false
}

/** BETA M525 (Alex 12-10 playtest: "the trees ... are kinda just growing everywhere.. can we keep them off anywhere the paths were
 *  painted"): the Wilds' parse-time keep-out (wilds-world `keepOut`) with every point within WILDS_PATH_MARGIN of a painted path
 *  cell added, so no generated tree (nor a node) stands on or right beside his paint. Ids still count (the M84 rule), so a prune
 *  saved elsewhere keeps its tree; a regrow is the same tree on its own spot, so it never comes back onto a path. An empty layer
 *  hands `base` back untouched. Reads the layer at CALL time (`gp` is a getter). */
export const WILDS_PATH_MARGIN = 1.5   // m from a painted cell's edge
export function pathKeepOut(gp: () => GroundPaint | null | undefined, base?: (x: number, z: number) => boolean, r = WILDS_PATH_MARGIN): ((x: number, z: number) => boolean) | undefined {
  const g0 = gp()
  if (!g0 || !Object.keys(g0).some(k => pathOf(g0[k]))) return base
  return (x, z) => pathNear(gp(), x, z, r) || !!base?.(x, z)
}

/** junk-proof read of a layer's `gpaint` */
export function cleanGroundPaint(j: unknown): GroundPaint {
  const raw = (j as { gpaint?: unknown } | null)?.gpaint, out: GroundPaint = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  let n = 0
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (n >= GROUND_PAINT_MAX) break
    if (KEY.test(k) && isGpCode(v)) { out[k] = v; n++ }
  }
  return out
}
/** BETA M572: how many VALID painted cells `j.gpaint` holds past the cap (what cleanGroundPaint would cut); 0 = nothing lost. The
 *  save route reports it, so a cut is never silent. */
export function groundPaintOver(j: unknown, max = GROUND_PAINT_MAX): number {
  const raw = (j as { gpaint?: unknown } | null)?.gpaint
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return 0
  let n = 0
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) if (KEY.test(k) && isGpCode(v)) n++
  return Math.max(0, n - max)
}

/** BETA M572: a paint delta (paintStroke's) limited to the cap, given `n` = the cells painted now. Erasing and repainting a cell
 *  that is already painted always go through; a NEW cell goes through only while the layer is under `max`. Returns the delta to
 *  merge, the count after it and how many new cells were refused (the editor shows that, never drops paint silently). */
export function capPaintDelta(cur: GroundPaint | undefined, d: GroundPaint, n: number, max = GROUND_PAINT_MAX): { d: GroundPaint; n: number; refused: number } {
  const out: GroundPaint = {}
  let refused = 0
  for (const [k, v] of Object.entries(d)) {
    const had = !!cur?.[k]
    if (!v) { out[k] = 0; if (had) n--; continue }
    if (had) { out[k] = v; continue }
    if (n >= max) { refused++; continue }
    out[k] = v; n++
  }
  return { d: out, n, refused }
}
export const groundPaintCanon =(m: GroundPaint | undefined) => Object.keys(m ?? {}).sort().map(k => [k, m![k]])

/** the layer as a texture's bytes: RGBA over the painted cells' bounding box, one texel a cell (k x k cells a texel past the caps,
 *  gpTexScale; `cell` = the texel's metres), R = terrain code, G = path code. x0 / z0 = the box's world corner, w / h in texels.
 *  null = nothing. */
export function groundPaintTexture(m: GroundPaint): { data: Uint8Array; w: number; h: number; x0: number; z0: number; cell: number } | null {
  let i0 = Infinity, j0 = Infinity, i1 = -Infinity, j1 = -Infinity
  const cells: [number, number, number][] = []
  for (const [k, v] of Object.entries(m)) {
    if (!isGpCode(v)) continue
    const u = k.indexOf('_'), i = +k.slice(0, u), j = +k.slice(u + 1)
    cells.push([i, j, v])
    if (i < i0) i0 = i; if (j < j0) j0 = j; if (i > i1) i1 = i; if (j > j1) j1 = j
  }
  if (!cells.length) return null
  const k = gpTexScale(i1 - i0 + 1, j1 - j0 + 1), w = Math.ceil((i1 - i0 + 1) / k), h = Math.ceil((j1 - j0 + 1) / k), data = new Uint8Array(w * h * 4)
  for (const [i, j, v] of cells) {
    const o = (Math.floor((j - j0) / k) * w + Math.floor((i - i0) / k)) * 4
    if (!data[o]) data[o] = terrainOf(v)
    if (pathOf(v)) data[o + 1] = pathOf(v)
    data[o + 3] = 255
  }
  return { data, w, h, x0: i0 * GP_CELL, z0: j0 * GP_CELL, cell: GP_CELL * k }
}

/** BETA M398 s1: the same texture, built once per layer OBJECT (the published layer is one object for the page's life): the comic
 *  ground and the maps' painted streets (map-paint.ts streetMask) share one build (~300 ms on a 400k-cell layer). Never pass a
 *  layer that is mutated in place (the World Builder's live cells call groundPaintTexture). */
const texMemo = new WeakMap<GroundPaint, ReturnType<typeof groundPaintTexture>>()
export function groundPaintTextureOnce(m: GroundPaint): ReturnType<typeof groundPaintTexture> {
  if (texMemo.has(m)) return texMemo.get(m)!
  const t = groundPaintTexture(m); texMemo.set(m, t); return t
}

// ── M367 s3: how the ground READS the cells (the game's comic shader AND the Fly preview run this one GLSL; gpPick is its JS twin,
// which the unit test walks). A painted spot is never a texel square: the four cells around a point are blended (smoothstep
// bilinear, so a cell's corner rounds off), the lookup is warped by a low noise (no straight cell rows), and the blend is cut at a
// noisy threshold with a finer noise grain on top (smooth, never pixel steps): a soft, speckled spray-paint rim. Inside a stroke every weight is 1, so the cut can
// never open a hole there. Texture: R = terrain code, G = path code (groundPaintTexture); sampled with texelFetch (no filtering).
export const GP_WARP = 0.5, GP_CUT_N = 0.5, GP_CUT_G = 0.3
const gl = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(v))
// BETA M445 paint window: the packed read. One RGBA8 texel holds a 4 x 2 block of cells, 4 bits a cell (terrain code 0..7 in the
// low 3 bits, path in bit 3): byte = column (c.x & 3), low nibble = even row, high nibble = odd row (gpPaintWindow packs it).
const GPW_FETCH = 'vec4 gpwQ(sampler2D t, ivec2 c) { vec4 b = texelFetch(t, ivec2(c.x >> 2, c.y >> 1), 0); int v = int(b[c.x & 3] * 255.0 + 0.5);\n' +
  '  v = (c.y & 1) == 1 ? v >> 4 : v & 15; return vec4(float(v & 7), (v & 8) != 0 ? 1.0 : 0.0, 0.0, 0.0); }\n' +
  // M445 s4: one packed TEXEL (0 past the window) and a cell's nibble out of a texel already fetched (the deduped rim read)
  'vec4 gpwT(sampler2D t, ivec2 p, ivec2 tsz) { return (p.x >= 0 && p.y >= 0 && p.x < tsz.x && p.y < tsz.y) ? texelFetch(t, p, 0) : vec4(0.0); }\n' +
  'int gpwN(vec4 b, ivec2 c) { int v = int(b[c.x & 3] * 255.0 + 0.5); return (c.y & 1) == 1 ? v >> 4 : v & 15; }'
// M445 s2 (world-M445shadercost 12-08): the FAST read, same picture. The old read (gpPickRef below, kept for the comic ground's
// same-page A/B) always ran all four noises (16 hashes) and two loops over local arrays. The fast one returns the same (terrain,
// path) for every point (ground-paint.test walks both twins): the cut is always in [0.1, 0.9) (0.5 +- 0.25 +- 0.15, gpN in [0, 1)),
// so a coverage of <= 0.09 never passes it and >= 0.91 always does (a float's width of margin); the cut noises (8 hashes) run only on a stroke's rim, and the
// terrain vote only where the terrain shows. Away from paint and deep inside a stroke that is the warp + 4 fetches, nothing else.
// M445 s4 (world-M445s4 12-08): `dedupe` (packed window, fast read): the 2 x 2 cells the blend reads sit in ONE texel 3 times in 8
// (a texel is 4 x 2 cells), so the rim read fetches the texel once and the neighbour texel(s) only when the 2 x 2 crosses into them
// (~1.9 fetches, not 4); the nibbles decode out of the fetched texels exactly as gpwQ does. Same (terrain, path), same JS twin.
function gpGlsl(win: boolean, fast = true, name = 'gpPick', helpers = true, dedupe = true) {
  const head = [
    `vec2 ${name}(sampler2D t, vec4 rect, vec2 wp) {`,
    `  ivec2 sz = textureSize(t, 0)${win ? ' * ivec2(4, 2)' : ''}; float cell = rect.z / float(sz.x);`,
    `  vec2 wv = vec2(gpN(wp * 0.45 + 3.1), gpN(wp * 0.45 + 17.7)) - 0.5;`,
    `  vec2 g = (wp - rect.xy) / cell - 0.5 + wv * ${gl(GP_WARP)};`,
    '  ivec2 i0 = ivec2(floor(g)); vec2 f = fract(g); f = f * f * (3.0 - 2.0 * f);',
  ]
  const cutLine = `  float cut = 0.5 + (gpN(wp * 1.3 + 7.3) - 0.5) * ${gl(GP_CUT_N)} + (gpN(wp * 3.7 + 11.1) - 0.5) * ${gl(GP_CUT_G)};`
  const fetch = win ? 'gpwQ(t, c)' : 'texelFetch(t, c, 0) * 255.0'
  const cells = win && dedupe ? [
    '  vec4 w = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);',
    '  ivec2 tsz = textureSize(t, 0), tA = ivec2(i0.x >> 2, i0.y >> 1), tB = ivec2((i0.x + 1) >> 2, (i0.y + 1) >> 1);',
    '  vec4 b0 = gpwT(t, tA, tsz), b1 = b0, b2 = b0, b3 = b0;',
    '  if (tB.x != tA.x) b1 = gpwT(t, ivec2(tB.x, tA.y), tsz);',
    '  if (tB.y != tA.y) { b2 = gpwT(t, ivec2(tA.x, tB.y), tsz); if (tB.x != tA.x) b3 = gpwT(t, tB, tsz); else b3 = b2; } else b3 = b1;',
    '  ivec4 v = ivec4(gpwN(b0, i0), gpwN(b1, i0 + ivec2(1, 0)), gpwN(b2, i0 + ivec2(0, 1)), gpwN(b3, i0 + ivec2(1, 1)));',
    '  vec4 tc = vec4(v & 7); float P = 0.0, T = 0.0;',
    '  for (int k = 0; k < 4; k++) { if ((v[k] & 8) != 0) P += w[k]; if (tc[k] > 0.5) T += w[k]; }',
  ] : [
    '  vec4 w = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);',
    '  vec4 tc = vec4(0.0); float P = 0.0, T = 0.0;',
    '  for (int k = 0; k < 4; k++) {',
    '    ivec2 c = i0 + ivec2(k - (k / 2) * 2, k / 2);',
    `    vec4 q = (c.x >= 0 && c.y >= 0 && c.x < sz.x && c.y < sz.y) ? ${fetch} : vec4(0.0);`,
    '    tc[k] = floor(q.r + 0.5); if (q.g > 0.5) P += w[k]; if (tc[k] > 0.5) T += w[k];',
    '  }',
  ]
  const body = fast ? [
    ...cells,
    '  if (T <= 0.09 && P <= 0.09) return vec2(0.0);',   // no paint here (or only a far corner of it): no cut can pass
    '  bool tIn = T > 0.09 && T < 0.91, pIn = P > 0.09 && P < 0.91;',
    '  float cut = 0.5;',
    `  if (tIn || pIn) cut = 0.5 + (gpN(wp * 1.3 + 7.3) - 0.5) * ${gl(GP_CUT_N)} + (gpN(wp * 3.7 + 11.1) - 0.5) * ${gl(GP_CUT_G)};`,
    '  bool tOn = tIn ? T > cut : T >= 0.91, pOn = pIn ? P > cut : P >= 0.91;',
    '  float best = 0.0, bw = 0.0;',
    '  if (tOn) for (int k = 0; k < 4; k++) { if (tc[k] < 0.5) continue; float s = dot(w, vec4(equal(tc, vec4(tc[k]))));',
    '    if (s > bw) { bw = s; best = tc[k]; } }',
    '  return vec2(best, pOn ? 1.0 : 0.0);',
    '}',
  ] : [
    '  float w[4] = float[4]((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);',
    '  int tc[4]; float P = 0.0, T = 0.0;',
    '  for (int k = 0; k < 4; k++) {',
    '    ivec2 c = i0 + ivec2(k - (k / 2) * 2, k / 2);',
    `    vec4 q = (c.x >= 0 && c.y >= 0 && c.x < sz.x && c.y < sz.y) ? ${fetch} : vec4(0.0);`,
    '    tc[k] = int(q.r + 0.5); if (q.g > 0.5) P += w[k]; if (tc[k] > 0) T += w[k];',
    '  }',
    cutLine,
    '  int best = 0; float bw = 0.0;',
    '  for (int k = 0; k < 4; k++) { if (tc[k] == 0) continue; float s = 0.0;',
    '    for (int m = 0; m < 4; m++) if (tc[m] == tc[k]) s += w[m];',
    '    if (s > bw) { bw = s; best = tc[k]; } }',
    '  return vec2(T > cut ? float(best) : 0.0, P > cut ? 1.0 : 0.0);',
    '}',
  ]
  return [
  ...(helpers && win ? [GPW_FETCH] : []),
  ...(helpers ? [
  'float gpH(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }',
  'float gpN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
  '  return mix(mix(gpH(i), gpH(i + vec2(1.0, 0.0)), f.x), mix(gpH(i + vec2(0.0, 1.0)), gpH(i + vec2(1.0, 1.0)), f.x), f.y); }',
  ] : []),
  // returns (terrain code, path 0/1) at world xz `wp`; rect = (x0, z0, width m, height m) of the texture
  ...head, ...body,
].join('\n') + '\n'
}
// M445 s3 (world-M445s3 12-08): the SAME-HERE mask with both fetches issued up front (the mask's and the cell's own texel), so the
// hit (open ground, deep in a stroke) waits on one fetch latency, not two in a row; the answer is the same nibble gpwQ decodes.
// M445 s4 (world-M445s4 12-08): the mask bit is now the cell the point is IN (floor(p), p = the point in cells) with its 3 x 3: the
// warp moves the read's corner to [p - 0.75, p - 0.25), so the blend's 2 x 2 never leaves [floor(p) - 1, floor(p) + 1]. A stroke's
// rim (where the full read runs) is 2 cells wide, not the s2 mask's 3 (its 4 x 4 round floor(p - 0.5)). Same 8 KB R8 mask; the s2
// bit rides in a second mask (mask2) only the same-page A/B 'prev' uploads (= the s3 read whole: s2 bit + the 4-fetch rim read gpPickS3).
function gpWrap(name: string, s2: boolean, inner: string) {
  const at = s2 ? ' - 0.5' : ''
  return [
    `vec2 ${name}(sampler2D t, sampler2D m, vec4 rect, vec2 wp) {`,
    `  ivec2 sz = textureSize(t, 0) * ivec2(4, 2); ivec2 c = ivec2(floor((wp - rect.xy) / (rect.z / float(sz.x))${at}));`,
    '  if (c.x >= 0 && c.y >= 0 && c.x < sz.x && c.y < sz.y) {',
    `    vec4 b = texelFetch(t, ivec2(c.x >> 2, c.y >> 1), 0); float mb = texelFetch(m, ivec2(c.x >> 3, c.y), 0).r;`,
    '    if (((int(mb * 255.0 + 0.5) >> (c.x & 7)) & 1) != 0) { int v = int(b[c.x & 3] * 255.0 + 0.5); v = (c.y & 1) == 1 ? v >> 4 : v & 15;',
    '      return vec2(float(v & 7), (v & 8) != 0 ? 1.0 : 0.0); }',
    '  }',
    `  return ${inner}(t, rect, wp);`,
    '}',
  ].join('\n') + '\n'
}
export const GP_GLSL = gpGlsl(false)
/** the same read over a packed paint WINDOW (gpPaintWindow): the game's comic ground (ground-look.tsx). gpPickW = the shipped read
 *  (s4 mask + deduped rim); gpPickW1 = the s3 read whole (variant 'prev'); gpPickWm = the s4 mask over the s3 rim read (variant 'm3') */
export const GP_GLSL_WIN = gpGlsl(true) + gpGlsl(true, true, 'gpPickS3', false, false) +
  gpWrap('gpPickW', false, 'gpPick') + gpWrap('gpPickW1', true, 'gpPickS3') + gpWrap('gpPickWm', false, 'gpPickS3')
/** M445 s2: the OLD (pre-s2) packed read as gpPickRef (append after GP_GLSL_WIN): the comic ground's same-page A/B (__groundComic.variant('old')) */
export const GP_GLSL_WIN_REF = gpGlsl(true, false, 'gpPickRef', false)

// ── BETA M445 (hub 12-07, comic ground default): the PAINT WINDOW. The whole published layer as one texture is ~12 MB of upload
// and, read by every far ground pixel with no mips, thrashes the GPU cache (+4.4 ms/frame at the painted plaza on the UHD 630).
// The ground only ever needs the cells inside the fog, so it gets a WINDOW of the layer round the camera, packed 8 cells a texel
// (4 bits each), re-centred as the camera moves. The window sits on the full texture's own cell grid (origin a multiple of 8
// cells), so inside it every read is the full texture's read exactly (gpPickWin === gpPick, ground-paint.test): no seam, no new
// look. Past its edge reads 0 (unpainted), and the edge is always >= GPW_REACH_M past the fog, so nobody sees it.
export type GpTex = NonNullable<ReturnType<typeof groundPaintTexture>>
export interface GpWindow { data: Uint8Array; mask: Uint8Array; mask2: Uint8Array; w: number; h: number; ci0: number; cj0: number; wc: number; hc: number; x0: number; z0: number; cell: number }
/** metres the window reaches past the fog far edge in every direction, and the camera step (m) that re-centres it */
export const GPW_REACH_M = 56, GPW_STEP_M = 40
/** window side in cells for a fog far (m) at a cell size: covers (fogFar + reach) each way, rounded up to 8 cells */
export function gpWindowCells(fogFar: number, cell: number): number {
  return Math.ceil((2 * (fogFar + GPW_REACH_M)) / cell / 8) * 8
}
/** pack the cells of `t` in the n x n cell window centred (8-cell aligned) on world (x, z) into `into` (reused when it fits) */
export function gpPaintWindow(t: GpTex, x: number, z: number, n: number, into?: GpWindow | null): GpWindow {
  const wc = n, hc = n, ci0 = Math.floor(((x - t.x0) / t.cell - wc / 2) / 8) * 8, cj0 = Math.floor(((z - t.z0) / t.cell - hc / 2) / 8) * 8
  const w = wc / 4, h = hc / 2
  const data = into && into.data.length === w * h * 4 ? into.data : new Uint8Array(w * h * 4)
  const mask = into && into.mask.length === w * h ? into.mask : new Uint8Array(w * h)   // = (wc / 8) x hc bytes, one bit a cell
  const mask2 = into && into.mask2.length === w * h ? into.mask2 : new Uint8Array(w * h)   // M445 s4: the s2 bit (CPU; uploaded only for variant 'prev')
  data.fill(0)
  const i0 = Math.max(0, ci0), i1 = Math.min(t.w, ci0 + wc), j0 = Math.max(0, cj0), j1 = Math.min(t.h, cj0 + hc)
  for (let j = j0; j < j1; j++) {
    const lj = j - cj0, row = (lj >> 1) * w * 4, sh = (lj & 1) * 4
    for (let i = i0; i < i1; i++) {
      const o = (j * t.w + i) * 4, tc = t.data[o], pc = t.data[o + 1]
      if (!tc && !pc) continue
      const li = i - ci0
      data[row + (li >> 2) * 4 + (li & 3)] |= ((tc & 7) | (pc ? 8 : 0)) << sh
    }
  }
  gpWindowMask(data, mask, w, h, mask2)
  return { data, mask, mask2, w, h, ci0, cj0, wc, hc, x0: t.x0 + ci0 * t.cell, z0: t.z0 + cj0 * t.cell, cell: t.cell }
}
/** M445 s2: the window's SAME-HERE mask, one BIT a cell (8 cells a byte along x: byte (ci >> 3, cj), bit ci & 7, w/2 x 2h bytes,
 *  the same 8 KB as one byte a texel): set when every cell the soft read can reach from a point in that cell (the cell, one more to
 *  the left / above, two more to the right / below: the warp moves a read <= 0.25 cell, the blend takes the next cell) holds the
 *  cell's own nibble. Where it is set the read IS that nibble (no warp, no noise, no vote: gpPickW returns it from two fetches);
 *  everywhere else (a stroke's rim) the full read runs. Cells past the window are 0. Edge-coarse per texel was not enough: a street
 *  grid leaves few 4 x 2 texels whose whole 7 x 5 reach is one nibble (edesk 1208-003352: 34.2 -> 32.4 ms only).
 *  M445 s4: `mask` is now the tighter s4 bit, read at the cell the POINT is in (floor(p)): its 3 x 3 (the warp keeps the blend's 2 x 2
 *  inside it); `mask2` = the s2 bit above, same layout, kept for the same-page A/B (variant 'prev'; uploaded only when that runs). */
export function gpWindowMask(data: Uint8Array, mask: Uint8Array, w: number, h: number, mask2?: Uint8Array) {
  const wc = w * 4, hc = h * 2, mw = wc >> 3
  const nib = (ci: number, cj: number) => ci < 0 || cj < 0 || ci >= wc || cj >= hc ? 0 : (data[((cj >> 1) * w + (ci >> 2)) * 4 + (ci & 3)] >> ((cj & 1) * 4)) & 15
  const same = (v: number, i0: number, i1: number, j0: number, j1: number) => {
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (nib(i, j) !== v) return false
    return true
  }
  mask.fill(0); mask2?.fill(0)
  for (let cj = 0; cj < hc; cj++) for (let ci = 0; ci < wc; ci++) {
    const v = nib(ci, cj), o = cj * mw + (ci >> 3), bit = 1 << (ci & 7)
    if (same(v, ci - 1, ci + 1, cj - 1, cj + 1)) mask[o] |= bit   // s4: the 3 x 3 round the cell a point is IN
    if (mask2 && same(v, ci - 1, ci + 2, cj - 1, cj + 2)) mask2[o] |= bit   // s2: the 4 x 4 round floor(p - 0.5) (variant 'prev')
  }
}
/** the paint's dissolve ring round the camera [r0, r1] (m): past r1 the ground wears no paint; between, a speckled fade. r1 is the
 *  nearest a window edge can be (a camera up to GPW_STEP_M off centre, less the 2 cells the soft read reaches), so the edge itself is
 *  never drawn and a re-centre changes no pixel. r1 sits past the fog far (GPW_REACH_M > GPW_STEP_M + 2 cells): only the fogged
 *  screen corners (where the view depth is less than the distance) ever show the fade. */
export function gpFadeR(win: GpWindow): [number, number] {
  const r1 = Math.min(win.wc, win.hc) * win.cell / 2 - GPW_STEP_M - 2 * win.cell
  return [r1 - 30, r1]
}
/** true when the camera at (x, z) has walked GPW_STEP_M from the window's centre (either axis): time to re-centre */
export function gpWindowStale(win: GpWindow, x: number, z: number): boolean {
  const cx = win.x0 + win.wc * win.cell / 2, cz = win.z0 + win.hc * win.cell / 2
  return Math.abs(x - cx) > GPW_STEP_M || Math.abs(z - cz) > GPW_STEP_M
}

const fr = (v: number) => v - Math.floor(v)
function gpH(x: number, y: number) {
  let a = fr(x * 0.1031), b = fr(y * 0.1031), c = fr(x * 0.1031)
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d
  return fr((a + b) * c)
}
function gpN(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g)
  const m = (p: number, q: number, t: number) => p + (q - p) * t
  return m(m(gpH(i, j), gpH(i + 1, j), f), m(gpH(i, j + 1), gpH(i + 1, j + 1), f), g)
}
/** the JS twin of GP_GLSL's gpPick over a groundPaintTexture result: [terrain code, path 0/1] at world (x, z) */
export function gpPick(t: NonNullable<ReturnType<typeof groundPaintTexture>>, x: number, z: number): [number, number] {
  return pickAt(t.x0, t.z0, t.cell, t.w, t.h, (ci, cj) => { const o = (cj * t.w + ci) * 4; return [t.data[o], t.data[o + 1]] }, x, z)
}
/** M445: the JS twin of GP_GLSL_WIN's gpPick over a packed window (gpPaintWindow) */
export function gpPickWin(win: GpWindow, x: number, z: number): [number, number] {
  const g0x = Math.floor((x - win.x0) / win.cell), g0z = Math.floor((z - win.z0) / win.cell)   // M445 s2: the SAME-HERE mask (gpPickW; s4: the cell the point is in, R)
  if (g0x >= 0 && g0z >= 0 && g0x < win.wc && g0z < win.hc && (win.mask[g0z * (win.wc >> 3) + (g0x >> 3)] >> (g0x & 7)) & 1) {
    const v = (win.data[((g0z >> 1) * win.w + (g0x >> 2)) * 4 + (g0x & 3)] >> ((g0z & 1) * 4)) & 15; return [v & 7, v & 8 ? 1 : 0]
  }
  return pickAt(win.x0, win.z0, win.cell, win.wc, win.hc, (ci, cj) => {
    const v = (win.data[((cj >> 1) * win.w + (ci >> 2)) * 4 + (ci & 3)] >> ((cj & 1) * 4)) & 15
    return [v & 7, v & 8 ? 1 : 0]
  }, x, z)
}
function pickAt(x0: number, z0: number, cell: number, W: number, H: number, read: (ci: number, cj: number) => [number, number], x: number, z: number): [number, number] {
  const wv = [gpN(x * 0.45 + 3.1, z * 0.45 + 3.1) - 0.5, gpN(x * 0.45 + 17.7, z * 0.45 + 17.7) - 0.5]
  const gx = (x - x0) / cell - 0.5 + wv[0] * GP_WARP, gz = (z - z0) / cell - 0.5 + wv[1] * GP_WARP
  const i0 = Math.floor(gx), j0 = Math.floor(gz); let f = gx - i0, g = gz - j0; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g)
  const w = [(1 - f) * (1 - g), f * (1 - g), (1 - f) * g, f * g], tc = [0, 0, 0, 0]; let P = 0, T = 0
  for (let k = 0; k < 4; k++) {
    const ci = i0 + (k % 2), cj = j0 + (k >> 1)
    if (ci < 0 || cj < 0 || ci >= W || cj >= H) continue
    const [a, b] = read(ci, cj); tc[k] = a; if (b > 0) P += w[k]; if (tc[k] > 0) T += w[k]
  }
  // M445 s2: the FAST read's order (GP_GLSL): no paint -> 0 before the cut noise; the cut only on a rim; the vote only where terrain shows
  if (T <= 0.09 && P <= 0.09) return [0, 0]
  const tIn = T > 0.09 && T < 0.91, pIn = P > 0.09 && P < 0.91
  const cut = tIn || pIn ? 0.5 + (gpN(x * 1.3 + 7.3, z * 1.3 + 7.3) - 0.5) * GP_CUT_N + (gpN(x * 3.7 + 11.1, z * 3.7 + 11.1) - 0.5) * GP_CUT_G : 0.5
  const tOn = tIn ? T > cut : T >= 0.91, pOn = pIn ? P > cut : P >= 0.91
  let best = 0, bw = 0
  if (tOn) for (let k = 0; k < 4; k++) { if (!tc[k]) continue; let s = 0; for (let m = 0; m < 4; m++) if (tc[m] === tc[k]) s += w[m]; if (s > bw) { bw = s; best = tc[k] } }
  return [best, pOn ? 1 : 0]
}
