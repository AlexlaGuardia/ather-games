'use client'
// THE GROUND LOOK A/B (Alex 11-15: "id like to talk about texturing the game a bit" → "yea lets check it out").
// Three looks for the open world's ground, flipped with K on the SAME ground so the comparison is honest:
//   flat  — what shipped: flat-shaded Lambert, colour per vertex
//   toon  — the voxel world's cartoon idea on that same colour: the sun's light banded to three steps, shadows a
//           cooler lift instead of a darker grey
//   tiles — toon + the VOXEL WORLD'S OWN PIXEL TILES (voxel3d/tex/tiles.ts › paintFor, painted in code, not files):
//           grass, forest loam, path, stone, sand, subsoil, projected from above at 2 m a tile, crisp up close
//           (NEAREST) and mipmapped far off, every tile cell turned one of eight ways off a hash so 2 m does not
//           repeat, and TINTED toward the ground's own vertex colour so the Ather keeps its soft palette and the
//           tile carries texture, not hue.
// One material per look, shared by every ground mesh (plot, valley, Wilds): a look change is a material swap,
// never a geometry rebuild. Each ground geometry carries `aLayer` (which tile); it is a FLAT varying, so a mesh that
// shares vertices (the continent's chunks) takes one tile per triangle instead of blending through the indices between.
// The flat look ignores it.

import { useSyncExternalStore } from 'react'
import * as THREE from 'three'
import { paintFor, TOP } from '../../voxel3d/tex/tiles'
import { MAT } from '../../voxel/depth'
import { groundPaintTextureOnce, GP_GLSL_WIN, GP_GLSL_WIN_REF, gpPaintWindow, gpWindowCells, gpWindowStale, gpFadeR, type GpTex, type GpWindow, type GroundPaint } from './ground-paint'   // M367 s1 (s3: the soft read; M445: a packed window round the camera)
import { fogFarOf } from './draw-range'
import { qualityTier } from '../shared/quality'
import { calmNoise, CALM_RES, COMIC_CELL_M, COMIC_DENS, comicDensity, defaultGrass2Weights, dominantShare, groundCalm, groundComic, grass2Tint, grass2Url, WMAP_RES, WMAP_M } from './ground2-weights'

export type Look = 'flat' | 'toon' | 'tiles'
export const LOOKS: Look[] = ['flat', 'toon', 'tiles']
/** Which tile a ground triangle wears (the `aLayer` attribute). */
/** `void` (6, Alex 11-23): a Wilds cloud void's floor, untextured: no tile, just its matte near-black vertex colour (void-look.tsx) */
export const GROUND = { grass: 0, loam: 1, path: 2, stone: 3, sand: 4, soil: 5, void: 6 } as const
const LAYER_MATS = [MAT.TOPSOIL, MAT.FOREST_LOAM, MAT.PATH, MAT.STONE, MAT.SAND, MAT.SUBSOIL]
const TILE_PX = 32
export const TILE_M = 2

// ── the look, as a tiny store (URL ?look= wins, then the last pick on this browser, then TILES) ────────────────
// ★ Alex 11-15, walking all three: "the tiles + toon is the best of the three" → tiles is the default. K and ?look=
// stay as a desktop dev toggle (Alex: "the dev options i only use on desktop anyway").
const KEY = 'ather.look2'   // a new key: a pick saved during the A/B (flat by default then) must not pin anyone to flat
let look: Look = 'tiles', shownAt = 0
const subs = new Set<() => void>()
if (typeof window !== 'undefined') {
  try {
    const q = new URLSearchParams(location.search).get('look') as Look | null
    const saved = localStorage.getItem(KEY) as Look | null
    look = q && LOOKS.includes(q) ? q : saved && LOOKS.includes(saved) ? saved : 'tiles'
  } catch { /* private window */ }
}
export function cycleLook(): Look {
  look = LOOKS[(LOOKS.indexOf(look) + 1) % LOOKS.length]; shownAt = Date.now()
  try { localStorage.setItem(KEY, look) } catch { /* private window */ }
  subs.forEach(f => f())
  setTimeout(() => subs.forEach(f => f()), 2600)   // let the chip fade
  return look
}
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useLook = () => useSyncExternalStore(subscribe, () => look, () => 'tiles' as Look)
const useShownAt = () => useSyncExternalStore(subscribe, () => shownAt, () => 0)

// ── the tiles ────────────────────────────────────────────────────────────────────────────────────────────────
const toLin = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
let tiles: { tex: THREE.DataArrayTexture; mean: THREE.Vector3[] } | null = null
function groundTiles() {
  if (tiles) return tiles
  const n = LAYER_MATS.length, px = TILE_PX * TILE_PX, data = new Uint8Array(px * 4 * n), mean: THREE.Vector3[] = []
  LAYER_MATS.forEach((m, k) => {
    const t = paintFor(m, TOP, TILE_PX); data.set(t, k * px * 4)
    let r = 0, g = 0, b = 0
    for (let i = 0; i < px; i++) { r += toLin(t[i * 4]); g += toLin(t[i * 4 + 1]); b += toLin(t[i * 4 + 2]) }
    mean.push(new THREE.Vector3(r / px, g / px, b / px))
  })
  const tex = new THREE.DataArrayTexture(data, TILE_PX, TILE_PX, n)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.generateMipmaps = true; tex.needsUpdate = true
  tiles = { tex, mean }
  return tiles
}

