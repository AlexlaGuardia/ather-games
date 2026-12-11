// ONE TILE'S MAP PICTURE — the plate (plate.ts), its node borders, the fold-mist over what you have not walked, and its
// waymark pins. The minimap and the fold map both compose tiles with THIS, so the two maps can never disagree.
// Browser-only (canvas). `tileOff` = the anchor tile's centre in continent coords (the fog's grid is continent-wide);
// (ox, oz) = this tile's centre in Wilds world coords.

import { atherPlate, atherPlateLazy, plateWet } from './plate'
import { ATHER_CLOUD, drawCloud } from '../../ui/map-kit'
import { FOG_CELL, cellOrigin, type Fog } from './explored'
import { GREG_WAYMARK, type Waymark } from './waymarks'
import type { Wilds } from './wilds'
import { STATE_LOOK, type AreaState } from './spread-map'
import { bandsLive, bandsPicture, BAND_MAP_ALPHA, type BandGrid } from './bands'   // M395 s0
import { streetMask, streetRGBA, bandWash, type PaintTex } from './map-paint'   // M398 s1
import { groundPaintTextureOnce, type GroundPaint } from './ground-paint'
import { organicRing, cloudBreak, BREAK_ROUND_M } from './zone-cut'   // M550

/** `state` = what it reads on the spread map (M121 s2: four states; Unseen is not drawn) */
export type Region = { id: string; poly: { x: number; z: number }[]; state: AreaState }

