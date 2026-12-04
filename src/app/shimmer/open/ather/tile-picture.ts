// ONE TILE'S MAP PICTURE — the plate (plate.ts), its node borders, the fold-mist over what you have not walked, and its
// waymark pins. The minimap and the fold map both compose tiles with THIS, so the two maps can never disagree.
// Browser-only (canvas). `tileOff` = the anchor tile's centre in continent coords (the fog's grid is continent-wide);
// (ox, oz) = this tile's centre in Wilds world coords.

import { atherPlate, atherPlateLazy } from './plate'
import { ATHER_CLOUD, drawCloud } from '../../ui/map-kit'
import { FOG_CELL, cellOrigin, type Fog } from './explored'
import { GREG_WAYMARK, type Waymark } from './waymarks'
import type { Wilds } from './wilds'
import { STATE_LOOK, type AreaState } from './spread-map'
import { bandsLive, bandsPicture, BAND_MAP_ALPHA } from './bands'   // M395 s0
import { athercretLive, athercretPicture, ATHERCRET_MAP_ALPHA } from './athercret'   // M395 s1

/** `state` = what it reads on the spread map (M121 s2: four states; Unseen is not drawn) */
export type Region = { id: string; poly: { x: number; z: number }[]; state: AreaState; /** M235 s2: under threat (the fold map pulses it) */ threat?: boolean }

// ── SETTLEMENTS on the maps (BETA M19): the scene hands the network's settlements over once it has them (network-scene.tsx);
// both maps compose through here, so the minimap and the fold map show them alike. World coords; a tile draws its own.
let mapSettlements: readonly { x: number; z: number }[] = [], settleRev = 0
export function setMapSettlements(s: readonly { x: number; z: number }[]) { if (s.length !== mapSettlements.length) { mapSettlements = s; settleRev++ } }
export const mapSettlementsRev = () => settleRev
// M395 s2 (?athercret=1 only; never set = nothing drawn): the path network v2 on the maps, trails tan, avenues pale athercret
let mapTrails: readonly { pts: readonly (readonly [number, number, number?])[] }[] = [], mapRoads: typeof mapTrails = []
export function setMapRoads(trails: typeof mapTrails, roads: typeof mapRoads) { mapTrails = trails; mapRoads = roads; settleRev++ }
/** M397: the fold map pins each settlement with the map icon family (ui/map-icons.tsx), World coords */
export const getMapSettlements = () => mapSettlements
export function composeTilePicture(c: HTMLCanvasElement, W: Wilds, o: {
  px: number; regions: Region[]; fog: Fog | null; tileOff: { x: number; z: number }; ox: number; oz: number; waymarks: Waymark[]
  /** M44 part 3 (minimap): don't build a missing plate now; draw a plain ground and let the caller recompose when plateRev bumps */
  lazy?: boolean
}): boolean {
  const N = o.px
  c.width = N; c.height = N
  const ctx = c.getContext('2d')!, sx = W.meta.sizeX, sz = W.meta.sizeZ, k = N / sx
  ctx.imageSmoothingEnabled = true
  const plate = o.lazy ? atherPlateLazy(W) : atherPlate(W)
  if (plate) ctx.drawImage(plate, 0, 0, N, N); else { ctx.fillStyle = '#c3d8a0'; ctx.fillRect(0, 0, N, N) }   // a plain meadow until the plate lands
  const P = (x: number, z: number): [number, number] => [(x + sx / 2) * k, (z + sz / 2) * (N / sz)]
  // M395 s0 (?bands=1): the climate bands tint the plate (the band raster's cells under this tile, smoothed); off = not drawn
  const bg = bandsLive()
  if (bg) {
    const pic = bandsPicture(bg), u0 = (o.ox - sx / 2 - bg.x0) / bg.cell, v0 = (o.oz - sz / 2 - bg.z0) / bg.cell
    ctx.save(); ctx.globalAlpha = BAND_MAP_ALPHA; ctx.imageSmoothingEnabled = true
    ctx.drawImage(pic, u0, v0, sx / bg.cell, sz / bg.cell, 0, 0, N, N); ctx.restore()
  }
  // M395 s1 (?athercret=1): the paved cells read athercret grey over the plate (and over the band tint); off = not drawn
  const ag = athercretLive()
  if (ag) {
    const pic = athercretPicture(ag), u0 = (o.ox - sx / 2 - ag.x0) / ag.cell, v0 = (o.oz - sz / 2 - ag.z0) / ag.cell
    ctx.save(); ctx.globalAlpha = ATHERCRET_MAP_ALPHA; ctx.imageSmoothingEnabled = true
    ctx.drawImage(pic, u0, v0, sx / ag.cell, sz / ag.cell, 0, 0, N, N); ctx.restore()
  }
  if (mapTrails.length || mapRoads.length) {
    const stroke = (ls: typeof mapTrails, col: string, w: number) => {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      for (const l of ls) { ctx.beginPath(); l.pts.forEach((q, i) => { const [x, y] = P(q[0] - o.ox, q[1] - o.oz); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y) }); ctx.stroke() }
    }
    stroke(mapTrails, '#d6c08e', Math.max(1.5, 3.2 * k * 2))
    stroke(mapRoads, '#3e3e3a', Math.max(3.5, 20 * k * 1.4)); stroke(mapRoads, '#cfcdc4', Math.max(2, 20 * k))
  }
  if (o.regions.length > 1) for (const r of o.regions) {
    if (r.state === 'unseen') continue   // M70 s2: Unseen = the plain map
    ctx.beginPath(); r.poly.forEach((p, i) => { const [x, y] = P(p.x, p.z); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y) }); ctx.closePath()
    const look = STATE_LOOK[r.state]; ctx.fillStyle = look.fill; ctx.fill()
    ctx.setLineDash(look.dash ? look.dash.map(d => d * Math.max(k, 0.4)) : []); ctx.lineWidth = Math.max(1.2, 3 * k)
    ctx.strokeStyle = look.line; ctx.stroke()
  }
  ctx.setLineDash([])
  if (o.fog) {
    const x0 = o.tileOff.x + o.ox - sx / 2, z0 = o.tileOff.z + o.oz - sz / 2, cellPx = N / (sx / FOG_CELL)
    // M235 s1: an uncovered zone is uncovered WHOLE, not only the walked ring: its fold-mist is cut away (the cloud goes on its own
    // layer, the zone outlines are erased from it, then it is laid over the plate and the tint)
    const open = o.regions.length > 1 ? o.regions.filter(r => r.state !== 'unseen') : []
    const fc = open.length && typeof document !== 'undefined' ? document.createElement('canvas') : null
    const fx = fc ? (fc.width = N, fc.height = N, fc.getContext('2d')) : null
    const target = fx ?? ctx
    drawCloud(target, o.fog, cellPx, -((x0 - cellOrigin.x) / FOG_CELL) * cellPx, -((z0 - cellOrigin.z) / FOG_CELL) * cellPx, ATHER_CLOUD)
    if (fx && fc) {
      fx.globalCompositeOperation = 'destination-out'; fx.fillStyle = '#000'
      for (const r of open) { fx.beginPath(); r.poly.forEach((p, i) => { const [x, y] = P(p.x, p.z); if (i) fx.lineTo(x, y); else fx.moveTo(x, y) }); fx.closePath(); fx.fill() }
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
