// BETA M398 s1: the maps' painted terrain (map-paint.ts) + its bake into the plate (plate.ts).
// Run: npx tsx src/app/shimmer/open/ather/map-paint.test.ts
import { hillshade, SHADE_MIN, SHADE_MAX, elevLift, HIGH_MAX, shoreGlow, SHORE_GLOW_M, distanceField, streetMask, streetRGBA, STREET_RGB, bandWash, hueOnto, seaHued, type PaintTex } from './map-paint'
import { readFileSync } from 'node:fs'
import { atherPlatePixels } from './plate'
import { groundPaintTexture, groundPaintTextureOnce, paintGround, GP_CELL } from './ground-paint'
import type { Wilds } from './wilds'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const near = (a: number, b: number, e = 1e-9) => Math.abs(a - b) <= e

// ── hillshade: flat = 1; facing the north-west light brighter, facing away darker; bounded; exaggeration deepens it
ok(near(hillshade(0, 0), 1), `flat ground = 1 (${hillshade(0, 0)})`)
const lit = hillshade(0.05, 0.05), dark = hillshade(-0.05, -0.05)   // rising toward +x/+z (south-east) = a slope facing the north-west
ok(lit > 1.05, `a slope facing the north-west light is brighter (${lit.toFixed(3)})`)
ok(dark < 0.95, `a slope facing away is darker (${dark.toFixed(3)})`)
ok(near(hillshade(0.05, -0.05), hillshade(-0.05, 0.05), 1e-3) && Math.abs(hillshade(0.05, -0.05) - 1) < 0.08, 'a slope across the light (facing north-east / south-west) stays near flat')
ok(hillshade(0.05, 0.05, 10) > hillshade(0.05, 0.05, 3) && hillshade(-0.05, -0.05, 10) < hillshade(-0.05, -0.05, 3), 'more exaggeration = deeper light and shade')
ok(hillshade(0.3, 0.3) === SHADE_MAX && hillshade(-5, -5) === SHADE_MIN && hillshade(5, 5) <= SHADE_MAX, 'a steep slope clamps to the bounds')
ok(hillshade(0.02, 0.02) < hillshade(0.04, 0.04) && hillshade(-0.02, -0.02) > hillshade(-0.04, -0.04), 'steeper = stronger, both ways')

// ── elevation tint: low land none, high land lifts, capped
ok(elevLift(0) === 0 && elevLift(5) === 0, 'low land keeps its hue')
ok(elevLift(40) > 0 && elevLift(40) < elevLift(80), 'higher land lifts more')
ok(near(elevLift(500), HIGH_MAX), 'the lift caps at HIGH_MAX')

// ── shoreline glow
ok(shoreGlow(0) === 1 && shoreGlow(SHORE_GLOW_M) === 0 && shoreGlow(SHORE_GLOW_M * 3) === 0 && shoreGlow(Infinity) === 0, 'the glow is 1 at the shore, 0 from its range on')
ok(shoreGlow(4) > shoreGlow(8) && shoreGlow(8) > 0, 'the glow fades with distance')

// ── distance field: a single wet pixel in a 9x9
{ const w = 9, h = 9, m = new Uint8Array(w * h); m[4 * w + 4] = 1
  const D = distanceField(m, w, h)
  ok(D[4 * w + 4] === 0 && D[4 * w + 7] === 3 && D[0 * w + 4] === 4, `straight distances (${D[4 * w + 7]}, ${D[4]})`)
  ok(near(D[5 * w + 5], Math.SQRT2, 1e-6) && near(D[0], 4 * Math.SQRT2, 1e-5), `diagonal distances (${D[5 * w + 5].toFixed(3)}, ${D[0].toFixed(3)})`)
  ok(distanceField(new Uint8Array(4), 2, 2).every(v => v === Infinity), 'no wet pixel = Infinity everywhere') }