// ── SETTLEMENTS on the maps (BETA M19): the scene hands the network's settlements over once it has them (network-scene.tsx);
// both maps compose through here, so the minimap and the fold map show them alike. World coords; a tile draws its own.
let mapSettlements: readonly { x: number; z: number }[] = [], settleRev = 0
export function setMapSettlements(s: readonly { x: number; z: number }[]) { if (s.length !== mapSettlements.length) { mapSettlements = s; settleRev++ } }
export const mapSettlementsRev = () => settleRev + pathsRev
// ── M396 s4: the network's PATHS on the maps: the same scene hand-over (network-scene.tsx), so the fold map draws the roads the
// minimap's 3D ribbons show. World coords; each tile strokes the legs that cross it, under the fold-mist (unwalked roads stay hidden).
type MapPath = { pts: readonly (readonly [number, number, ...(number | undefined)[]])[]; hw?: number }
let mapPaths: readonly MapPath[] = [], pathsRev = 0
export function setMapPaths(p: readonly MapPath[]) { if (p !== mapPaths) { mapPaths = p; pathsRev++ } }
export const getMapPaths = () => mapPaths
export const MAP_PATH_COLOUR = '#e6d6ad', MAP_PATH_EDGE = '#8a7650'
/** the path's drawn width in px at `k` px per metre: never under ~1.6 px, so a 3 m path still reads on a 3 km map */
export const mapPathPx = (hw: number, k: number) => Math.max(1.6, 2 * hw * k)
// ── M398 s1: the painted cities' STREETS (the published layer's Paths paint, ground-paint.ts) on the maps: the page hands the layer
// over once it has it (page.tsx, beside the ground's setGroundPaint); each tile bakes its street picture ONCE per layer (map-paint.ts
// streetMask off the texture the 3D ground builds) and lays it over the plate, under the paths and the fold-mist.
let mapStreets: GroundPaint | null = null
export function setMapStreets(gp: GroundPaint | null | undefined) { const v = gp && Object.keys(gp).length ? gp : null; if (v !== mapStreets) { mapStreets = v; pathsRev++; streetPics.clear() } }
const streetPics = new Map<string, HTMLCanvasElement | null>()
/** the tile's street picture at the plate's 2 m a pixel (null = no street on it), baked once per layer */
function streetPicture(W: Wilds, ox: number, oz: number): HTMLCanvasElement | null {
  if (!mapStreets || typeof document === 'undefined') return null
  const key = `${W.meta.name}|${ox}|${oz}`
  if (streetPics.has(key)) return streetPics.get(key)!
  const t = groundPaintTextureOnce(mapStreets) as PaintTex | null
  const s = streetMask(t, ox, oz, W.meta.sizeX, W.meta.sizeZ)
  let c: HTMLCanvasElement | null = null
  if (s.n) {
    c = document.createElement('canvas'); c.width = s.w; c.height = s.h
    const x = c.getContext('2d')!, img = x.createImageData(s.w, s.h); img.data.set(streetRGBA(s)); x.putImageData(img, 0, 0)
  }
  streetPics.set(key, c); while (streetPics.size > 16) streetPics.delete(streetPics.keys().next().value!)
  return c
}
// ── M398 s1 follow-up: the plate with the band hue on its land (water untouched), once per plate canvas + band grid
const WASHED = new WeakMap<HTMLCanvasElement, { bg: BandGrid; c: HTMLCanvasElement }>()
function washedPlate(plate: HTMLCanvasElement, bg: BandGrid, ox: number, oz: number, sx: number, sz: number): HTMLCanvasElement | null {
  const hit = WASHED.get(plate); if (hit && hit.bg === bg) return hit.c
  const wet = plateWet(plate), w = plate.width, h = plate.height
  if (!wet || wet.length !== w * h || typeof document === 'undefined') return null
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.imageSmoothingEnabled = true
  x.drawImage(bandsPicture(bg), (ox - sx / 2 - bg.x0) / bg.cell, (oz - sz / 2 - bg.z0) / bg.cell, sx / bg.cell, sz / bg.cell, 0, 0, w, h)
  const band = x.getImageData(0, 0, w, h).data
  x.clearRect(0, 0, w, h); x.drawImage(plate, 0, 0)
  const img = x.getImageData(0, 0, w, h)
  img.data.set(bandWash(img.data, band, wet, BAND_MAP_ALPHA)); x.putImageData(img, 0, 0)
  WASHED.set(plate, { bg, c }); return c
}
/** M397: the fold map pins each settlement with the map icon family (ui/map-icons.tsx), World coords */
export const getMapSettlements = () => mapSettlements
export function composeTilePicture(c: HTMLCanvasElement, W: Wilds, o: {
  px: number; regions: Region[]; fog: Fog | null; tileOff: { x: number; z: number }; ox: number; oz: number; waymarks: Waymark[]
  /** M44 part 3 (minimap): don't build a missing plate now; draw a plain ground and let the caller recompose when plateRev bumps */
  lazy?: boolean
  /** M550: the 8 neighbour tiles' regions (dx, dz in tiles), so a zone cut feathers across the tile seam instead of fading at it */
  near?: readonly NearRegions[]
}): boolean {
  const N = o.px
  c.width = N; c.height = N
  const ctx = c.getContext('2d')!, sx = W.meta.sizeX, sz = W.meta.sizeZ, k = N / sx
  ctx.imageSmoothingEnabled = true
  const plate = o.lazy ? atherPlateLazy(W) : atherPlate(W)
  // M395 s0 / M396 s2: the v2 Wilds' zone regions tint the plate (the region raster's cells under this tile, smoothed); off = not drawn
  // M398 s1 follow-up: on a known plate the wash is baked per plate on the LAND only (map-paint.ts bandWash), so the sea keeps its own blue
  const bg = bandsLive()
  const washed = plate && bg ? washedPlate(plate, bg, o.ox, o.oz, sx, sz) : null
  if (washed || plate) ctx.drawImage(washed ?? plate!, 0, 0, N, N); else { ctx.fillStyle = '#c3d8a0'; ctx.fillRect(0, 0, N, N) }   // a plain meadow until the plate lands
  const P = (x: number, z: number): [number, number] => [(x + sx / 2) * k, (z + sz / 2) * (N / sz)]
  if (bg && !washed) {
    const pic = bandsPicture(bg), u0 = (o.ox - sx / 2 - bg.x0) / bg.cell, v0 = (o.oz - sz / 2 - bg.z0) / bg.cell
    // M398 s1: a COLOUR wash (the band's hue over the plate's own light), so the hillshade, contours and canopy still read under it
    ctx.save(); ctx.globalAlpha = BAND_MAP_ALPHA; ctx.globalCompositeOperation = 'color'; ctx.imageSmoothingEnabled = true
    ctx.drawImage(pic, u0, v0, sx / bg.cell, sz / bg.cell, 0, 0, N, N); ctx.restore()
  }
  if (o.regions.length > 1) for (const r of o.regions) {
    if (r.state === 'unseen') continue   // M70 s2: Unseen = the plain map
    ctx.beginPath(); r.poly.forEach((p, i) => { const [x, y] = P(p.x, p.z); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y) }); ctx.closePath()
    const look = STATE_LOOK[r.state]; ctx.fillStyle = look.fill; ctx.fill()
    ctx.setLineDash(look.dash ? look.dash.map(d => d * Math.max(k, 0.4)) : []); ctx.lineWidth = Math.max(1.2, 3 * k)
    ctx.strokeStyle = look.line; ctx.stroke()
  }
  ctx.setLineDash([])
  const st = streetPicture(W, o.ox, o.oz)   // M398 s1: the painted cities' athercret streets
  if (st) { ctx.save(); ctx.imageSmoothingEnabled = N < st.width; ctx.drawImage(st, 0, 0, N, N); ctx.restore() }
  if (mapPaths.length) {   // M396 s4: the roads (an edge pass under a surface pass, as the 3D ribbons), legs near this tile only
    const pad = 40, inT = (x: number, z: number) => Math.abs(x - o.ox) <= sx / 2 + pad && Math.abs(z - o.oz) <= sz / 2 + pad
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    for (const pass of [0, 1]) {
      ctx.strokeStyle = pass ? MAP_PATH_COLOUR : MAP_PATH_EDGE
      for (const pth of mapPaths) {
        const w = mapPathPx(pth.hw ?? 1.6, k); ctx.lineWidth = pass ? w : w + 1.4
        ctx.beginPath(); let on = false
        for (let i = 0; i < pth.pts.length; i++) {
          const q = pth.pts[i], nx = pth.pts[Math.min(i + 1, pth.pts.length - 1)], pv = pth.pts[Math.max(i - 1, 0)]
          if (!inT(q[0], q[1]) && !inT(nx[0], nx[1]) && !inT(pv[0], pv[1])) { on = false; continue }
          const [x, y] = P(q[0] - o.ox, q[1] - o.oz); if (on) ctx.lineTo(x, y); else { ctx.moveTo(x, y); on = true }
        }
        ctx.stroke()
      }
    }
  }
  if (o.fog) {
    const x0 = o.tileOff.x + o.ox - sx / 2, z0 = o.tileOff.z + o.oz - sz / 2, cellPx = N / (sx / FOG_CELL)
    // M235 s1: an uncovered zone is uncovered WHOLE, not only the walked ring: its fold-mist is cut away (the cloud goes on its own
    // layer, the zone outlines are erased from it, then it is laid over the plate and the tint)
    const open = o.regions.length > 1 ? o.regions.filter(r => r.state !== 'unseen') : []
    // M550: the open zones here and in the neighbours (a neighbour's cut feathers over the seam into this tile)
    const rings = open.map(r => ({ poly: r.poly, dx: 0, dz: 0 }))
    for (const nb of o.near ?? []) if (nb.regions.length > 1) for (const r of nb.regions) if (r.state !== 'unseen') rings.push({ poly: r.poly, dx: nb.dx * sx, dz: nb.dz * sz })
    const fc = rings.length && typeof document !== 'undefined' ? document.createElement('canvas') : null
    const fx = fc ? (fc.width = N, fc.height = N, fc.getContext('2d')) : null
    const target = fx ?? ctx
    drawCloud(target, o.fog, cellPx, -((x0 - cellOrigin.x) / FOG_CELL) * cellPx, -((z0 - cellOrigin.z) / FOG_CELL) * cellPx, ATHER_CLOUD)
    if (fx && fc) {
      // M550: the cut is organic + feathered (zone-cut.ts), not a hard polygon: a straight Voronoi edge read as a square block
      cutZones(fx, N, sx, sz, o.ox, o.oz, rings, cellPx)
      ctx.drawImage(fc, 0, 0)
    }
  }
  const pin = (x: number, z: number, col: string, r: number) => {
    const [px, py] = P(x, z); ctx.fillStyle = col; ctx.strokeStyle = '#1a1410'; ctx.lineWidth = Math.max(1.2, 2.5 * k)
    ctx.beginPath(); ctx.arc(px, py, Math.max(3, r * k), 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  }
  if (W.meta.name === GREG_WAYMARK.tile) pin(GREG_WAYMARK.x, GREG_WAYMARK.z, '#e7c766', 9)
  for (const w of o.waymarks) if (w.tile === W.meta.name) pin(w.x, w.z, '#6fd3c4', 8)
  // a settlement: the warm burrow-tan the compass gives it (page.tsx marks), larger than a pin, under the walked fog's reveal
  for (const s of mapSettlements) { const lx = s.x - o.ox, lz = s.z - o.oz; if (Math.abs(lx) <= sx / 2 && Math.abs(lz) <= sz / 2) pin(lx, lz, '#d9c39a', 16) }
  return !!plate
}

