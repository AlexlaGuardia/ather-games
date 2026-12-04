// ── ATHERCRET PAVING, EAST BAND (BETA M395 s1, behind `?athercret=1`, default off) ─────────────────────────────────────────
// Alex 12-04 (LOCKED): the East band is paved first. Canon (Magii d97857b): athercret = the Moglin cities' paving; 60% built over.
// tools/worldmap/m395/bake_athercret.py bakes public/open/wilds/athercret-s1.json on the bands' 64 m grid, one char a cell:
//   '0' not East / no land · 'c' East coast fringe (never paved) · 'n' a nature pocket · 'f' a forced pocket (Glade r520,
//   settlements r200, Lingston r260; never paved) · 'p' PAVED. 60% of the East land cells ('n' + 'f' + 'p') are 'p'.
// Readers: the Wilds ground (wilds-scene.tsx chunkGeometry: paved = athercret grey), the parse-time keep-out (page.tsx: no tree,
// crystal or stone on a paved cell; ids still counted, so nothing renumbers), the minimap + fold map (tile-picture.ts).
// Flag off: nothing is fetched and every reader takes its old path (athercretLive() stays null).

import { useEffect, useState } from 'react'

export const ATHERCRET_URL = '/open/wilds/athercret-s1.json'
/** cell kinds in the grid's data */
export const AC = { none: 0, coast: 1, nature: 2, forced: 3, paved: 4 } as const
const KIND: Record<string, number> = { '0': AC.none, c: AC.coast, n: AC.nature, f: AC.forced, p: AC.paved }
export interface AthercretGrid { band: number; cell: number; x0: number; z0: number; nx: number; nz: number; data: Uint8Array; pockets: { id: string; x: number; z: number; r: number }[] }

/** athercret grey (sRGB 0..255): the plan sketch's city wash, a touch warm */
export const ATHERCRET_RGB: [number, number, number] = [112, 112, 107]   // 12-04 s1 first edesk look: 150 washed into the day fog; darker reads as paving
/** how far a fully paved ground goes to athercret grey (the rest keeps a hint of the land under it) */
export const ATHERCRET_GROUND_MIX = 0.92
/** the map's grey opacity over the plate (minimap, fold map) */
export const ATHERCRET_MAP_ALPHA = 0.78

export const athercretFromUrl = (search: string): boolean => { try { return new URLSearchParams(search).get('athercret') === '1' } catch { return false } }
const here = () => (typeof window === 'undefined' ? '' : window.location.search)

export function parseAthercret(j: unknown): AthercretGrid | null {
  const o = j as { band?: unknown; cell?: unknown; x0?: unknown; z0?: unknown; nx?: unknown; nz?: unknown; rows?: unknown; pockets?: unknown } | null
  if (!o || typeof o.cell !== 'number' || typeof o.x0 !== 'number' || typeof o.z0 !== 'number' || typeof o.nx !== 'number' || typeof o.nz !== 'number' || !Array.isArray(o.rows)) return null
  if (o.rows.length !== o.nz || o.cell <= 0) return null
  const data = new Uint8Array(o.nx * o.nz)
  for (let r = 0; r < o.nz; r++) {
    const row = o.rows[r]; if (typeof row !== 'string' || row.length !== o.nx) return null
    for (let c = 0; c < o.nx; c++) data[r * o.nx + c] = KIND[row[c]] ?? AC.none
  }
  const pockets = (Array.isArray(o.pockets) ? o.pockets : []).filter((p): p is { id: string; x: number; z: number; r: number } =>
    !!p && typeof p.id === 'string' && typeof p.x === 'number' && typeof p.z === 'number' && typeof p.r === 'number')
  return { band: typeof o.band === 'number' ? o.band : 5, cell: o.cell, x0: o.x0, z0: o.z0, nx: o.nx, nz: o.nz, data, pockets }
}

/** the kind of the 64 m cell holding world (x, z) */
export function cellKindAt(g: AthercretGrid, x: number, z: number): number {
  const c = Math.floor((x - g.x0) / g.cell), r = Math.floor((z - g.z0) / g.cell)
  if (c < 0 || r < 0 || c >= g.nx || r >= g.nz) return AC.none
  return g.data[r * g.nx + c]
}
export const pavedAt = (g: AthercretGrid, x: number, z: number): boolean => cellKindAt(g, x, z) === AC.paved

/** how paved world (x, z) reads on the ground, 0..1: the 4 nearest cell centres blended, then sharpened so a border is a
 *  short soft edge (about a quarter cell) and not a 64 m smear. Land cells only pull (a paved cell's grey stops at the water). */
