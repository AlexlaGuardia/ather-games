// BETA M289: npx tsx src/app/shimmer/open/shared/water-material.test.ts
// The stylised water material: the quality knob, the defines, the ground texture's uv and values (the foam reads the right height
// at the right place), the sky colour as the dome shows it, the deep colour, and that every shader anchor the material injects at
// exists in three's Lambert (a renamed chunk would silently leave the water flat), and 'off' is the old material exactly.
import * as THREE from 'three'
import { parseWater, waterDefines, groundTexelUV, groundTexture, skyForWater, deepOf, makeWaterMaterial, WATER_CHUNK_ANCHORS, WATER_SHARED } from './water-material'
import { gladePonds, gladePondHeights } from '../ather/glade-layer'
import { GLADE_N, GLADE_CELL, GLADE_SIZE, sampleGladeBase } from '../../world/glade-builder'
import { gladeZoneGround } from '../ather/glade-cluster'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const near = (a: number, b: number, e = 1e-3) => Math.abs(a - b) <= e

// the knob
ok(parseWater(null) === 'high' && parseWater('') === 'high' && parseWater('junk') === 'high', 'no / unknown knob = high')
ok(parseWater('low') === 'low' && parseWater('lite') === 'low', '?water=low = low')
ok(parseWater('off') === 'off' && parseWater('none') === 'off', '?water=off = the old flat water')
ok(waterDefines('high', true).WATER_DETAIL === '1' && 'WATER_FOAM' in waterDefines('high', true), 'high + ground = detail 1 + foam')
ok(waterDefines('low', true).WATER_DETAIL === '0' && 'WATER_FOAM' in waterDefines('low', true), 'low keeps the foam, drops the detail')
ok(!('WATER_FOAM' in waterDefines('high', false)), 'no ground = no foam define')

// the ground texture: vertex (i, j) at x0 + i*cell is texel (i, j)'s centre
const g = { x0: -10, z0: -6, cell: 2, nx: 11, nz: 7 }
const [u0, v0] = groundTexelUV(-10, -6, g), [u1, v1] = groundTexelUV(10, 6, g)
ok(near(u0, 0.5 / 11) && near(v0, 0.5 / 7), 'the first vertex reads the first texel centre')
ok(near(u1, 10.5 / 11) && near(v1, 6.5 / 7), 'the last vertex reads the last texel centre')
const h = new Float32Array(11 * 7).map((_, k) => (k % 11) * 0.5 + Math.floor(k / 11) * 0.25 + 40)
h[3] = -Infinity
const tex = groundTexture({ h, nx: 11, nz: 7, x0: -10, z0: -6, cell: 2 }, 40)
const d = tex.image.data as Uint16Array
ok(tex.image.width === 11 && tex.image.height === 7, 'the texture is the heightfield grid')
ok(near(THREE.DataUtils.fromHalfFloat(d[2 * 11 + 5]), 5 * 0.5 + 2 * 0.25, 0.01), 'texel (5, 2) holds h[2*nx + 5] minus ref (row-major, no flip)')
ok(THREE.DataUtils.fromHalfFloat(d[3]) <= -99, 'a void vertex reads far below (no foam over the cloud)')
ok(tex.magFilter === THREE.LinearFilter && tex.type === THREE.HalfFloatType, 'half float, linear (core in WebGL2)')

// the sky as the dome shows it: the dome writes its linear value raw, this material encodes, so it takes SRGBToLinear(value)
const dome = new THREE.Color().setRGB(0.5, 0.25, 0.75, THREE.LinearSRGBColorSpace)
const w = skyForWater(new THREE.Color(), dome), enc = w.clone().convertLinearToSRGB()
ok(near(enc.r, 0.5) && near(enc.g, 0.25) && near(enc.b, 0.75), 'the water\'s sky, once encoded, is the dome\'s on-screen colour')
ok(WATER_SHARED.uSkyZen.value instanceof THREE.Color && WATER_SHARED.uTime.value === 0, 'shared uniforms exist')

// deep is the same water, darker
const sh = new THREE.Color('#7cc2d6'), dp = deepOf('#7cc2d6'), hs = { h: 0, s: 0, l: 0 }, hd = { h: 0, s: 0, l: 0 }
sh.getHSL(hs); dp.getHSL(hd)
ok(hd.l < hs.l * 0.6 && Math.abs(hd.h - hs.h) < 0.05, 'deep = darker, the same hue (a touch bluer)')

