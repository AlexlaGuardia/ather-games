// ── THE CLIMATE BANDS, LOOK ONLY (BETA M395 s0, behind `?bands=1`, default off) ───────────────────────────────────────────
// Alex 12-04: the map = 5 climate bands on the live Wilds (docs/plans/m395-whole-map-plan.md §2a, Magii 6f831ab: plain direction
// labels, no names). The bands are baked by tools/worldmap/m395/bake_bands.py (the same rules as the plan sketch) into
// public/open/wilds/bands.json: 64 m cells over the Wilds tile grid, one digit a cell (0 = no land, 1..5 = a band).
// Readers: the Wilds ground (wilds-scene.tsx chunkGeometry tints its vertex colours), the minimap + fold map (tile-picture.ts),
// the fold map's labels + places (panels.tsx AreaView) and the World Builder's Wilds (Fly ground + the whole-map overview).
// Flag off: nothing is fetched and every reader takes its old path (bandsLive() stays null).

import { useEffect, useState } from 'react'
import { GLADE_ANCHOR } from './moonwell'
import { GREG_WAYMARK } from './waymarks'
import { LINGSTON, LINGSTON_NAME } from './lingston'

export type BandId = 1 | 2 | 3 | 4 | 5
export interface BandGrid { cell: number; x0: number; z0: number; nx: number; nz: number; data: Uint8Array; labels: Partial<Record<BandId, [number, number]>> }

export const BAND_IDS: readonly BandId[] = [1, 2, 3, 4, 5]
/** plain direction labels only (Magii 6f831ab: no band names) */
export const BAND_LABEL: Record<BandId, string> = { 1: 'South', 2: 'The Spine', 3: 'Northwest', 4: 'Northeast', 5: 'East' }
/** the plan sketch's band colours (sRGB 0..255), docs/looks/m395-2026-12-03/bands-sketch.png */
export const BAND_RGB: Record<BandId, [number, number, number]> = { 1: [214, 190, 120], 2: [150, 115, 165], 3: [110, 160, 200], 4: [70, 190, 120], 5: [55, 125, 70] }
/** how far the ground's own colour goes toward its band's colour (3D ground) */
export const BAND_GROUND_MIX = 0.55
/** the map tint's opacity over the plate (minimap, fold map, builder overview) */
export const BAND_MAP_ALPHA = 0.5

/** the three places the look marks (world coords): the Glade (moonwell.ts anchor), Brightstead (the act-5 tower beside Greg's
 *  waymark, page.tsx towerSiteOf: 55 m off the stone), Lingston (lingston.ts) */
export const BAND_PLACES: readonly { id: string; name: string; x: number; z: number }[] = [
  { id: 'glade', name: 'Moonwell Glade', x: GLADE_ANCHOR.x, z: GLADE_ANCHOR.z },
  { id: 'brightstead', name: 'Brightstead', x: GREG_WAYMARK.x + 55, z: GREG_WAYMARK.z },
  { id: 'lingston', name: LINGSTON_NAME, x: LINGSTON.x, z: LINGSTON.z },
]
export const bandsFromUrl = (search: string): boolean => { try { return new URLSearchParams(search).get('bands') === '1' } catch { return false } }
const here = () => (typeof window === 'undefined' ? '' : window.location.search)

export function parseBands(j: unknown): BandGrid | null {
  const o = j as { cell?: unknown; x0?: unknown; z0?: unknown; nx?: unknown; nz?: unknown; rows?: unknown; labels?: unknown } | null
  if (!o || typeof o.cell !== 'number' || typeof o.x0 !== 'number' || typeof o.z0 !== 'number' || typeof o.nx !== 'number' || typeof o.nz !== 'number' || !Array.isArray(o.rows)) return null
  if (o.rows.length !== o.nz || o.cell <= 0) return null
  const data = new Uint8Array(o.nx * o.nz)
  for (let r = 0; r < o.nz; r++) {
    const row = o.rows[r]; if (typeof row !== 'string' || row.length !== o.nx) return null
    for (let c = 0; c < o.nx; c++) { const v = row.charCodeAt(c) - 48; data[r * o.nx + c] = v >= 0 && v <= 5 ? v : 0 }
  }
  const labels: BandGrid['labels'] = {}
  const lj = (o.labels ?? {}) as Record<string, unknown>
  for (const k of BAND_IDS) { const p = lj[String(k)]; if (Array.isArray(p) && typeof p[0] === 'number' && typeof p[1] === 'number') labels[k] = [p[0], p[1]] }
  return { cell: o.cell, x0: o.x0, z0: o.z0, nx: o.nx, nz: o.nz, data, labels }
}

