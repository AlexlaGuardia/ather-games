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
import { calmNoise, CALM_RES, defaultGrass2Weights, dominantShare, groundCalm, grass2Tint, grass2Url, WMAP_RES, WMAP_M } from './ground2-weights'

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
// colour; on it go (1) two MACRO noise fields (~15-25 m patches) that nudge hue between three close greens (warm / base /
// cool) and brightness a few percent, (2) two soft mid fields (~4-9 m) at low amplitude, all read from ONE 64 px noise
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
  '    float m1 = texture(uCalmNoise, wp / 97.0).r;',
  '    float m2 = texture(uCalmNoise, cr(wp, 0.83) / 61.0 + vec2(0.37, 0.11)).g;',
  '    float d1 = texture(uCalmNoise, cr(wp, 2.11) / 37.0 + vec2(0.71, 0.53)).b;',
  '    float d2 = texture(uCalmNoise, cr(wp, 1.37) / 29.0 + vec2(0.19, 0.83)).a;',
  // hue: three close greens (warm-yellow / base / cool); grass takes the full nudge, the rest a third of it
  '    float hk = L == 0 ? 1.0 : 0.35;',
  '    float h = smoothstep(0.2, 0.8, m1);',
  '    vec3 hue = mix(vec3(1.05, 1.01, 0.88), vec3(0.95, 1.0, 1.06), h);',
  '    vec3 col = base * mix(vec3(1.0), hue, hk);',
  // brightness: macro +-6%, mid +-3% (no high frequency)
  '    col *= 1.0 + (m2 - 0.5) * 0.12 + ((d1 - 0.5) * 0.6 + (d2 - 0.5) * 0.4) * 0.06;',
  '    col *= det;',
  // distance: a gentle tone change past ~30 m (desaturate a quarter, a touch cooler)
  '    float fd = smoothstep(30.0, 140.0, distance(vWPos, cameraPosition)) * 0.25;',
  '    col = mix(col, vec3(dot(col, W)) * vec3(0.97, 1.0, 1.05), fd);',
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
      s.vertexShader = s.vertexShader.replace('#include <common>', V_DECL).replace('#include <project_vertex>', V_BODY)
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', g2 ? F_DECL + G2_DECL : calm ? F_DECL + CALM_DECL : F_DECL)
        .replace('#include <color_fragment>', g2 ? F_TILE.replace(G2_AT, G2_AT + '\n' + G2_BODY).replace(G2_MIX, G2_MIX.replace('uTint', 'g2Tint')) : calm ? F_TILE.replace(G2_MIX, CALM_MIX + '\n' + G2_MIX + '\n  }') : F_TILE)
        .replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;', F_LIGHT)
    }
    m.customProgramCacheKey = () => `ground-${l}${GROUND2 && l === 'tiles' ? '-g2' : GROUND_CALM && l === 'tiles' ? '-calm' : ''}`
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