// ── M286 s2: GROUND2, the grass MIX (?ground2=1, default OFF for everyone) ───────────────────────────────────
// Alex 12-02 picked B (stylised clumps) and asked for a MIX of four grass tiles that fit together: clumps, empty (just
// the green), light (sparse tufts), stones. All four are Blender renders on ONE base green at today's grass mean
// (tools/art/m286/grass2_{render,compose}.py), shipped as one 1024x4096 webp strip = a 4-layer array texture.
// Which variant shows where is a per-zone RGBA WEIGHT MAP in world space (R clumps, G empty, B light, A stones),
// read by the shader with linear filtering + a noise wobble, so transitions are soft and never square; it repeats
// over a zone (the default fill is periodic). M367's Creative brush writes into `GroundWeightMap.data` + `markDirty()`.
// Only the grass layer's TOP faces change; path / loam / stone / cliff skirts keep today's tiles.
// M286 s3: ?ground2=A|B|C picks a tuft-SHAPE concept strip instead (grass2Url); ?ground2=1 stays the s2 strip.
export const GRASS2_URL = typeof window !== 'undefined' ? (() => { try { return grass2Url(new URLSearchParams(location.search).get('ground2')) } catch { return null } })() : null
export const GROUND2 = !!GRASS2_URL
/** M286 s3b: the vertex-tint share on grass2 texels (A/B/C 0.3, s2 0.7) */
const GRASS2_TINT = typeof window !== 'undefined' ? (() => { try { return grass2Tint(new URLSearchParams(location.search).get('ground2')) } catch { return 0.7 } })() : 0.7
export const GRASS2_TILE_M = 4
const G2_PX = 1024
export class GroundWeightMap {
  readonly tex: THREE.DataTexture
  constructor(readonly zone: string, readonly data: Uint8Array, readonly res = WMAP_RES, readonly sizeM = WMAP_M, readonly originX = 0, readonly originZ = 0) {
    this.tex = new THREE.DataTexture(data, res, res, THREE.RGBAFormat)
    this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter
    this.tex.wrapS = this.tex.wrapT = THREE.RepeatWrapping; this.tex.needsUpdate = true
  }
  /** after writing `data` (the M367 brush): re-upload */
  markDirty() { this.tex.needsUpdate = true }
}
const wmaps = new Map<string, GroundWeightMap>()
export function groundWeightMap(zone = 'default'): GroundWeightMap {
  let m = wmaps.get(zone)
  if (!m) { m = new GroundWeightMap(zone, defaultGrass2Weights()); wmaps.set(zone, m) }
  return m
}
// one uniform set, shared by every compiled ground program: a swap of `.value` reaches them all
const G2U = {
  uGrass2: { value: null as THREE.DataArrayTexture | null },
  uG2On: { value: 0 },
  uG2TileM: { value: GRASS2_TILE_M },
  uG2Tint: { value: GRASS2_TINT },
  uWMap: { value: null as THREE.DataTexture | null },
  uWRect: { value: new THREE.Vector4(0, 0, WMAP_M, WMAP_M) },
}
/** The zone whose weight map the ground reads (M367 calls this on zone change; 'default' until then). */
export function activateGroundZone(zone = 'default') {
  const m = groundWeightMap(zone)
  G2U.uWMap.value = m.tex; G2U.uWRect.value.set(m.originX, m.originZ, m.sizeM, m.sizeM)
}
let g2Loading = false
function loadGrass2() {
  if (g2Loading || typeof window === 'undefined') return
  g2Loading = true
  activateGroundZone()
  // placeholder until the strip lands (uG2On stays 0, so today's grass shows meanwhile)
  G2U.uGrass2.value = new THREE.DataArrayTexture(new Uint8Array([79, 156, 58, 255]), 1, 1, 1)
  const img = new Image()
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = G2_PX; c.height = G2_PX * 4
    const g = c.getContext('2d', { willReadFrequently: true }); if (!g) return
    g.drawImage(img, 0, 0, G2_PX, G2_PX * 4)
    const data = new Uint8Array(g.getImageData(0, 0, G2_PX, G2_PX * 4).data.buffer)   // rows stacked = layers stacked
    const tex = new THREE.DataArrayTexture(data, G2_PX, G2_PX, 4)
    tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.generateMipmaps = true; tex.anisotropy = 2; tex.needsUpdate = true
    G2U.uGrass2.value = tex; G2U.uG2On.value = 1
    // read by scripts/m286g2-ground-check.mts: the strip landed and which variants lead the active map
    ;(window as unknown as { __ground2?: unknown }).__ground2 = { loaded: true, url: GRASS2_URL, layers: tex.image.depth, px: tex.image.width, shares: dominantShare(groundWeightMap().data),
      /** same-page A/B for the check: the mix off (today's grass) without a reload */ on: (v: boolean) => { G2U.uG2On.value = v ? 1 : 0 } }
  }
  img.src = GRASS2_URL ?? ''
}
const G2_DECL = '\nuniform highp sampler2DArray uGrass2;\nuniform float uG2On;\nuniform float uG2TileM;\nuniform float uG2Tint;\nuniform sampler2D uWMap;\nuniform vec4 uWRect;\n' +
  'vec2 g2r(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }\n'
