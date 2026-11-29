// BETA M289: STYLISED WATER, a material change only (+0 draws). Every water body keeps its one mesh and gets this material: a
// MeshLambertMaterial (so the hour's lights and the fog still land on it as before) with four things injected into its shader:
//   · scrolling noise RIPPLES in world xz (two octaves at 'high', one at 'low'), seamless across tiles;
//   · FRESNEL colour: looking straight down you see the shallow colour (the body's own), at a grazing angle the deep one;
//   · SHORELINE FOAM from the HEIGHT DIFFERENCE between the surface and the ground under it (a small half-float texture of the
//     body's own heightfield, sampled per pixel; no depth pre-pass): foam where the water is shallower than FOAM_W;
//   · the SKY COLOUR as the only reflection (the dome's own zenith / horizon of this hour, mixed by the reflected ray's height).
//     No second scene render, no env map.
// Quality knob `?water=` (parseWater): 'high' (default) = 2 ripple octaves, crest streaks, noisy animated foam; 'low' = 1 octave,
// a plain foam band; 'off' = the old flat Lambert (the escape hatch and the before/after comparison).
// Pure where it can be: parseWater, waterDefines, groundTexelUV, skyForWater are unit-tested (water-material.test.ts).
import * as THREE from 'three'
import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'

export type WaterQuality = 'off' | 'low' | 'high'

/** Parse the `?water=` knob. Unknown = 'high'. PURE. */
export function parseWater(raw: string | null): WaterQuality {
  if (raw === 'off' || raw === 'none' || raw === '0') return 'off'
  if (raw === 'low' || raw === 'lite' || raw === '1') return 'low'
  return 'high'
}
/** The quality this page starts with (read once per page). */
export function waterQuality(): WaterQuality {
  if (typeof window === 'undefined') return 'high'
  try { return parseWater(new URLSearchParams(window.location.search).get('water')) } catch { return 'high' }
}

/** How shallow water must be for foam (m of water over the ground) */
export const FOAM_W = 0.45
export const FOAM_COL = '#eef8fb'

/** The uniforms every water material shares (one object each, so one write reaches them all): the clock and the sky's colours.
 *  VoxelDayNight writes the sky every frame (skyForWater); a page without it keeps the day sky. */
export const WATER_SHARED = {
  uTime: { value: 0 },
  uSkyZen: { value: new THREE.Color('#5a8fc4') },
  uSkyHor: { value: new THREE.Color('#bcd6e6') },
}

/** The dome writes its THREE.Color (linear working space) to the framebuffer RAW (day-night.tsx domeColor note), while this
 *  material's output is sRGB-encoded. So the colour that makes the water show the sky the dome SHOWS is the dome's value read
 *  back as sRGB: out = SRGBToLinear(dome). PURE (writes `out`). */
export function skyForWater(out: THREE.Color, dome: THREE.Color): THREE.Color {
  return out.setRGB(dome.r, dome.g, dome.b, THREE.LinearSRGBColorSpace).convertSRGBToLinear()
}

/** The shader defines for a quality and whether the body has a ground texture. PURE. */
export function waterDefines(q: WaterQuality, foam: boolean): Record<string, string> {
  const d: Record<string, string> = { WATER_DETAIL: q === 'high' ? '1' : '0' }
  if (foam) d.WATER_FOAM = ''
  return d
}

/** The ground texture's uv for a mesh-local (x, z): vertex (i, j) of the heightfield sits at x0 + i*cell and is texel (i, j)'s
 *  centre. The shader does the same sum. PURE. */
export function groundTexelUV(x: number, z: number, g: { x0: number; z0: number; cell: number; nx: number; nz: number }): [number, number] {
  return [((x - g.x0) / g.cell + 0.5) / g.nx, ((z - g.z0) / g.cell + 0.5) / g.nz]
}

/** A body's ground: its heightfield (row-major, h[j * nx + i] at mesh-local x0 + i*cell, z0 + j*cell), and where it sits. */
export interface WaterGround { h: ArrayLike<number>; nx: number; nz: number; x0: number; z0: number; cell: number }