/** the band of the 64 m cell holding world (x, z); 0 = none */
export function bandAt(g: BandGrid, x: number, z: number): number {
  const c = Math.floor((x - g.x0) / g.cell), r = Math.floor((z - g.z0) / g.cell)
  if (c < 0 || r < 0 || c >= g.nx || r >= g.nz) return 0
  return g.data[r * g.nx + c]
}

/** the band colour at world (x, z), blended over the 4 nearest cell centres (soft borders on the ground), sRGB 0..1; null = no
 *  band near. Cells with no band do not pull the colour (a coast keeps its band's tint to the water). */
export function bandColourAt(g: BandGrid, x: number, z: number): [number, number, number] | null {
  const fx = (x - g.x0) / g.cell - 0.5, fz = (z - g.z0) / g.cell - 0.5
  const c0 = Math.floor(fx), r0 = Math.floor(fz), tx = fx - c0, tz = fz - r0
  let R = 0, G = 0, B = 0, W = 0
  for (let dr = 0; dr <= 1; dr++) for (let dc = 0; dc <= 1; dc++) {
    const c = c0 + dc, r = r0 + dr
    if (c < 0 || r < 0 || c >= g.nx || r >= g.nz) continue
    const b = g.data[r * g.nx + c] as BandId | 0; if (!b) continue
    const w = (dc ? tx : 1 - tx) * (dr ? tz : 1 - tz); if (w <= 0) continue
    const q = BAND_RGB[b]; R += q[0] * w; G += q[1] * w; B += q[2] * w; W += w
  }
  return W > 1e-6 ? [R / W / 255, G / W / 255, B / W / 255] : null
}

/** the whole band raster as an RGBA picture, one pixel a cell (alpha 0 where no band), for the maps */
export function bandsRGBA(g: BandGrid, alpha = 255): Uint8ClampedArray {
  const out = new Uint8ClampedArray(g.nx * g.nz * 4)
  for (let k = 0; k < g.nx * g.nz; k++) {
    const b = g.data[k] as BandId | 0; if (!b) continue
    const q = BAND_RGB[b]; out[k * 4] = q[0]; out[k * 4 + 1] = q[1]; out[k * 4 + 2] = q[2]; out[k * 4 + 3] = alpha
  }
  return out
}

// ── the live grid (browser): fetched once when the flag is on; readers take bandsLive() (null = flag off / not loaded yet) ──
let live: BandGrid | null = null, rev = 0, pending: Promise<BandGrid | null> | null = null
const subs = new Set<() => void>()
export const bandsLive = (): BandGrid | null => live
export const bandsRev = (): number => rev
export function onBands(f: () => void): () => void { subs.add(f); return () => { subs.delete(f) } }
/** fetch the bands once (only when `on`, default = the page's ?bands=1); answers null when off or the file is missing */
export function loadBands(on: boolean = bandsFromUrl(here())): Promise<BandGrid | null> {
  if (!on) return Promise.resolve(null)
  if (live) return Promise.resolve(live)
  if (!pending) pending = fetch('/open/wilds/bands.json').then(r => (r.ok ? r.json() : null)).then(j => {
    live = parseBands(j); if (live) { rev++; for (const f of subs) f() }
    return live
  }).catch(() => null)
  return pending
}
/** a canvas picture of the bands (one pixel a cell), cached per grid */
const PICS = new WeakMap<BandGrid, HTMLCanvasElement>()
export function bandsPicture(g: BandGrid): HTMLCanvasElement {
  const hit = PICS.get(g); if (hit) return hit
  const c = document.createElement('canvas'); c.width = g.nx; c.height = g.nz
  const img = c.getContext('2d')!.createImageData(g.nx, g.nz); img.data.set(bandsRGBA(g)); c.getContext('2d')!.putImageData(img, 0, 0)
  PICS.set(g, c); return c
}

/** React: the live grid under the page's ?bands=1 (null when off; re-renders once it lands) */
export function useBands(on?: boolean): BandGrid | null {
  const [g, setG] = useState<BandGrid | null>(null)
  useEffect(() => {
    const want = on ?? bandsFromUrl(here()); if (!want) { setG(null); return }
    let dead = false
    const off = onBands(() => { if (!dead) setG(live) })
    loadBands(true).then(x => { if (!dead) setG(x) })
    return () => { dead = true; off() }
  }, [on])
  return on === false ? null : g
}
const URLS = new WeakMap<BandGrid, string>()
/** the band picture as a data URL (cached), for an svg <image> */
export function bandsDataURL(g: BandGrid): string { let u = URLS.get(g); if (!u) { u = bandsPicture(g).toDataURL(); URLS.set(g, u) } return u }