// runs inside F_TILE's block (p, gn, L, t in scope); swaps `t` for the weighted mix of the four grass variants
const G2_BODY = [
  '  float g2Tint = uTint;',
  '  if (uG2On > 0.5 && L == 0 && abs(gn.y) > 0.5) {',
  '    vec2 wp = vWPos.xz;',
  '    vec4 w = texture(uWMap, (wp - uWRect.xy) / uWRect.zw);',
  // the noise is the weight map itself read on two other scales (two fetches, cheaper than hashed value noise):
  // a ~3 m wobble pushes the bilinear edges into organic ones, then a cube sharpens the cross-fade (less mud)
  '    vec4 nzA = texture(uWMap, wp * 0.0251 + vec2(0.31, 0.77)), nzB = texture(uWMap, wp * 0.0713 + vec2(0.62, 0.13));',
  '    float nz = (nzA.x - nzA.y) + 0.5 * (nzB.z - nzB.x);',
  '    w = max(w + vec4(nz, -nz, 0.6 * nz, -0.4 * nz) * 0.45, 0.0);',
  '    w = w * w * w; w /= max(dot(w, vec4(1.0)), 1e-4);',
  // each variant on its own turned + offset lattice, so no two repeat together; a variant under 3% is not sampled
  '    vec2 q0 = wp / uG2TileM, gx = dFdx(q0), gy = dFdy(q0);',
  '    vec4 acc = vec4(0.0);',
  '    if (w.x > 0.03) {',
  '      vec2 qb = g2r(q0, 1.17) * 0.93 + vec2(0.5, 0.21);',
  // the clumps also blend with themselves on a second lattice (stochastic: breaks the 4 m repeat)
  '      float sb = smoothstep(0.3, 0.7, nzA.z);',
  '      vec4 c0 = sb < 0.99 ? textureGrad(uGrass2, vec3(q0, 0.0), gx, gy) : vec4(0.0);',
  '      if (sb > 0.01) c0 = mix(c0, textureGrad(uGrass2, vec3(qb, 0.0), g2r(gx, 1.17) * 0.93, g2r(gy, 1.17) * 0.93), sb);',
  '      acc += c0 * w.x;',
  '    }',
  '    if (w.y > 0.03) { vec2 q = g2r(q0, 0.61) + vec2(0.37, 0.71); acc += textureGrad(uGrass2, vec3(q, 1.0), g2r(gx, 0.61), g2r(gy, 0.61)) * w.y; }',
  '    if (w.z > 0.03) { vec2 q = g2r(q0, 1.93) + vec2(0.13, 0.52); acc += textureGrad(uGrass2, vec3(q, 2.0), g2r(gx, 1.93), g2r(gy, 1.93)) * w.z; }',
  '    if (w.w > 0.03) { vec2 q = g2r(q0, 2.71) + vec2(0.83, 0.29); acc += textureGrad(uGrass2, vec3(q, 3.0), g2r(gx, 2.71), g2r(gy, 2.71)) * w.w; }',
  '    t = acc / max(acc.a, 1e-4); g2Tint = uG2Tint;',
  '  }',
].join('\n')

// ── M286 s4a: CALM GROUND (?ground2=calm, default OFF for everyone; Alex 12-03 RESET) ──────────────────────────────
// The ground must be the quietest thing on screen. Texture only, no blades. On TOP faces the tile's pixel pattern goes:
// grass / loam / soil take no tile detail at all; path / stone / sand keep a BLURRED tile (3 mips down) at half contrast.
// The base colour is the same mean the live look lands on (0.3 tile mean + 0.7 vertex colour), so each biome keeps its
// colour; on it go (1) two MACRO noise fields (~6-12 m patches) that nudge hue between three close greens (warm / base /
// cool) and brightness +-11%, (2) two soft mid fields (~2-4 m) at +-4.5%, all read from ONE 64 px noise
// texture on turned world scales (no tile lattice, so no visible repeat), and (3) a gentle tone change with distance
// (desaturate + cool a little past ~30 m). Cliff skirts keep today's tiles. Docs: docs/looks/m286-calm-2026-12-03/notes.md.
export const GROUND_CALM = typeof window !== 'undefined' ? (() => { try { return groundCalm(new URLSearchParams(location.search).get('ground2')) } catch { return false } })() : false
const CU = {
  uCalm: { value: 1 },
  uCalmNoise: { value: null as THREE.DataTexture | null },
}
function calmTexture() {
  if (CU.uCalmNoise.value) return
  const tex = new THREE.DataTexture(calmNoise(), CALM_RES, CALM_RES, THREE.RGBAFormat)
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.needsUpdate = true
  CU.uCalmNoise.value = tex
  if (typeof window !== 'undefined') (window as unknown as { __groundCalm?: unknown }).__groundCalm = { px: CALM_RES, bytes: CALM_RES * CALM_RES * 4,
    /** same-page A/B for the check: calm off (today's tiles) without a reload */ on: (v: boolean) => { CU.uCalm.value = v ? 1 : 0 } }
}
const CALM_DECL = '\nuniform float uCalm;\nuniform sampler2D uCalmNoise;\n' +
  'vec2 cr(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }\n'
// replaces F_TILE's mix line (p, f, gn, L, t, tinted, W in scope)
const CALM_MIX = [
  '  if (uCalm > 0.5 && abs(gn.y) > 0.5) {',
  '    vec2 wp = vWPos.xz;',
  '    vec3 base = mix(uMean[L], diffuseColor.rgb, uTint);',
  // grass (0), loam (1), soil (5): no tile detail; path / stone / sand: the tile 3 mips down at half contrast
  '    float det = 1.0;',
  '    if (L >= 2 && L <= 4) { vec4 tb = textureGrad(uTiles, vec3(f, float(L)), dFdx(p) * 8.0, dFdy(p) * 8.0); det = mix(1.0, dot(tb.rgb, W) / max(dot(uMean[L], W), 1e-3), 0.5); }',
  '    float m1 = texture(uCalmNoise, wp / 53.0).r;',
  '    float m2 = texture(uCalmNoise, cr(wp, 0.83) / 31.0 + vec2(0.37, 0.11)).g;',
  '    float d1 = texture(uCalmNoise, cr(wp, 2.11) / 17.0 + vec2(0.71, 0.53)).b;',
  '    float d2 = texture(uCalmNoise, cr(wp, 1.37) / 11.0 + vec2(0.19, 0.83)).a;',
  // hue: three close greens (warm-yellow / base / cool); grass takes the full nudge, the rest a third of it
  '    float hk = L == 0 ? 1.0 : 0.35;',
  '    float h = smoothstep(0.25, 0.75, m1);',
  '    vec3 hue = mix(vec3(1.10, 1.03, 0.80), vec3(0.90, 1.0, 1.10), h);',
  '    vec3 col = base * mix(vec3(1.0), hue, hk);',
  // brightness: macro +-6%, mid +-3% (no high frequency)
  '    col *= 1.0 + (m2 - 0.5) * 0.22 + ((d1 - 0.5) * 0.6 + (d2 - 0.5) * 0.4) * 0.09;',
  '    col *= det;',
  // distance: a gentle tone change past ~30 m (desaturate a quarter, a touch cooler)
  '    float fd = smoothstep(30.0, 140.0, distance(vWPos, cameraPosition)) * 0.25;',
  '    col = mix(col, vec3(dot(col, W)) * vec3(0.97, 1.0, 1.05), fd);',
  '    diffuseColor.rgb = col;',
  '  } else {',
].join('\n')   // + today's mix line (G2_MIX) + '}' at the splice