// ── the plate bakes it: a tile with a ridge running north-south and a sea on its west edge
const nx = 51, nz = 51, cell = 4, sx = 200, sz = 200
const hAt = (x: number, z: number) => (x < -80 ? -3 : 30 - Math.abs(x - 20) * 0.25 + 0 * z)   // sea x < -80; a ridge at x = 20
const W = { meta: { name: 'mp', cell, nx, nz, sizeX: sx, sizeZ: sz, waterY: 0 }, heightAt: hAt, biomeAt: (x: number) => (x < -80 ? 0 : 2), trees: [], crystals: [] } as unknown as Wilds
const P = atherPlatePixels(W)
const lum = (x: number, z: number) => { const i = Math.floor((x + sx / 2) / 2), j = Math.floor((z + sz / 2) / 2), o = (j * P.w + i) * 4; return P.px[o] + P.px[o + 1] + P.px[o + 2] }
const rgb = (x: number, z: number) => { const i = Math.floor((x + sx / 2) / 2), j = Math.floor((z + sz / 2) / 2), o = (j * P.w + i) * 4; return [P.px[o], P.px[o + 1], P.px[o + 2]] }
ok(lum(-10, 0) > lum(50, 0) + 30, `the ridge's west flank (facing the light) is lighter than its east flank (${lum(-10, 0)} vs ${lum(50, 0)})`)
// A/B: the same heights with the sea lowered out of the water (no water anywhere): the edge pixel loses its glow
const P2 = atherPlatePixels({ ...W, meta: { ...W.meta, waterY: -10 }, biomeAt: () => 2 } as unknown as Wilds)
const rgb2 = (x: number, z: number) => { const i = Math.floor((x + sx / 2) / 2), j = Math.floor((z + sz / 2) / 2), o = (j * P2.w + i) * 4; return [P2.px[o], P2.px[o + 1], P2.px[o + 2]] }
ok(rgb(-78, 0)[0] > rgb2(-78, 0)[0] + 10 && rgb(-78, 0)[0] - rgb2(-78, 0)[0] > rgb(-78, 0)[2] - rgb2(-78, 0)[2], `the land's edge along the sea glows warm (${rgb(-78, 0)} vs no sea ${rgb2(-78, 0)})`)
ok(rgb(-40, 0).every((v, q) => Math.abs(v - rgb2(-40, 0)[q]) <= 3), `land 40 m from the sea has no glow (${rgb(-40, 0)} ~ ${rgb2(-40, 0)}: only the lift moves with the water line)`)
ok(lum(-84, 0) > lum(-98, 0) + 20, `the water's lip by the land glows (${lum(-84, 0)} vs ${lum(-98, 0)}; -84, past the shore pixel's depth line)`)

