// BETA M455 s2 (Alex 12-06 looks: "in creative mode the 'zone' tool we will replace with a more useful version for painting the
// district border (a dif color for each city and yellow for the wilds zones and brown for small lone villages) with a toggle like
// the pois so i can turn it on or off"): the World Builder's BORDERS paint. A sparse per-map layer, one cell = DP_CELL metres
// (world coords, key "i_j", the ground paint's key shape), value = which area the cell belongs to:
//   1 = a Wilds zone (yellow) · 2 = a lone village (brown) · 3 + k = CITIES[k] (its own colour; Brightstead = 3)
// CITIES is append-only, so a city's code never moves. A whole city is ONE colour: its districts are the Districts tool's lines.
// Painting only marks the map: NOTHING in the game reads it yet (zone ids, the Hollows gates and the node zones are unchanged).
// Rides in the layer as `dpaint`; 0 = the key is removed (an erased cell is no paint). PURE: no three, no React, no DOM.
import { CITIES, districtAt, type City } from './districts'
// M455 s3 (Alex 12-08: colours OK + "a shade per district"): a city cell draws the SHADE of the district that owns its centre
// (districts.ts districtAt: the nearest seed in the ring), so Brightstead's districts are distinct blues. The stored code is unchanged
// (3 = Brightstead): the shade is worked out at draw time from the city's districts (the builder passes its edited seeds).

export type DistrictPaint = Record<string, number>
export const DP_CELL = 8
export const DP_MAX = 300_000
export const DP_WILDS = 1, DP_VILLAGE = 2, DP_CITY0 = 3
/** the highest code a cell may carry (the Fly shader's colour table has 16 slots) */
export const DP_CODE_MAX = 15
const KEY = /^-?\d{1,6}_-?\d{1,6}$/
export const dpCell = (v: number) => Math.floor(v / DP_CELL)
export const dpKey = (i: number, j: number) => `${i}_${j}`

export interface DpTarget { code: number; id: string; label: string; rgb: [number, number, number] }
// a city's colour, by its CITIES index (never yellow or brown: those are the Wilds' and the villages')
const CITY_RGB: [number, number, number][] = [[70, 140, 255], [235, 70, 90], [40, 200, 170], [190, 90, 235], [255, 130, 40], [120, 220, 80], [240, 100, 200], [90, 210, 240]]
const titleOf = (id: string) => id.charAt(0).toUpperCase() + id.slice(1)
/** what the Borders tool offers (plain functional labels, owner-only UI; @lark may reword): every city, then the Wilds, then villages */
export function dpTargets(cities: readonly City[] = CITIES): DpTarget[] {
  return [
    ...cities.slice(0, DP_CODE_MAX - DP_CITY0 + 1).map((c, k) => ({ code: DP_CITY0 + k, id: `city:${c.id}`, label: titleOf(c.id), rgb: CITY_RGB[k % CITY_RGB.length] })),
    { code: DP_WILDS, id: 'wilds', label: 'Wilds zone', rgb: [250, 215, 40] },
    { code: DP_VILLAGE, id: 'village', label: 'Lone village', rgb: [150, 95, 45] },
  ]
}
/** the colour a code shows (magenta = a code with no target, e.g. a city removed from CITIES) */
export function dpRgb(code: number, cities: readonly City[] = CITIES): [number, number, number] {
  return dpTargets(cities).find(t => t.code === code)?.rgb ?? [255, 0, 255]
}
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
function rgbToHsl([r, g, b]: [number, number, number]): [number, number, number] {
  r /= 255; g /= 255; b /= 255
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn
  if (!d) return [0, 0, l]
  const s = d / (1 - Math.abs(2 * l - 1))
  const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s, hp = (((h % 360) + 360) % 360) / 60, x = c * (1 - Math.abs((hp % 2) - 1)), m = l - c / 2
  const [r, g, b] = hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x]
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)]
}
/** the n shades of a city colour, one per district (index = the district's place in city.districts). Lightness walks 0.30..0.80
 *  and the hue swings +-14 deg round the base, both STRIDED (k * 3 mod n for lightness, k * 5 mod n for hue) so districts next to
 *  each other in the list (which sit next to each other on the map) land far apart in shade. n <= 1 = the base colour. */