// ── M286 s5: COMIC GROUND (?ground2=comic|comicA|comicB; Alex 12-03 ~14:2x) ── M445 (Alex 12-07): the comic MIX is the DEFAULT for
// everyone so the published paint layer (streets) shows in 3D; ?ground2=0|off|tiles = the old tile ground (groundComic).
// "my issue was with the blades but what if we went for a comic book look instead of realism ... very minimal on how much we
// put on each tile". Flat cel fill + a FEW ink marks, nothing else. On TOP faces of every ground layer:
//   (1) the base colour = the live mean (0.3 tile mean + 0.7 vertex colour), NO tile pixels at all (flat fill);
//   (2) three flat colour BANDS (shade / base / light) cut from one world-space macro field (~10-15 m patches, the calm 64 px
//       noise) with a hard, anti-aliased edge: cel shapes, not a gradient;
//   (3) sparse INK MARKS from a world-space cell scatter (no texture, no lattice repeat): one mark at most per ~1.5 m cell,
//       ~10-20% of cells (COMIC_DENS), jittered + turned per cell. Grass: hatch ticks (A) / tiny V tufts + dots (B) / both
//       (comic); path: pebble outlines; stone: a crack; loam / soil: a dash; sand: dots. Thin, dark-cool, half opacity, and
//       they FADE OUT once a line would be thinner than ~a pixel (no far shimmer). ?gmarks=<0..3> scales the count.
// Cliff skirts keep today's tiles. Cost: no new texture (reuses calm's 16 KB noise), a few hashes + <= 3 segment SDFs.
const COMIC_MODE = typeof window !== 'undefined' ? (() => { try { return groundComic(new URLSearchParams(location.search).get('ground2')) } catch { return -1 } })() : -1
export const GROUND_COMIC = COMIC_MODE >= 0
const COMIC_DENS_Q = typeof window !== 'undefined' ? (() => { try { return comicDensity(new URLSearchParams(location.search).get('gmarks')) } catch { return 1 } })() : 1
const KU = {
  uComic: { value: 1 },
  uComicMode: { value: Math.max(0, COMIC_MODE) },
  uComicDens: { value: COMIC_DENS_Q },
  // M367 s1: the World Builder's paint layer (ground-paint.ts): R = terrain code, G = path code, one texel a GP_CELL cell
  uGP: { value: null as THREE.DataTexture | null },
  uGPOn: { value: 0 },
  uGPRect: { value: new THREE.Vector4(0, 0, 1, 1) },
  // M445: the camera (xz) + the paint's dissolve ring [r0, r1] (gpFadeR): the window's edge is never drawn
  uGPFade: { value: new THREE.Vector4(0, 0, 1e9, 2e9) },
  // M445 s2: the window's SAME-HERE mask (gpWindowMask, R8, one bit a cell) + the same-page A/B switch (1 = the pre-s2 read)
  uGPM: { value: null as THREE.DataTexture | null },
  uKVar: { value: 0 },
  // M445 s4: the s2 mask (GpWindow.mask2), uploaded only while variant 'prev' (the s3 read) runs: the shipped page carries 8 KB, not 16
  uGPM2: { value: null as THREE.DataTexture | null },
}
// M445 paint window: the full layer's texture stays on the CPU (shared with the maps); the GPU holds a packed window of it
let GP_FULL: GpTex | null = null, GP_WIN: GpWindow | null = null, GP_N = 0, GP_CELLS = 0, GP_RECENTRES = 0
function gpDebug() {
  ;(window as unknown as { __groundPaint?: unknown }).__groundPaint = { cells: GP_CELLS, on: KU.uGPOn.value, rect: KU.uGPRect.value.toArray(),
    full: GP_FULL ? [GP_FULL.x0, GP_FULL.z0, GP_FULL.w * GP_FULL.cell, GP_FULL.h * GP_FULL.cell] : null, win: GP_WIN ? [GP_WIN.wc, GP_WIN.hc] : null,
    texBytes: GP_WIN ? GP_WIN.data.length + GP_WIN.mask.length : 0, recentres: GP_RECENTRES, fade: KU.uGPFade.value.toArray() }
}
/** M445: keep the paint window round the camera at (x, z): re-pack + re-upload (texSubImage, ~32 KB) once it has walked GPW_STEP_M,
 *  or when the tier's fog (so the window size) changed. Runs from the comic ground material's onBeforeRender (every frame). */