// ── M398 s1 follow-up: the band wash tints the LAND only; a water cell under a band keeps the sea's own colour (the east sea went teal)
{ const at = (x: number, z: number) => Math.floor((z + sz / 2) / 2) * P.w + Math.floor((x + sx / 2) / 2)
  ok(P.wet.length === P.w * P.h && P.wet[at(-98, 0)] === 1 && P.wet[at(-84, 0)] === 1 && P.wet[at(40, 0)] === 0 && P.wet[at(-78, 0)] === 0, 'the plate keeps its water mask (sea = 1, land = 0)')
  const band = new Uint8ClampedArray(P.w * P.h * 4)
  for (let k = 0; k < P.w * P.h; k++) { band[k * 4] = 40; band[k * 4 + 1] = 190; band[k * 4 + 2] = 170; band[k * 4 + 3] = 255 }   // a teal band over the whole tile
  const out = bandWash(P.px, band, P.wet, 0.5), px = (a: Uint8ClampedArray, k: number) => [a[k * 4], a[k * 4 + 1], a[k * 4 + 2]]
  const sea = [at(-98, 0), at(-90, 0), at(-84, 0)]
  ok(sea.every(k => px(out, k).every((v, q) => v === px(P.px, k)[q])), `a water cell under a band keeps the sea colour, lip glow included (${px(out, sea[0])} = ${px(P.px, sea[0])})`)
  const land = at(40, 0), dl = px(out, land).map((v, q) => v - px(P.px, land)[q])
  ok(dl[1] > 6 && dl[0] < -6, `land under the band is still tinted toward its hue (${px(P.px, land)} -> ${px(out, land)})`)
  const L = (c: number[]) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]
  ok(Math.abs(L(px(out, land)) - L(px(P.px, land))) < 3, 'the wash keeps the land\'s light (hue only)')
  ok(out !== P.px && px(P.px, land).join() === rgb(40, 0).join(), 'the plate itself is untouched (a new picture)')
  const noBand = bandWash(P.px, new Uint8ClampedArray(P.w * P.h * 4), P.wet, 0.5)
  ok(noBand.every((v, k) => v === P.px[k]), 'no band cell = no wash')
  const g = hueOnto([128, 128, 128], [255, 0, 0])
  ok(near(L(g), 128, 0.5) && g[0] > g[1] && g.every(v => v >= 0 && v <= 255), `hueOnto: red hue at grey's light, in range (${g.map(v => v.toFixed(0))})`)
  // Alex 12-06: the east land under Twilight Thicket (a SEA-hued band) is plain land colour; the meadow band keeps its wash.
  // Colours read from the shipped region file, so a re-coloured zone re-tests itself.
  const RJ = JSON.parse(readFileSync(new URL('../../../../../public/open/ather2/regions.json', import.meta.url), 'utf8')) as { names: Record<string, string>; rgb: Record<string, number[]> }
  const idOf = (n: string) => Object.keys(RJ.names).find(k => RJ.names[k] === n)!
  const fill = (c: number[]) => { const b = new Uint8ClampedArray(P.w * P.h * 4); for (let k = 0; k < P.w * P.h; k++) { b.set([c[0], c[1], c[2], 255], k * 4) } return b }
  for (const zone of ['Twilight Thicket', 'Mana Springs']) {
    const c = RJ.rgb[idOf(zone)], o = bandWash(P.px, fill(c), P.wet, 0.5)
    const hue = (k: number) => { const p = px(o, k), q = px(P.px, k); return Math.max(...p.map((v, i) => Math.abs(v - q[i]))) }
    const worst = Math.max(...[at(40, 0), at(-10, 0), at(50, 0), at(-78, 0)].map(hue))
    ok(seaHued(c[0], c[1], c[2]) && worst === 0, `${zone} (${c}) is sea-hued: land under it carries no band hue (max channel shift ${worst})`)
  }
  const mc = RJ.rgb[idOf('Spirit Meadows')], mo = bandWash(P.px, fill(mc), P.wet, 0.5)
  ok(!seaHued(mc[0], mc[1], mc[2]) && px(mo, land).some((v, q) => Math.abs(v - px(P.px, land)[q]) > 4), `Spirit Meadows (${mc}) keeps its wash on land (${px(P.px, land)} -> ${px(mo, land)})`) }

// ── streets: a painted stroke on a tile; the mask lands where it was painted, in the tile's own pixels
const gpA = paintGround(undefined, 1030, 40, 6, 'path', 1), gp = { ...gpA, ...paintGround(gpA, 1100, -300, 5, 'path', 1) }   // paintGround returns the dab's cells
const T = groundPaintTexture(gp) as PaintTex
const S = streetMask(T, 1000, 0, 1000, 1000)
const at = (x: number, z: number) => S.m[Math.floor((z + 500) / 2) * S.w + Math.floor((x - 1000 + 500) / 2)]
ok(S.n > 0 && at(1030, 40) === 2 && at(1100, -300) === 2, `the painted spots are streets on the tile (${S.n} px)`)
ok(at(1030, 60) === 0 && at(900, 40) === 0, 'unpainted ground is not street')
ok(at(1030 + 6 + GP_CELL * 0.5, 40) === 1 || at(1030 + 8, 40) === 1, 'a street has its kerb ring')
ok(streetMask(T, 3000, 0, 1000, 1000).n === 0 && streetMask(null, 1000, 0, 1000, 1000).n === 0, 'a tile with no paint has no street (and no layer = none)')
const left = streetMask(T, 0, 0, 1000, 1000)   // the 1030 stroke is past this tile's east edge (500): nothing of it here
ok(left.n === 0, `paint on the next tile stays off this one (${left.n})`)
const rgba = streetRGBA(S), k = Math.floor((40 + 500) / 2) * S.w + Math.floor((1030 - 500) / 2)
ok(rgba[k * 4] === STREET_RGB[0] && rgba[k * 4 + 3] === 255 && rgba[3] === 0, 'street pixels are athercret, the rest transparent')
// one texture build per layer object, shared by the ground and the maps
ok(groundPaintTextureOnce(gp) === groundPaintTextureOnce(gp) && groundPaintTextureOnce({ ...gp }) !== groundPaintTextureOnce(gp), 'the texture is built once per layer object')

console.log(`map-paint: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
if (fails.length) process.exit(1)