export function dpShades(base: [number, number, number], n: number): [number, number, number][] {
  if (n <= 1) return [base]
  const [h, s] = rgbToHsl(base), a = n % 5 ? 5 : n % 3 ? 3 : 1, b = n % 3 ? 3 : n % 7 ? 7 : 1
  return Array.from({ length: n }, (_, k) => {
    const lt = ((k * a) % n) / (n - 1), ht = ((k * b) % n) / (n - 1)
    return hslToRgb(h + (ht - 0.5) * 28, clamp01(Math.max(s, 0.6)), 0.30 + lt * 0.50)
  })
}
/** which districts of `c` touch (pairs of indexes, a < b): the ring sampled every `step` m, a pair = two samples side by side
 *  owned by different districts */
export function districtNeighbours(c: City, step = 16): [number, number][] {
  const own = (x: number, z: number) => { const d = districtAt(c, x, z); return d ? c.districts.indexOf(d) : -1 }
  const seen = new Set<number>(), n = c.districts.length, out: [number, number][] = []
  const { x: cx, z: cz, r } = c.ring
  for (let z = cz - r; z <= cz + r; z += step) for (let x = cx - r; x <= cx + r; x += step) {
    const a = own(x, z); if (a < 0) continue
    for (const b of [own(x + step, z), own(x, z + step)]) if (b >= 0 && b !== a) {
      const k = Math.min(a, b) * n + Math.max(a, b); if (!seen.has(k)) { seen.add(k); out.push([Math.min(a, b), Math.max(a, b)]) }
    }
  }
  return out
}
const rgbDist = (p: [number, number, number], q: [number, number, number]) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
/** each district of `c` its shade of `base` (index = its place in c.districts): the n shades handed out so districts that TOUCH
 *  on the map get shades far apart (most-connected district first, each takes the free shade farthest from its placed neighbours) */
export function districtShades(c: City, base: [number, number, number]): [number, number, number][] {
  const n = c.districts.length, pal = dpShades(base, n); if (n <= 1) return pal
  const nb: number[][] = Array.from({ length: n }, () => [])
  for (const [a, b] of districtNeighbours(c)) { nb[a].push(b); nb[b].push(a) }
  const order = [...Array(n).keys()].sort((a, b) => nb[b].length - nb[a].length || a - b)
  const got: number[] = Array(n).fill(-1), free = new Set(pal.keys())
  for (const d of order) {
    let best = -1, bs = -1
    for (const s of free) {
      const placed = nb[d].filter(e => got[e] >= 0), sc = placed.length ? Math.min(...placed.map(e => rgbDist(pal[s], pal[got[e]]))) : 0
      if (sc > bs) { bs = sc; best = s }
    }
    got[d] = best; free.delete(best)
  }
  return got.map(s => pal[s])
}
const SHADE_MEMO = new WeakMap<City, { key: string; rgb: [number, number, number][] }>()
/** districtShades memoised per city object (the builder makes a new city object per seed edit) */
export function shadesOf(c: City, base: [number, number, number]) {
  const key = base.join(','), m = SHADE_MEMO.get(c)
  if (m && m.key === key) return m.rgb
  const rgb = districtShades(c, base); SHADE_MEMO.set(c, { key, rgb }); return rgb
}
/** the colour one painted cell draws: a city code inside its city's ring = its district's shade; anything else = the code's colour */
export function dpCellRgb(code: number, x: number, z: number, cities: readonly City[] = CITIES): [number, number, number] {
  const k = code - DP_CITY0, c = k >= 0 ? cities[k] : undefined, base = dpRgb(code, cities)
  if (!c || c.districts.length < 2) return base
  const d = districtAt(c, x, z); if (!d) return base
  return shadesOf(c, base)[c.districts.indexOf(d)] ?? base
}
/** a cell painter for the 2D map and the Fly drape: (code, i, j) -> rgb, shades memoised per city */
export function dpCellPainter(cities: readonly City[] = CITIES): (code: number, i: number, j: number) => [number, number, number] {
  const bases = new Map<number, [number, number, number]>()
  return (code, i, j) => {
    let b = bases.get(code); if (!b) { b = dpRgb(code, cities); bases.set(code, b) }
    const k = code - DP_CITY0, c = k >= 0 ? cities[k] : undefined
    if (!c || c.districts.length < 2) return b
    const d = districtAt(c, (i + 0.5) * DP_CELL, (j + 0.5) * DP_CELL); if (!d) return b
    return shadesOf(c, b)[c.districts.indexOf(d)] ?? b
  }
}
export const isDpCode = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= DP_CODE_MAX