function gpFollow(x: number, z: number) {
  KU.uGPFade.value.x = x; KU.uGPFade.value.y = z
  if (!GP_FULL) return
  const n = gpWindowCells(fogFarOf(qualityTier()), GP_FULL.cell)
  if (GP_WIN && GP_N === n && !gpWindowStale(GP_WIN, x, z)) return
  gpPack(x, z, n)
}
/** re-pack the window centred on (x, z) (the camera; the check's winAt hook may put it anywhere the camera's step allows) */
function gpPack(x: number, z: number, n: number) {
  if (!GP_FULL) return
  const same = !!GP_WIN && GP_N === n
  GP_WIN = gpPaintWindow(GP_FULL, x, z, n, same ? GP_WIN : null); GP_N = n; GP_RECENTRES++
  const old = KU.uGP.value, oldM = KU.uGPM.value
  if (same && old && old !== GP_EMPTY && oldM && oldM !== GP_EMPTY_M) { old.needsUpdate = true; oldM.needsUpdate = true; if (KU.uGPM2.value && KU.uGPM2.value !== GP_EMPTY_M) KU.uGPM2.value.needsUpdate = true }
  else {
    const tex = new THREE.DataTexture(GP_WIN.data, GP_WIN.w, GP_WIN.h, THREE.RGBAFormat)
    tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true
    const mt = new THREE.DataTexture(GP_WIN.mask, GP_WIN.wc >> 3, GP_WIN.hc, THREE.RedFormat)
    mt.magFilter = mt.minFilter = THREE.NearestFilter; mt.generateMipmaps = false; mt.unpackAlignment = 1; mt.needsUpdate = true
    KU.uGP.value = tex; KU.uGPM.value = mt
    if (KU.uGPM2.value && KU.uGPM2.value !== GP_EMPTY_M) { KU.uGPM2.value.dispose(); KU.uGPM2.value = GP_EMPTY_M }
    if (old && old !== GP_EMPTY) old.dispose()
    if (oldM && oldM !== GP_EMPTY_M) oldM.dispose()
  }
  KU.uGPRect.value.set(GP_WIN.x0, GP_WIN.z0, GP_WIN.wc * GP_WIN.cell, GP_WIN.hc * GP_WIN.cell)
  const [r0, r1] = gpFadeR(GP_WIN); KU.uGPFade.value.z = r0; KU.uGPFade.value.w = r1
  gpDebug()
}
let GP_EMPTY: THREE.DataTexture | null = null, GP_EMPTY_M: THREE.DataTexture | null = null
/** M445 s4: upload the window's s2 mask (variant 'prev' only; a re-pack drops it back to the empty one until 'prev' asks again) */
function gpMask2() {
  if (!GP_WIN || (KU.uGPM2.value && KU.uGPM2.value !== GP_EMPTY_M)) return
  const t2 = new THREE.DataTexture(GP_WIN.mask2, GP_WIN.wc >> 3, GP_WIN.hc, THREE.RedFormat)
  t2.magFilter = t2.minFilter = THREE.NearestFilter; t2.generateMipmaps = false; t2.unpackAlignment = 1; t2.needsUpdate = true; KU.uGPM2.value = t2
}
/** M367 s1: the map's comic-ground paint (the published layer's `gpaint`). Comic ground only: with the comic ground off this does
 *  nothing (the default ground's program and uniforms never see it). Returns the cells it holds. */
export function setGroundPaint(m: GroundPaint | null | undefined): number {
  if (!GROUND_COMIC || typeof window === 'undefined') return 0
  GP_EMPTY ??= new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat)
  if (!GP_EMPTY_M) { GP_EMPTY_M = new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat); GP_EMPTY_M.unpackAlignment = 1; GP_EMPTY_M.needsUpdate = true }
  KU.uGPM2.value ??= GP_EMPTY_M
  const t = m ? groundPaintTextureOnce(m) : null   // M398 s1: one build shared with the maps' streets (CPU only since M445)
  const old = KU.uGP.value
  GP_FULL = t; GP_WIN = null; GP_N = 0
  if (!t && KU.uGPM2.value && KU.uGPM2.value !== GP_EMPTY_M) { KU.uGPM2.value.dispose(); KU.uGPM2.value = GP_EMPTY_M }
  if (!t) { const oldM = KU.uGPM.value; KU.uGP.value = GP_EMPTY; KU.uGPM.value = GP_EMPTY_M; KU.uGPOn.value = 0; if (old && old !== GP_EMPTY) old.dispose(); if (oldM && oldM !== GP_EMPTY_M) oldM.dispose() }
  else { KU.uGPOn.value = 1; gpFollow(KU.uGPFade.value.x, KU.uGPFade.value.y) }   // the window lands round the last camera (gpFollow disposes the old one); the next frame re-centres it
  GP_CELLS = m ? Object.keys(m).length : 0
  gpDebug()
  return GP_CELLS
}
function comicSetup() {
  calmTexture()
  if (!KU.uGP.value) setGroundPaint(null)   // M367 s1: a 1x1 empty paint until a layer lands
  if (typeof window !== 'undefined') (window as unknown as { __groundComic?: unknown }).__groundComic = { mode: COMIC_MODE, dens: COMIC_DENS_Q, noiseBytes: CALM_RES * CALM_RES * 4,
    /** same-page A/B for the check: comic off (today's tiles) without a reload */ on: (v: boolean) => { KU.uComic.value = v ? 1 : 0 },
    /** M445 s2: the paint read on/off WITHOUT dropping the layer (the shader-split check's 'nopaint' state) */ gpOn: (v: boolean) => { KU.uGPOn.value = v && GP_FULL ? 1 : 0 },
    /** M445 s2: same-page A/B of the paint read: 'old' = the pre-s2 read (gpPickRef), '' = the shipped one */ variant: (v: string) => { KU.uKVar.value = KVAR[v] ?? 0; if (v === 'prev') gpMask2() }, variants: Object.keys(KVAR),
    /** M367 s1: hand the ground a paint layer on this page (the check's garden A/B; the game uses the live layer) */ paint: (m: GroundPaint | null) => setGroundPaint(m),
    /** M445: re-centre the paint window on (x, z) without moving the camera (the seam check's worst case: the window as far off as a walk leaves it) */
    winAt: (x: number, z: number) => { if (GP_FULL) gpPack(x, z, GP_N || gpWindowCells(fogFarOf(qualityTier()), GP_FULL.cell)); return GP_RECENTRES } }
}
// M445 s3 (world-M445s3 12-08): the shader-split check's variants (scripts/m445-shader-split.mts): which part of the paint path costs.
// 'readonly' = the shipped read, answer dropped (read cost alone); 'const' = no read, every ring px a path (the downstream mix alone);
// 'mask' = the same-here mask hit, no gpPick fallback on the rim. Timing only: 'const' and 'mask' do not draw the same picture.
// 'prev' = the s3 shipped read (gpPickW1: the s2 4 x 4 mask bit + the 4-fetch rim read), the A/B for s4's gpPickW (the 3 x 3 mask at
// the point's own cell + the deduped rim read); 'm3' = the s4 mask over the s3 rim read (which of the two s4 cuts pays).
const KVAR: Record<string, number> = { old: 1, readonly: 2, const: 3, mask: 4, prev: 5, m3: 6 }
const GP_MASK_ONLY = 'vec2 gpMaskOnly(sampler2D t, sampler2D m, vec4 rect, vec2 wp) {\n' +
  '  ivec2 sz = textureSize(t, 0) * ivec2(4, 2); ivec2 c = ivec2(floor((wp - rect.xy) / (rect.z / float(sz.x))));\n' +
  '  if (c.x >= 0 && c.y >= 0 && c.x < sz.x && c.y < sz.y && ((int(texelFetch(m, ivec2(c.x >> 3, c.y), 0).r * 255.0 + 0.5) >> (c.x & 7)) & 1) != 0) return gpwQ(t, c).xy;\n' +
  '  return vec2(0.0);\n}\n'
