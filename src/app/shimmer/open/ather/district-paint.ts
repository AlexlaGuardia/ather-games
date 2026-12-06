// BETA M455 s2 (Alex 12-06 looks: "in creative mode the 'zone' tool we will replace with a more useful version for painting the
// district border (a dif color for each city and yellow for the wilds zones and brown for small lone villages) with a toggle like
// the pois so i can turn it on or off"): the World Builder's BORDERS paint. A sparse per-map layer, one cell = DP_CELL metres
// (world coords, key "i_j", the ground paint's key shape), value = which area the cell belongs to:
//   1 = a Wilds zone (yellow) · 2 = a lone village (brown) · 3 + k = CITIES[k] (its own colour; Brightstead = 3)
// CITIES is append-only, so a city's code never moves. A whole city is ONE colour: its districts are the Districts tool's lines.
// Painting only marks the map: NOTHING in the game reads it yet (zone ids, the Hollows gates and the node zones are unchanged).
// Rides in the layer as `dpaint`; 0 = the key is removed (an erased cell is no paint). PURE: no three, no React, no DOM.
import { CITIES, type City } from './districts'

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

/** the layer as a texture's bytes for the Fly view: RGBA over the painted cells' bounding box, R = code; k x k cells a texel past
 *  4096 a side (the first painted cell of a texel wins). null = nothing painted. */
export function districtPaintTexture(m: DistrictPaint): { data: Uint8Array; w: number; h: number; x0: number; z0: number; cell: number } | null {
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
  for (const [i, j, v] of cells) { const o = (Math.floor((j - j0) / k) * w + Math.floor((i - i0) / k)) * 4; if (!data[o]) { data[o] = v; data[o + 3] = 255 } }
  return { data, w, h, x0: i0 * DP_CELL, z0: j0 * DP_CELL, cell: DP_CELL * k }
}