/** the cells a stroke from (x0, z0) to (x1, z1) with radius r sets to `code` (0 = erase). A solid round capsule (a border is an
 *  area, so no spray rim). Returns ONLY the cells that change, with their NEW value (0 = remove the key): one undo step. */
export function paintDistrict(cur: DistrictPaint | undefined, x0: number, z0: number, x1: number, z1: number, r: number, code: number): DistrictPaint {
  const d: DistrictPaint = {}, R = Math.max(r, DP_CELL * 0.75)
  const c = isDpCode(code) ? code : 0
  const dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz
  for (let j = dpCell(Math.min(z0, z1) - R); j <= dpCell(Math.max(z0, z1) + R); j++) for (let i = dpCell(Math.min(x0, x1) - R); i <= dpCell(Math.max(x0, x1) + R); i++) {
    const cx = (i + 0.5) * DP_CELL, cz = (j + 0.5) * DP_CELL
    const h = L2 > 0 ? Math.max(0, Math.min(1, ((cx - x0) * dx + (cz - z0) * dz) / L2)) : 0
    if (Math.hypot(cx - (x0 + dx * h), cz - (z0 + dz * h)) > R) continue
    const k = dpKey(i, j), old = cur?.[k] ?? 0
    if (old !== c) d[k] = c
  }
  return d
}

/** what is painted at a world point (0 = nothing) */
export const dpAt = (m: DistrictPaint | null | undefined, x: number, z: number) => m?.[dpKey(dpCell(x), dpCell(z))] ?? 0

/** junk-proof read of a layer's `dpaint` */
export function cleanDistrictPaint(j: unknown): DistrictPaint {
  const raw = (j as { dpaint?: unknown } | null)?.dpaint, out: DistrictPaint = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  let n = 0
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (n >= DP_MAX) break
    if (KEY.test(k) && isDpCode(v)) { out[k] = v; n++ }
  }
  return out
}
export const districtPaintCanon = (m: DistrictPaint | undefined) => Object.keys(m ?? {}).sort().map(k => [k, m![k]])
/** cells per code (the panel's counts) */
export function dpCounts(m: DistrictPaint | undefined): Record<number, number> {
  const out: Record<number, number> = {}
  for (const v of Object.values(m ?? {})) out[v] = (out[v] ?? 0) + 1
  return out
}

/** the layer as a texture's bytes for the Fly view: RGBA over the painted cells' bounding box. Without `rgb`: R = code (A 255).
 *  M455 s3: with `rgb` (dpCellPainter) the texel IS the cell's colour (sRGB bytes, A 255), so a district's shade reaches the drape.
 *  k x k cells a texel past 4096 a side (the first painted cell of a texel wins). null = nothing painted. */
export function districtPaintTexture(m: DistrictPaint, rgb?: (code: number, i: number, j: number) => [number, number, number]): { data: Uint8Array; w: number; h: number; x0: number; z0: number; cell: number } | null {
  let i0 = Infinity, j0 = Infinity, i1 = -Infinity, j1 = -Infinity
  const cells: [number, number, number][] = []
  for (const [key, v] of Object.entries(m)) {
    if (!isDpCode(v)) continue
    const u = key.indexOf('_'), i = +key.slice(0, u), j = +key.slice(u + 1)
    cells.push([i, j, v])
    if (i < i0) i0 = i; if (j < j0) j0 = j; if (i > i1) i1 = i; if (j > j1) j1 = j
  }
  if (!cells.length) return null
  let k = 1; while (Math.ceil((i1 - i0 + 1) / k) > 4096 || Math.ceil((j1 - j0 + 1) / k) > 4096) k++
  const w = Math.ceil((i1 - i0 + 1) / k), h = Math.ceil((j1 - j0 + 1) / k), data = new Uint8Array(w * h * 4)
  for (const [i, j, v] of cells) { const o = (Math.floor((j - j0) / k) * w + Math.floor((i - i0) / k)) * 4; if (!data[o + 3]) { if (rgb) { const c = rgb(v, i, j); data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2] } else data[o] = v; data[o + 3] = 255 } }
  return { data, w, h, x0: i0 * DP_CELL, z0: j0 * DP_CELL, cell: DP_CELL * k }
}