const glf = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(v))
const COMIC_DECL = '\nuniform float uComic;\nuniform float uComicMode;\nuniform float uComicDens;\nuniform sampler2D uCalmNoise;\nuniform sampler2D uGP;\nuniform float uGPOn;\nuniform vec4 uGPRect;\nuniform vec4 uGPFade;\nuniform sampler2D uGPM;\nuniform sampler2D uGPM2;\nuniform float uKVar;\n' +
  'vec2 cr(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }\n' +
  'float kh(vec2 c) { vec3 p3 = fract(vec3(c.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }\n' +
  'float kseg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }\n' +
  GP_GLSL_WIN + GP_GLSL_WIN_REF + GP_MASK_ONLY +   // M445 s2: + the pre-s2 read for the same-page A/B; M367 s3: the paint's soft round read (ground-paint.ts; the Fly preview runs the same over the full texture); M445: the packed window
  'const float KDENS[6] = float[6](' + COMIC_DENS.map(glf).join(', ') + ');\n' +
  'const float KCELL[6] = float[6](' + COMIC_CELL_M.map(glf).join(', ') + ');\n'
// replaces F_TILE's mix line (p, f, gn, L, t, tinted, W in scope)
const COMIC_MIX = [
  '  if (uComic > 0.5 && abs(gn.y) > 0.5) {',
  '    vec2 wp = vWPos.xz;',
  // M367 s1: a painted cell wears the painted ground (paths over terrain); L is shadowed for the rest of the block
  '    int gpL = L; float gpBand = -1.0;',
  '    if (uGPOn > 0.5) {',
  '      vec2 gm = vec2(4.0 * uGPRect.z / float(textureSize(uGP, 0).x * 4)), gr = wp - uGPRect.xy;',   // M445: 4 cells a texel across   // M367 s3: a 4-cell rim (the soft edge reaches past the box)
  '      if (gr.x >= -gm.x && gr.y >= -gm.y && gr.x < uGPRect.z + gm.x && gr.y < uGPRect.w + gm.y) {',
  '        float gd = length(wp - uGPFade.xy); vec2 gq = vec2(0.0);',   // M445: the dissolve ring round the camera (gpFadeR): the window edge is never drawn
  '        if (gd < uGPFade.w) {',   // M445 s2: past the ring there is no read at all (it was read, then dropped)
  '          if (uKVar < 0.5) gq = gpPickW(uGP, uGPM, uGPRect, wp);',   // M445 s2: the mask first (gpPickW)
  '          else if (uKVar < 1.5) gq = gpPickRef(uGP, uGPRect, wp);',   // 'old' = the pre-s2 read
  '          else if (uKVar < 2.5) { gq = gpPickW(uGP, uGPM, uGPRect, wp); gq = gq.x + gq.y > 1e3 ? gq : vec2(0.0); }',   // M445 s3 'readonly': the read runs, its answer is dropped
  '          else if (uKVar < 3.5) gq = vec2(0.0, 1.0);',   // M445 s3 'const': no read, a path everywhere in the ring (the downstream mix alone)
  '          else if (uKVar < 4.5) gq = gpMaskOnly(uGP, uGPM, uGPRect, wp);',
  '          else if (uKVar < 5.5) gq = gpPickW1(uGP, uGPM2, uGPRect, wp);',   // M445 s4 'prev' = the s3 read whole (s2 mask bit + the 4-fetch rim read)
  '          else gq = gpPickWm(uGP, uGPM, uGPRect, wp);',   // M445 s4 'm3' = the s4 mask over the s3 rim read (splits the two s4 cuts)
  '          if (gd > uGPFade.z && gpH(floor(wp * 1.5)) < (gd - uGPFade.z) / (uGPFade.w - uGPFade.z)) gq = vec2(0.0);',
  '        }',
  '        int tc = int(gq.x + 0.5), pc = int(gq.y + 0.5);',
  '        if (pc > 0) gpL = 2;',
  '        else if (tc > 0 && tc <= 3) { gpL = 0; gpBand = float(tc); }',
  '        else if (tc == 4) gpL = 1; else if (tc == 5) gpL = 5; else if (tc == 6) gpL = 4; else if (tc == 7) gpL = 3;',
  '      }',
  '    }',
  '    vec3 base = gpL == L ? mix(uMean[L], diffuseColor.rgb, uTint) : uMean[gpL];',
  // flat cel bands: one macro field, three steps, a hard edge anti-aliased over a pixel
  '    float m = texture(uCalmNoise, wp / 47.0).r * 0.7 + texture(uCalmNoise, cr(wp, 0.83) / 26.0 + vec2(0.37, 0.11)).g * 0.3;',
  '    float ea = fwidth(m) * 0.75 + 1e-4;',
  '    float bLo = smoothstep(0.43 - ea, 0.43 + ea, m), bHi = smoothstep(0.6 - ea, 0.6 + ea, m);',
  '    if (gpBand > 0.0) { bLo = gpBand < 2.5 ? 1.0 : 0.0; bHi = gpBand < 1.5 ? 1.0 : 0.0; }',   // painted band: 1 light, 2 mid, 3 dark
  '    float hk = gpL == 0 ? 1.0 : 0.45;',
  '    vec3 band = mix(vec3(0.9, 0.93, 0.97), mix(vec3(1.0), vec3(1.07, 1.06, 0.92), bHi), bLo);',
  '    vec3 col = base * mix(vec3(1.0), band, hk);',
  // ink marks: one per cell at most, a share of cells only
  '    float cs = KCELL[gpL];',
  '    vec2 cg = wp / cs, ci = floor(cg), lc = fract(cg) - 0.5;',
  '    float h1 = kh(ci), h2 = kh(ci + 17.3), h3 = kh(ci + 41.9), h4 = kh(ci + 73.1);',
  '    float pxM = max(sqrt(length(dFdx(wp)) * length(dFdy(wp))), 1e-4);',   // metres per pixel here (geometric mean: a grazing view does not kill the marks)
  '    if (h1 < KDENS[gpL] * uComicDens && pxM < 0.06) {',
  '      float sc = (gpL == 0 ? 1.8 : 1.25) * (0.8 + 0.4 * fract(h1 * 131.7));',
  '      vec2 q = cr((lc - (vec2(h2, h3) - 0.5) * 0.36) * cs, h4 * 6.2832) / sc;',   // the mark frame, metres
  '      float d = 1e3, w = 0.014;',
  '      if (gpL == 0) {',
  '        float r = fract(h2 * 7.31);',
  '        int kind = uComicMode < 0.5 ? (r < 0.45 ? 0 : r < 0.8 ? 1 : 2) : uComicMode < 1.5 ? 0 : (r < 0.65 ? 1 : 2);',
  '        if (kind == 0) {',   // hatch ticks: three short parallel slants
  '          d = min(kseg(q, vec2(-0.105, -0.07), vec2(-0.065, 0.08)), kseg(q, vec2(-0.03, -0.1), vec2(0.01, 0.1)));',
  '          d = min(d, kseg(q, vec2(0.045, -0.08), vec2(0.08, 0.06)));',
  '        } else if (kind == 1) {',   // a tiny V tuft: three strokes from one root
  '          vec2 o = vec2(0.0, -0.08);',
  '          d = min(min(kseg(q, o, vec2(-0.08, 0.07)), kseg(q, o, vec2(0.005, 0.12))), kseg(q, o, vec2(0.085, 0.06)));',
  '        } else {',   // two dots
  '          d = min(length(q - vec2(-0.05, 0.0)), length(q - vec2(0.06, 0.04))) - 0.012;',
  '        }',
  '      } else if (gpL == 2) {',   // path: a pebble outline (+ a smaller one sometimes)
  '        d = abs(length(q * vec2(1.0, 1.35)) - 0.09);',
  '        if (h3 > 0.5) d = min(d, abs(length((q - vec2(0.17, 0.07)) * vec2(1.25, 1.0)) - 0.045));',
  '      } else if (gpL == 3) {',   // stone: a crack
  '        vec2 k = vec2(0.0, 0.02);',
  '        d = min(min(kseg(q, vec2(-0.16, -0.05), k), kseg(q, k, vec2(0.14, -0.03))), kseg(q, k, vec2(0.05, 0.13)));',
  '      } else if (gpL == 4) {',   // sand: three dots
  '        d = min(min(length(q - vec2(-0.07, 0.0)), length(q - vec2(0.03, 0.05))), length(q - vec2(0.08, -0.04))) - 0.006;',
  '      } else {',   // loam / soil: a dash and a short one
  '        d = min(kseg(q, vec2(-0.12, 0.0), vec2(0.09, 0.02)), kseg(q, vec2(0.0, -0.07), vec2(0.07, -0.06)));',
  '      }',
  '      float pm = pxM / sc;',
  '      float cov = 1.0 - smoothstep(w - pm * 0.6, w + pm * 0.6, d);',
  '      cov *= clamp(w * 2.4 / pm, 0.0, 1.0) * (1.0 - smoothstep(0.03, 0.06, pxM));',   // fade once thinner than ~a pixel
  '      col = mix(col, col * vec3(0.36, 0.4, 0.45), cov * 0.7);',
  '    }',
  '    diffuseColor.rgb = col;',
  '  } else {',
].join('\n')   // + today's mix line (G2_MIX) + '}' at the splice