// ── M550: THE ZONE CUT, ORGANIC + FEATHERED ───────────────────────────────────────────────────────────────────────────
/** A neighbour tile's regions, for the cut across the seam: (dx, dz) in tiles from this one. */
export type NearRegions = { dx: number; dz: number; regions: readonly Region[] }
/** The neighbours of tile (tx, ty) that are loaded, with their regions (the maps hold regionsByTile + the world's tile index). */
export function nearRegions(at: (tx: number, ty: number) => { name: string } | undefined, byTile: ReadonlyMap<string, readonly Region[]>, tx: number, ty: number): NearRegions[] {
  const out: NearRegions[] = []
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dz) continue
    const t = at(tx + dx, ty + dz), regions = t && byTile.get(t.name)
    if (regions?.length) out.push({ dx, dz, regions })
  }
  return out
}
/** Erase the open zones' mist from `fx` (the cloud layer, N px square = one tile of sx × sz metres centred on world (wx, wz)):
 *  each ring bent along zone-cut.ts's world field and filled on a padded mask (so a ring running past the tile still counts),
 *  then zone-cut.ts cloudBreak turns that coverage into a ragged, soft cloud break (s1b: corners dissolve, no fuzzy square),
 *  punched out. `rings` are tile-local metres, shifted by (dx, dz) metres for a neighbour's. `_cellPx` kept for the callers. */