/** The heightfield as a half-float RED texture (linear filtering is core in WebGL2 for half floats), stored minus `ref` so the
 *  half's precision is spent near the water. A non-finite height (void) reads as far below: no foam there. */
export function groundTexture(g: WaterGround, ref: number): THREE.DataTexture {
  const n = g.nx * g.nz, data = new Uint16Array(n)
  for (let k = 0; k < n; k++) { const v = g.h[k]; data[k] = THREE.DataUtils.toHalfFloat(Number.isFinite(v) ? Math.max(-6e4, Math.min(6e4, v - ref)) : -100) }
  const t = new THREE.DataTexture(data, g.nx, g.nz, THREE.RedFormat, THREE.HalfFloatType)
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  t.generateMipmaps = false; t.needsUpdate = true
  return t
}

const VERT_HEAD = /* glsl */`
varying vec3 vWPos;
varying vec3 vLPos;
`
const VERT_BODY = /* glsl */`
vLPos = transformed;
vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
`
const FRAG_HEAD = /* glsl */`
uniform float uTime;
uniform vec3 uSkyZen;
uniform vec3 uSkyHor;
uniform vec3 uDeep;
uniform vec3 uFoamCol;
uniform float uReflect;
varying vec3 vWPos;
varying vec3 vLPos;
#ifdef WATER_FOAM
uniform sampler2D uGround;
uniform vec4 uGroundRect;   // x0, z0, cell, ref
uniform vec2 uGroundN;      // nx, nz
uniform float uFoamW;
#endif
float wHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float wNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), u.x), mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float wField(vec2 p) {
  float n = wNoise(p * 0.32 + vec2(uTime * 0.07, uTime * 0.05));
#if WATER_DETAIL > 0
  n = n * 0.6 + wNoise(p * 0.85 + vec2(-uTime * 0.11, uTime * 0.08)) * 0.4;
#endif
  return n;
}
float wFres = 0.0;
vec3 wN = vec3(0.0, 1.0, 0.0);
float wFoam = 0.0;
`
// after <color_fragment>: the colour the lights will see (shallow/deep by view angle, crests, foam) and the alpha
const FRAG_COLOR = /* glsl */`
{
  vec2 wp = vWPos.xz;
  float e = 0.3;
  float n0 = wField(wp);
  float dx = wField(wp + vec2(e, 0.0)) - n0, dz = wField(wp + vec2(0.0, e)) - n0;
  wN = normalize(vec3(-dx / e * 0.55, 1.0, -dz / e * 0.55));
  vec3 V = normalize(cameraPosition - vWPos);
  float flat0 = 1.0 - clamp(V.y, 0.0, 1.0);                         // the view angle on the still surface: 0 straight down
  diffuseColor.rgb = mix(diffuseColor.rgb, uDeep, smoothstep(0.15, 0.95, flat0));
  wFres = pow(1.0 - clamp(dot(wN, V), 0.0, 1.0), 3.0);
  diffuseColor.a = mix(diffuseColor.a, min(1.0, diffuseColor.a + 0.18), wFres);
#if WATER_DETAIL > 0
  float crest = smoothstep(0.66, 0.69, n0) * (1.0 - smoothstep(0.74, 0.78, n0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), crest * 0.16);
#endif
#ifdef WATER_FOAM
  vec2 guv = ((vLPos.xz - uGroundRect.xy) / uGroundRect.z + 0.5) / uGroundN;
  float depth = vLPos.y - (texture2D(uGround, guv).r + uGroundRect.w);
#if WATER_DETAIL > 0
  float edge = uFoamW * (0.75 + 0.5 * n0);
  wFoam = 1.0 - smoothstep(edge * 0.55, edge, depth);
  float line = smoothstep(0.42, 0.5, fract(depth / uFoamW * 1.2 - uTime * 0.22)) * (1.0 - smoothstep(0.0, uFoamW * 2.2, depth));
  wFoam = max(wFoam, line * 0.55 * step(0.0, depth));
#else
  wFoam = 1.0 - smoothstep(uFoamW * 0.5, uFoamW, depth);
#endif
  diffuseColor.rgb = mix(diffuseColor.rgb, uFoamCol, wFoam * 0.85);
  diffuseColor.a = mix(diffuseColor.a, 0.95, wFoam);
#endif
}
`
// before <opaque_fragment>: the sky's colour where the reflected ray points, by the Fresnel term (none on the foam)
const FRAG_SKY = /* glsl */`
{
  vec3 V = normalize(cameraPosition - vWPos);
  vec3 R = reflect(-V, wN);
  vec3 sky = mix(uSkyHor, uSkyZen, pow(clamp(R.y, 0.0, 1.0), 0.6));
  outgoingLight = mix(outgoingLight, sky, clamp(wFres * uReflect, 0.0, 1.0) * (1.0 - wFoam));
}
`