// ── the material ─────────────────────────────────────────────────────────────────────────────────────────────
// ⚠ No backticks inside the GLSL (a stray one ships a program that fails to link and draws nothing, light-glsl.ts).
const V_DECL = '#include <common>\nattribute float aLayer;\nflat varying float vLayer;\nvarying vec3 vWPos;\n'
const V_BODY = '#include <project_vertex>\nvLayer = aLayer;\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\n'
const F_DECL = '#include <common>\nuniform highp sampler2DArray uTiles;\nuniform float uUseTiles;\nuniform float uToon;\nuniform float uTileM;\nuniform float uTint;\nuniform vec3 uMean[6];\nflat varying float vLayer;\nvarying vec3 vWPos;\n'
const F_TILE = [
  '#include <color_fragment>',
  'if (uUseTiles > 0.5 && vLayer < 5.5) {',   // the void (6) wears no tile
  '  vec3 dx = dFdx(vWPos), dy = dFdy(vWPos);',
  '  vec3 gn = normalize(cross(dx, dy));',
  // tops project from above; a cliff skirt (a wall) projects from the side, so it is not a smear
  '  vec2 p = abs(gn.y) > 0.5 ? vWPos.xz / uTileM : vec2(vWPos.x + vWPos.z, vWPos.y) / uTileM;',
  '  vec2 cell = floor(p), f = fract(p);',
  '  float h = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);',
  '  float o = floor(h * 8.0);',
  '  if (mod(o, 2.0) > 0.5) f = f.yx;',
  '  if (mod(floor(o / 2.0), 2.0) > 0.5) f.y = 1.0 - f.y;',
  '  if (o >= 4.0) f.x = 1.0 - f.x;',
  '  int L = int(floor(vLayer + 0.5));',
  // gradients from the un-wrapped coordinate, so the mip level does not jump at every cell edge
  '  vec4 t = textureGrad(uTiles, vec3(f, float(L)), dFdx(p), dFdy(p));',
  '  vec3 W = vec3(0.2126, 0.7152, 0.0722);',
  '  vec3 tinted = diffuseColor.rgb * (dot(t.rgb, W) / max(dot(uMean[L], W), 1e-3));',
  '  diffuseColor.rgb = mix(t.rgb, tinted, uTint);',
  '}',
].join('\n')
/** the line in F_TILE after which ground2 swaps the grass sample */
const G2_AT = '  vec4 t = textureGrad(uTiles, vec3(f, float(L)), dFdx(p), dFdy(p));'
/** M286 s3b: the tint mix line; ground2 swaps its uTint for g2Tint (grass2 texels only) */
const G2_MIX = '  diffuseColor.rgb = mix(t.rgb, tinted, uTint);'
const F_LIGHT = [
  'vec3 directIrr = reflectedLight.directDiffuse;',
  '#if NUM_DIR_LIGHTS > 0',
  'if (uToon > 0.5) {',
  // the sun's term banded to three steps (the voxel world's toon), computed from the light itself
  '  float ndl = max(dot(normal, directionalLights[0].direction), 0.0);',
  '  float band = ndl < 0.12 ? 0.22 : ndl < 0.5 ? 0.6 : 1.0;',
  // swap ONLY the sun's share for its banded one (the night's silver lights keep theirs); Lambert's 1/π kept
  // M286 s4: the band's share is sun light too, so it goes where the sun shadow says (Lambert's own term already did)
  '  float sunVis = 1.0;',
  '  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0',
  '  if (receiveShadow) sunVis = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowIntensity, directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]);',
  '  #endif',
  '  directIrr += diffuseColor.rgb * directionalLights[0].color * (band - ndl) * sunVis * RECIPROCAL_PI;',
  '}',
  '#endif',
  'vec3 outgoingLight = directIrr + reflectedLight.indirectDiffuse + totalEmissiveRadiance;',
  // shadows lift cool, not grey (the voxel stack's shadow lift)
  'if (uToon > 0.5) { float lum = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722)) / max(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 1e-3); outgoingLight *= mix(vec3(0.9, 0.97, 1.12), vec3(1.0), clamp(lum * 1.4, 0.0, 1.0)); }',
].join('\n')