export function cutZones(fx: CanvasRenderingContext2D, N: number, sx: number, sz: number, wx: number, wz: number, rings: readonly { poly: readonly { x: number; z: number }[]; dx: number; dz: number }[], _cellPx: number) {
  if (!rings.length || typeof document === 'undefined') return
  // the break is worked out on a grid of at most 2 m a px (the minimap's 1000 px tile would be 2.5 M px a recompose), then scaled up
  const NW = Math.min(N, Math.ceil(sx / 2)), kx = NW / sx, kz = NW / sz, mpp = sx / NW, up = N / NW
  const pad = Math.ceil((BREAK_ROUND_M * 3.2 + 30) / mpp), M = NW + 2 * pad   // past the blur's reach, so seams agree
  // ★ FRESH canvases every call, never module-level scratch: on prod (12-11) a shared pair re-sized per tile handed each tile the
  // PREVIOUS tile's mask (Chrome snapshots a canvas drawImage source lazily), so every tile on the map grew a copy of one zone's hole
  const cutA = document.createElement('canvas'), cutB = document.createElement('canvas')
  cutA.width = M; cutA.height = M; cutB.width = M; cutB.height = M
  const a = cutA.getContext('2d', { willReadFrequently: true })!, b = cutB.getContext('2d')!
  a.fillStyle = '#000'
  for (const r of rings) {
    const ring = organicRing(r.poly.map(p => ({ x: p.x + r.dx, z: p.z + r.dz })), wx, wz)
    a.beginPath()
    ring.forEach((p, i) => { const x = pad + (p.x + sx / 2) * kx, y = pad + (p.z + sz / 2) * kz; if (i) a.lineTo(x, y); else a.moveTo(x, y) })
    a.closePath(); a.fill()
  }
  const src = a.getImageData(0, 0, M, M).data, cov = new Float32Array(M * M)
  for (let i = 0; i < M * M; i++) cov[i] = src[i * 4 + 3] / 255
  const cut = cloudBreak(cov, M, mpp, wx - sx / 2 - pad * mpp + mpp / 2, wz - sz / 2 - pad * mpp + mpp / 2)
  const img = b.createImageData(M, M), d = img.data
  for (let i = 0; i < M * M; i++) d[i * 4 + 3] = Math.round(cut[i] * 255)
  b.putImageData(img, 0, 0)
  fx.save(); fx.globalCompositeOperation = 'destination-out'; fx.imageSmoothingEnabled = true; fx.drawImage(cutB, -pad * up, -pad * up, M * up, M * up); fx.restore()
}