export interface WaterOpts {
  color: THREE.ColorRepresentation
  opacity: number
  /** the body's heightfield for shoreline foam; absent = no foam (say so at the call site) */
  ground?: WaterGround | null
  /** ground texture's ref height (what it is stored relative to); default 0 */
  ref?: number
  side?: THREE.Side
  alphaMap?: THREE.Texture | null
  alphaTest?: number
  quality?: WaterQuality
}

/** The deep colour for a body's (shallow) colour: darker, a touch bluer. PURE. */
export function deepOf(c: THREE.ColorRepresentation): THREE.Color {
  const d = new THREE.Color(c), hsl = { h: 0, s: 0, l: 0 }
  d.getHSL(hsl)
  return d.setHSL(hsl.h + 0.02, Math.min(1, hsl.s * 1.05), hsl.l * 0.52)
}

/** The material. 'off' returns the old flat Lambert exactly. The caller disposes it (and the ground texture: userData.ground). */
export function makeWaterMaterial(o: WaterOpts): THREE.MeshLambertMaterial {
  const q = o.quality ?? waterQuality()
  const m = new THREE.MeshLambertMaterial({ color: o.color, transparent: true, opacity: o.opacity, side: o.side ?? THREE.FrontSide })
  if (o.alphaMap) { m.alphaMap = o.alphaMap; m.alphaTest = o.alphaTest ?? 0.5 }
  if (q === 'off') return m
  const foam = !!o.ground
  const tex = o.ground ? groundTexture(o.ground, o.ref ?? 0) : null
  m.userData.ground = tex
  m.userData.water = q
  const own = {
    uDeep: { value: deepOf(o.color) }, uFoamCol: { value: new THREE.Color(FOAM_COL) }, uReflect: { value: 0.75 },
    uGround: { value: tex }, uGroundRect: { value: new THREE.Vector4(o.ground?.x0 ?? 0, o.ground?.z0 ?? 0, o.ground?.cell ?? 1, o.ref ?? 0) },
    uGroundN: { value: new THREE.Vector2(o.ground?.nx ?? 1, o.ground?.nz ?? 1) }, uFoamW: { value: FOAM_W },
  }
  m.defines = { ...(m.defines ?? {}), ...waterDefines(q, foam) }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, WATER_SHARED, own)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD)
      .replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_BODY)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_COLOR)
      .replace('#include <opaque_fragment>', FRAG_SKY + '\n#include <opaque_fragment>')
  }
  m.customProgramCacheKey = () => `water-${q}-${foam ? 1 : 0}`
  return m
}

/** Free a water material and its ground texture. */
export function disposeWater(m: THREE.Material | null | undefined) {
  if (!m) return
  ;(m.userData.ground as THREE.Texture | null | undefined)?.dispose()
  m.dispose()
}

/** Exposed for the test: the shader chunks the material injects, so a test can assert each anchor exists in three's lambert. */
export const WATER_CHUNK_ANCHORS = ['#include <common>', '#include <project_vertex>', '#include <color_fragment>', '#include <opaque_fragment>'] as const

/** The material for a body, rebuilt when `deps` change, disposed on unmount; ticks the shared clock (every water body writes the
 *  same value, so any number of them is harmless). */
export function useWaterMaterial(make: () => WaterOpts, deps: readonly unknown[]): THREE.MeshLambertMaterial {
  const mat = useMemo(() => makeWaterMaterial(make()), deps)   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => disposeWater(mat), [mat])
  useFrame(st => { WATER_SHARED.uTime.value = st.clock.elapsedTime % 3600 })
  return mat
}