export function pavedWeight(g: AthercretGrid, x: number, z: number): number {
  const fx = (x - g.x0) / g.cell - 0.5, fz = (z - g.z0) / g.cell - 0.5
  const c0 = Math.floor(fx), r0 = Math.floor(fz), tx = fx - c0, tz = fz - r0
  let P = 0, W = 0
  for (let dr = 0; dr <= 1; dr++) for (let dc = 0; dc <= 1; dc++) {
    const c = c0 + dc, r = r0 + dr
    if (c < 0 || r < 0 || c >= g.nx || r >= g.nz) continue
    const k = g.data[r * g.nx + c]; if (k === AC.none) continue
    const w = (dc ? tx : 1 - tx) * (dr ? tz : 1 - tz); if (w <= 0) continue
    if (k === AC.paved) P += w
    W += w
  }
  if (W <= 1e-6) return 0
  const t = Math.min(1, Math.max(0, (P / W - 0.3) / 0.4))
  return t * t * (3 - 2 * t)
}

/** the share of the band's land cells that are paved (the plan's 60%) */
export function pavedShare(g: AthercretGrid): { land: number; paved: number; share: number } {
  let land = 0, paved = 0
  for (const k of g.data) { if (k === AC.nature || k === AC.forced || k === AC.paved) land++; if (k === AC.paved) paved++ }
  return { land, paved, share: land ? paved / land : 0 }
}

/** the Wilds keep-out with the paving added: no tree / crystal / stone on a paved cell. null grid = `base` itself. */
export function athercretKeepOut(base: ((x: number, z: number) => boolean) | undefined, g: AthercretGrid | null): ((x: number, z: number) => boolean) | undefined {
  if (!g) return base
  const on = (x: number, z: number) => pavedAt(g, x, z)
  return base ? (x, z) => on(x, z) || base(x, z) : on
}

/** the paving as an RGBA picture, one pixel a cell (grey where paved, clear elsewhere), for the maps */
export function athercretRGBA(g: AthercretGrid, alpha = 255): Uint8ClampedArray {
  const out = new Uint8ClampedArray(g.nx * g.nz * 4), q = ATHERCRET_RGB
  for (let k = 0; k < g.nx * g.nz; k++) if (g.data[k] === AC.paved) { out[k * 4] = q[0]; out[k * 4 + 1] = q[1]; out[k * 4 + 2] = q[2]; out[k * 4 + 3] = alpha }
  return out
}

// ── the live grid (browser): fetched once when the flag is on; readers take athercretLive() (null = flag off / not loaded) ──
let live: AthercretGrid | null = null, rev = 0, pending: Promise<AthercretGrid | null> | null = null
const subs = new Set<() => void>()
export const athercretLive = (): AthercretGrid | null => live
export const athercretRev = (): number => rev
export function onAthercret(f: () => void): () => void { subs.add(f); return () => { subs.delete(f) } }
/** fetch the paving once (only when `on`, default = the page's ?athercret=1); null when off or the file is missing */
export function loadAthercret(on: boolean = athercretFromUrl(here())): Promise<AthercretGrid | null> {
  if (!on) return Promise.resolve(null)
  if (live) return Promise.resolve(live)
  if (!pending) pending = fetch(ATHERCRET_URL).then(r => (r.ok ? r.json() : null)).then(j => {
    live = parseAthercret(j); if (live) { rev++; for (const f of subs) f() }
    return live
  }).catch(() => null)
  return pending
}
const PICS = new WeakMap<AthercretGrid, HTMLCanvasElement>()
/** a canvas picture of the paving (one pixel a cell), cached per grid */
export function athercretPicture(g: AthercretGrid): HTMLCanvasElement {
  const hit = PICS.get(g); if (hit) return hit
  const c = document.createElement('canvas'); c.width = g.nx; c.height = g.nz
  const img = c.getContext('2d')!.createImageData(g.nx, g.nz); img.data.set(athercretRGBA(g)); c.getContext('2d')!.putImageData(img, 0, 0)
  PICS.set(g, c); return c
}
/** React: the live grid under the page's ?athercret=1 (null when off; re-renders once it lands) */
export function useAthercret(): AthercretGrid | null {
  const [g, setG] = useState<AthercretGrid | null>(null)
  useEffect(() => {
    if (!athercretFromUrl(here())) { setG(null); return }
    let dead = false
    const off = onAthercret(() => { if (!dead) setG(live) })
    loadAthercret(true).then(x => { if (!dead) setG(x) })
    return () => { dead = true; off() }
  }, [])
  return g
}