const mats = new Map<Look, THREE.MeshLambertMaterial>()
export function groundMaterial(l: Look): THREE.MeshLambertMaterial {
  const hit = mats.get(l); if (hit) return hit
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  m.userData.ground = true   // M286 s4: the ground receives the sun shadow, never casts it
  if (l !== 'flat') {
    const T = groundTiles()
    m.onBeforeCompile = (s) => {
      s.uniforms.uTiles = { value: T.tex }
      s.uniforms.uUseTiles = { value: l === 'tiles' ? 1 : 0 }
      s.uniforms.uToon = { value: 1 }
      s.uniforms.uTileM = { value: TILE_M }
      s.uniforms.uTint = { value: 0.7 }
      s.uniforms.uMean = { value: T.mean }
      const g2 = GROUND2 && l === 'tiles'
      if (g2) { loadGrass2(); Object.assign(s.uniforms, G2U) }
      const calm = GROUND_CALM && l === 'tiles'
      if (calm) { calmTexture(); Object.assign(s.uniforms, CU) }
      const comic = GROUND_COMIC && l === 'tiles'
      if (comic) { comicSetup(); Object.assign(s.uniforms, KU, { uCalmNoise: CU.uCalmNoise }) }
      s.vertexShader = s.vertexShader.replace('#include <common>', V_DECL).replace('#include <project_vertex>', V_BODY)
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', g2 ? F_DECL + G2_DECL : calm ? F_DECL + CALM_DECL : comic ? F_DECL + COMIC_DECL : F_DECL)
        .replace('#include <color_fragment>', g2 ? F_TILE.replace(G2_AT, G2_AT + '\n' + G2_BODY).replace(G2_MIX, G2_MIX.replace('uTint', 'g2Tint')) : calm ? F_TILE.replace(G2_MIX, CALM_MIX + '\n' + G2_MIX + '\n  }') : comic ? F_TILE.replace(G2_MIX, COMIC_MIX + '\n' + G2_MIX + '\n  }') : F_TILE)
        .replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;', F_LIGHT)
    }
    // M445: the comic ground's paint window follows the camera that draws it (one check a ground mesh a frame; a re-pack only past GPW_STEP_M)
    if (GROUND_COMIC && l === 'tiles') m.onBeforeRender = (_r, _s, cam) => { if ((cam as THREE.PerspectiveCamera).isPerspectiveCamera) gpFollow(cam.matrixWorld.elements[12], cam.matrixWorld.elements[14]) }
    m.customProgramCacheKey = () => `ground-${l}${GROUND2 && l === 'tiles' ? '-g2' : GROUND_CALM && l === 'tiles' ? '-calm' : GROUND_COMIC && l === 'tiles' ? '-comic' : ''}`
  }
  mats.set(l, m)
  return m
}
export const useGroundMaterial = () => groundMaterial(useLook())

/** Push one `aLayer` value per vertex, for a triangle list built alongside `pos`. */
export const pushLayer = (out: number[], layer: number, verts: number) => { for (let k = 0; k < verts; k++) out.push(layer) }

/** The look's name on screen for a moment after K flips it (top centre, over the HUD). */
export function LookChip() {
  const l = useLook(), at = useShownAt()
  if (!at || Date.now() - at > 2400) return null
  const name = l === 'flat' ? 'flat colour (old)' : l === 'toon' ? 'toon light' : 'tiles + toon light (default)'
  return (
    <div style={{ position: 'fixed', top: 110, left: '50%', transform: 'translateX(-50%)', zIndex: 70, padding: '8px 16px', borderRadius: 8, background: 'rgba(12,16,20,0.78)', color: '#f4ecd2', font: '600 14px system-ui, sans-serif', letterSpacing: '0.08em', textTransform: 'uppercase', pointerEvents: 'none' }}>
      ground · {name} <span style={{ opacity: 0.6, fontWeight: 400 }}>(K)</span>
    </div>
  )
}