// shader injection: every anchor is in three's lambert, and the patched source carries every chunk
const L = THREE.ShaderLib.lambert
for (const a of WATER_CHUNK_ANCHORS) ok((L.vertexShader + L.fragmentShader).includes(a), `three's lambert has ${a}`)
const m = makeWaterMaterial({ color: '#7cc2d6', opacity: 0.8, ground: { h, nx: 11, nz: 7, x0: -10, z0: -6, cell: 2 }, ref: 40, quality: 'high' })
const fake = { vertexShader: L.vertexShader, fragmentShader: L.fragmentShader, uniforms: THREE.UniformsUtils.clone(L.uniforms) } as unknown as THREE.WebGLProgramParametersWithUniforms
m.onBeforeCompile(fake, undefined as unknown as THREE.WebGLRenderer)
ok(fake.vertexShader.includes('vWPos = (modelMatrix') && fake.vertexShader.includes('varying vec3 vLPos'), 'the vertex shader passes the world + local position')
ok(fake.fragmentShader.includes('uDeep') && fake.fragmentShader.includes('outgoingLight = mix(outgoingLight, sky'), 'the fragment shader has the colour + sky chunks')
ok(fake.fragmentShader.indexOf('outgoingLight = mix(outgoingLight, sky') < fake.fragmentShader.indexOf('#include <opaque_fragment>'), 'the sky lands before the output')
ok(fake.fragmentShader.indexOf('wFoam = 1.0 - smoothstep') > fake.fragmentShader.indexOf('#include <color_fragment>'), 'the foam lands after the body colour')
ok(fake.uniforms.uTime === WATER_SHARED.uTime && fake.uniforms.uSkyHor === WATER_SHARED.uSkyHor, 'the clock + sky are the SHARED uniform objects')
ok((fake.uniforms.uGround.value as THREE.Texture) === m.userData.ground && m.defines?.WATER_FOAM === '', 'the ground texture is bound and foam is on')
ok(m.customProgramCacheKey() === 'water-high-1', 'program key per quality + foam')
const off = makeWaterMaterial({ color: '#7cc2d6', opacity: 0.8, quality: 'off' })
ok(off.userData.water === undefined && !off.defines?.WATER_DETAIL && off.opacity === 0.8 && off.transparent, "'off' is the old flat Lambert")
const noG = makeWaterMaterial({ color: '#7cc2d6', opacity: 0.8, quality: 'low' })
ok(noG.userData.ground === null && !('WATER_FOAM' in (noG.defines ?? {})) && noG.customProgramCacheKey() === 'water-low-0', 'no ground = no texture, no foam')

// the Glade: the foam's heightfield is the one gladePonds wets (water painted over a land cell sits above every corner it wets)
const B = sampleGladeBase(gladeZoneGround)
const land = (() => { for (let j = 0; j < GLADE_N - 1; j++) for (let i = 0; i < GLADE_N - 1; i++) { if (!B.voided[j * (GLADE_N - 1) + i]) return { k: j * (GLADE_N - 1) + i, i, j } } return null })()!
const corners = (H: ArrayLike<number>) => [H[land.j * GLADE_N + land.i], H[land.j * GLADE_N + land.i + 1], H[(land.j + 1) * GLADE_N + land.i], H[(land.j + 1) * GLADE_N + land.i + 1]]
const lo = Math.min(...corners(B.h)), layer = { edits: null, water: { [land.k]: Math.round((lo + 0.3) * 10) } }
const wet = gladePonds(layer), GH = gladePondHeights(layer)
ok(wet.length === 1 && GH.length === GLADE_N * GLADE_N, 'one wet cell; the heights are the full Glade grid')
ok(corners(GH).every((c, n) => c === corners(B.h)[n]), 'with no edits the heights are the base the ponds read')
const [cu, cv] = groundTexelUV(-GLADE_SIZE / 2 + (land.i + 0.5) * GLADE_CELL, -GLADE_SIZE / 2 + (land.j + 0.5) * GLADE_CELL, { x0: -GLADE_SIZE / 2, z0: -GLADE_SIZE / 2, cell: GLADE_CELL, nx: GLADE_N, nz: GLADE_N })
ok(near(cu * GLADE_N, land.i + 1) && near(cv * GLADE_N, land.j + 1), "the wet cell's centre samples between its own four corners")
const edited = gladePondHeights({ edits: { [land.j * GLADE_N + land.i]: 20 }, water: null })
ok(near(edited[land.j * GLADE_N + land.i], B.h[land.j * GLADE_N + land.i] + 2), 'an edit raises the heights the foam reads (+2 m)')
let voidV = -1; for (let k = 0; k < B.voidV.length; k++) if (B.voidV[k]) { voidV = k; break }
ok(voidV < 0 || GH[voidV] === -Infinity, 'a void vertex is -Infinity')

if (fails.length) { console.error(`water-material.test: ${pass} pass, ${fails.length} FAIL`); for (const f of fails) console.error('  ✗ ' + f); process.exit(1) }
console.log(`water-material.test: ${pass} pass`)
