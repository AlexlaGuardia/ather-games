'use client'
// THE ATHER'S MINIMAP — the same box, frame and keeper as the continent's (Alex 11-15: one UI through the whole game).
// North up, the keeper's dot turns. In the Wilds: a 240 m crop of the tile map under the same fold-mist as the fold
// map, node borders (grey dashed = infected, green = cleared), waymarks. On the plot: the garden grid (held squares
// green, mist over the rest), the gate and Gregory. Click it for the fold map, like M.
//
// The tile picture is composed ONCE per change (fog walked, a waymark planted, a node cleared) into an offscreen
// canvas; a frame only crops it. Per frame cost = one drawImage + a dot.

import { useEffect, useRef, useState } from 'react'
import { HearthMapFrame } from '../../ui/hearth-hud'
import { hudMapBox } from '../../ui/hearth-hud-layer'
import type { HudSize } from '../../ui/hud-flag'
import { drawKeeper } from '../../ui/map-kit'
import { screenHeading } from '../../voxel3d/map-heading'
import type { Fog } from './explored'
import { drawDrift, fogDriftOn, newDriftCache } from './fog-drift'   // BETA M398 s2
import { GREG_WAYMARK, type Waymark } from './waymarks'
import { nearestMark, drawRim } from './minimap-rim'   // M397: compass rim + nearest waymark/gate
import { chordColour } from '../shared/chord'   // M347 s1: party pings on the minimap
import { seenPings } from '../shared/party-ping'
import { liveMates } from '../shared/party-ping-view'   // M347 s3: chord mates on the minimap (all of them)
import { GATE, GREG, PLOT_R } from './plot'
import { TILE_M, type WildsWorld } from './wilds-world'
import { plotPlate, PLOT_MPP, plateRev, plateReady } from './plate'
import { composeTilePicture, mapSettlementsRev, nearRegions, type Region } from './tile-picture'
import type { CompassPose } from '../shared/game-hud'
import { D, type Frame } from './cluster'
import { guides } from '../shared/journal'
import { MEADOW_CELL, type Meadow } from './meadow'
import { useBands, bandsRev } from './bands'   // M395 s0: ?bands=1 tints the tiles (tile-picture.ts)

/** The cluster meadow as a picture, one pixel a cell: grass lighter up the hills, dirt paths, the square; the void and
 *  the islands clear (each island draws its own plate over it). Cached per meadow. */
const MEADOW_PICS = new WeakMap<Meadow, HTMLCanvasElement>()
function meadowPicture(m: Meadow): HTMLCanvasElement {
  const hit = MEADOW_PICS.get(m); if (hit) return hit
  const cn = m.n - 1, cv = document.createElement('canvas'); cv.width = cv.height = cn
  const g = cv.getContext('2d')!, img = g.createImageData(cn, cn)
  for (let b = 0; b < cn; b++) for (let a = 0; a < cn; a++) {
    const k = b * cn + a, o = k * 4
    if (!m.land[k]) continue
    const y = m.h[b * m.n + a], t = Math.max(0, Math.min(1, (y - 3) / 12))
    const [r, gg, bl] = m.kind[k] === 1 ? [222, 205, 160] : m.kind[k] === 2 ? [180, 215, 140] : [156 + 40 * t, 196 + 22 * t, 106 + 25 * t]
    img.data[o] = r; img.data[o + 1] = gg; img.data[o + 2] = bl; img.data[o + 3] = 255
  }
  for (const t of m.trees) { const a = Math.floor((t.x - m.x0) / MEADOW_CELL), b = Math.floor((t.z - m.z0) / MEADOW_CELL); for (const [da, db] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const o = ((b + db) * cn + a + da) * 4; if (o >= 0 && o < img.data.length) { img.data[o] = 95; img.data[o + 1] = 145; img.data[o + 2] = 80; img.data[o + 3] = 255 } } }
  g.putImageData(img, 0, 0); MEADOW_PICS.set(m, cv); return cv
}

const REACH = 120          // Wilds: metres from centre to edge
const PLOT_REACH = 120     // plot: the keeper's neighbourhood (the 300 m island no longer fits whole at minimap scale)
const COMP = 1000          // composed tile picture, px

export function AtherMiniMap({ size, zone, world, wrev, fog, tileOff, pose, waymarks, regionsByTile, owned, onExpand, cluster, quest }: {
  /** M146: First Steps is on: draw the journal's marks (the current step's), held to the edge when they are far */
  quest?: boolean
  size: HudSize; zone: 'plot' | 'wilds'
  /** the streamed Wilds (wilds-world.ts): every loaded tile composes its own picture; a frame draws the ones in view */
  world: WildsWorld; wrev: number
  fog: Fog | null; tileOff: { x: number; z: number }
  pose: React.RefObject<CompassPose | null>; waymarks: Waymark[]
  /** each loaded tile's node borders, in that tile's LOCAL coords */
  regionsByTile: Map<string, Region[]>
  owned: ReadonlySet<string>; onExpand: () => void
  /** linked plots (cluster.ts): sketched round the island, the shared ground and the bridges */
  cluster?: Frame
}) {
  const box = hudMapBox(size)
  const cv = useRef<HTMLCanvasElement>(null)
  const comps = useRef(new Map<string, HTMLCanvasElement>())
  const sigs = useRef(new Map<string, string>())
  const platePending = useRef(false), prvRef = useRef(0), [prv, setPrv] = useState(0)   // M44 part 3: lazy plates (plate.ts atherPlateLazy)
  const ver = useRef(0)
  const bandG = useBands()   // M395 s0: recompose once the bands land (null without ?bands=1)
  const questRef = useRef(quest); questRef.current = quest
  const clusterRef = useRef(cluster); clusterRef.current = cluster
  const wmRef = useRef(waymarks); wmRef.current = waymarks   // M397: the nearest-waymark readout
  const fogRef = useRef({ fog, tileOff }); fogRef.current = { fog, tileOff }   // BETA M398 s2: the drift reads them per frame

  // compose each loaded tile's picture whenever what it shows changes: its plate, its node borders, the fog over it
  // (the fog is one continent grid; `tileOff` is the anchor tile's centre in continent coords), its waymarks
  useEffect(() => {
    if (zone !== 'wilds') return
    const keep = new Set<string>(); let missing = false
    const here = pose.current ? world.tileAtPoint(pose.current.x, pose.current.z)?.W.meta.name : undefined
    for (const [name, W] of world.loaded) {
      keep.add(name)
      // the fog moves only where you walk: only YOUR tile recomposes on a fog change; the rest when their borders,
      // pins or the loaded set change (a full redraw of nine tiles every quarter-second would stutter)
      const tt = world.byName.get(name)!, near = nearRegions((a, b) => world.at(a, b), regionsByTile, tt.tx, tt.ty)   // M550: the zone cut feathers across the seams
      const sig = `${plateReady(name) ? 'P' : 'p'}|${wrev}|${regionsByTile.get(name)?.map(r => r.state.charAt(0)).join('') ?? ''}|${near.map(n => n.regions.map(r => r.state.charAt(0)).join('')).join(',')}|${waymarks.length}|${mapSettlementsRev()}${bandsRev() ? `|b${bandsRev()}` : ''}${name === here ? `|${fog?.rev ?? 0}` : ''}`
      if (sigs.current.get(name) === sig && comps.current.has(name)) continue
      sigs.current.set(name, sig)
      const c = comps.current.get(name) ?? document.createElement('canvas'); comps.current.set(name, c)
      const t = world.byName.get(name)!
      if (!composeTilePicture(c, W, { px: COMP, regions: regionsByTile.get(name) ?? [], fog, tileOff, ox: t.tx * TILE_M, oz: t.ty * TILE_M, waymarks, lazy: true, near })) missing = true
    }
    platePending.current = missing
    for (const n of [...comps.current.keys()]) if (!keep.has(n)) { comps.current.delete(n); sigs.current.delete(n) }
    ver.current++
  }, [zone, world, wrev, fog, fog?.rev, tileOff, waymarks, regionsByTile, pose, prv, bandG])
  // M44 part 3: a new tile's plate is built a slice at a time (plate.ts); recompose when one lands
  useEffect(() => { const t = setInterval(() => { if (platePending.current && plateRev() !== prvRef.current) { prvRef.current = plateRev(); setPrv(prvRef.current) } }, 150); return () => clearInterval(t) }, [])

  // per frame: crop round the keeper (Wilds) or draw the garden (plot), then the keeper
  useEffect(() => {
    const c = cv.current; if (!c) return
    c.width = box.size * 2; c.height = box.size * 2
    let id = 0, last = ''
    const drift = fogDriftOn(location.search), dcache = newDriftCache()   // BETA M398 s2 (?fog=1)
    const tick = () => {
      id = requestAnimationFrame(tick)
      const p = pose.current; if (!p) return
      const key = `${wmRef.current.length},${zone},${Math.round(p.x * 2)},${Math.round(p.z * 2)},${Math.round(p.yaw * 30)},${ver.current},${owned.size},${clusterRef.current?.mates.length ?? 0},${questRef.current ? guides('wilds').markers.map(m => `${m.x | 0}:${m.z | 0}`).join() : ''}${drift && zone === 'wilds' ? `|d${Math.floor(performance.now() / 80)}` : ''}`
      const pings = zone === 'wilds' ? seenPings(performance.now() / 1000) : []   // M347 s1 (M364: aim pings within 90 m)
      const mates = zone === 'wilds' ? liveMates() : []   // M347 s3
      const k2 = key + pings.map(q => `${q.from}${q.at}`).join() + mates.map(m => `${m.id}${Math.round(m.x)},${Math.round(m.z)}`).join()
      if (k2 === last) return
      last = k2
      const ctx = c.getContext('2d')!, S = c.width
      // M397: the nearest waymark (Wilds: Gregory's + yours) or the gate (plot), for the rim's readout
      const marks = zone === 'wilds'
        ? [GREG_WAYMARK, ...wmRef.current].filter(w => world.byName.has(w.tile)).map(w => { const o = world.offsetOf(w.tile); return { x: w.x + o.x, z: w.z + o.z } })
        : [{ x: GATE.x, z: GATE.z }]
      const near = nearestMark(p, marks)
      c.dataset.miniNear = near ? String(Math.round(near.d)) : ''
      c.dataset.miniRim = 'NESW'
      if (zone === 'wilds') {
        // every tile in view, placed by its centre (tiles meet exactly, so the picture is seamless)
        ctx.fillStyle = '#080614'; ctx.fillRect(0, 0, S, S)
        const kpx = S / (REACH * 2)
        ctx.imageSmoothingEnabled = true
        for (const [name, m] of comps.current) {
          const t = world.byName.get(name)!, left = t.tx * TILE_M - TILE_M / 2, top = t.ty * TILE_M - TILE_M / 2
          const dx = S / 2 + (left - p.x) * kpx, dy = S / 2 + (top - p.z) * kpx, ds = TILE_M * kpx
          if (dx > S || dy > S || dx + ds < 0 || dy + ds < 0) continue
          ctx.drawImage(m, dx, dy, ds, ds)
        }
        const fr = fogRef.current   // BETA M398 s2 (?fog=1): the unwalked land's drifting cloud, over the tiles, under the marks
        if (drift && fr.fog) c.dataset.fogShare = drawDrift(ctx, fr.fog, dcache, p.x - REACH + fr.tileOff.x, p.z - REACH + fr.tileOff.z, 1 / kpx, performance.now() / 1000).toFixed(3)
        if (questRef.current) for (const m of guides('wilds').markers) {
          const qx = (m.x - p.x) * kpx, qz = (m.z - p.z) * kpx, lim = S / 2 - 12, f = Math.min(1, lim / Math.max(Math.abs(qx), Math.abs(qz), 1))
          ctx.fillStyle = '#ff9a4a'; ctx.strokeStyle = '#1a1410'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(S / 2 + qx * f, S / 2 + qz * f, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
        }
        for (const m of pings) {   // M347 s1: the party's pings, held on the rim when off the map
          const qx = (m.x - p.x) * kpx, qz = (m.z - p.z) * kpx, lim = S / 2 - 12, f = Math.min(1, lim / Math.max(Math.abs(qx), Math.abs(qz), 1))
          ctx.fillStyle = chordColour(m.from); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(S / 2 + qx * f, S / 2 + qz * f, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
        }
        for (const m of mates) {   // M347 s3: each chord mate, a small dot in their chord colour, held on the rim when off the map
          const qx = (m.x - p.x) * kpx, qz = (m.z - p.z) * kpx, lim = S / 2 - 10, f = Math.min(1, lim / Math.max(Math.abs(qx), Math.abs(qz), 1))
          ctx.fillStyle = chordColour(m.id); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(S / 2 + qx * f, S / 2 + qz * f, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
        }
      } else {
        // LINKED (Alex 11-15: "my plot is still centered"): the map frames the whole cluster, centred on the shared
        // middle, so your plot sits in ITS corner with the bridges between; alone, it frames your island as before
        const f = clusterRef.current, linked = !!(f?.linked && f.middle)
        const reach = linked ? D + PLOT_R + 52 : PLOT_REACH
        const cx = linked ? f!.middle!.x : p.x, cz = linked ? f!.middle!.z : p.z
        const k = S / (reach * 2), X = (x: number) => S / 2 + (x - cx) * k, Z = (z: number) => S / 2 + (z - cz) * k
        ctx.fillStyle = '#080614'; ctx.fillRect(0, 0, S, S)
        ctx.imageSmoothingEnabled = true
        // every plot as its own plate (plate.ts): yours, and each mate's with THEIR squares, turned as it stands (the
        // canvas turns the opposite way to three's rotation.y, since its y runs down where three's z does)
        const plate = (ox: number, oz: number, o: ReadonlySet<string>, rot = 0) => {
          const { canvas: pl, extent: E } = plotPlate(o, linked)
          ctx.save(); ctx.translate(X(ox), Z(oz)); ctx.rotate(-rot)
          ctx.drawImage(pl, -E * k, -E * k, 2 * E * k, 2 * E * k); ctx.restore()
        }
        if (linked && f!.meadow) { const mp = meadowPicture(f!.meadow); ctx.drawImage(mp, X(f!.meadow.x0), Z(f!.meadow.z0), (f!.meadow.n - 1) * MEADOW_CELL * k, (f!.meadow.n - 1) * MEADOW_CELL * k) }
        plate(0, 0, owned)
        if (linked) {
          for (const m of f!.mates) plate(m.x, m.z, new Set(m.owned), m.rot)
          // the paths over the meadow (the meadow itself is drawn under every plate, below)
          ctx.strokeStyle = '#e6d6ad'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
          for (const pth of f!.paths) { ctx.lineWidth = Math.max(2.5, pth.w * k); ctx.beginPath(); pth.pts.forEach(([x, z], i) => i ? ctx.lineTo(X(x), Z(z)) : ctx.moveTo(X(x), Z(z))); ctx.stroke() }
          ctx.fillStyle = '#efe0a8'; ctx.beginPath(); ctx.arc(X(f!.middle!.x), Z(f!.middle!.z), Math.max(2.5, 6 * k), 0, Math.PI * 2); ctx.fill()
        }
        const dot = (x: number, z: number, col: string, r = 6) => { ctx.fillStyle = col; ctx.strokeStyle = '#1a1410'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(x), Z(z), r, 0, Math.PI * 2); ctx.fill(); ctx.stroke() }
        dot(GATE.x, GATE.z, '#e7c766', linked ? 3.5 : 6); dot(GREG.x, GREG.z, '#c9a27a', linked ? 3.5 : 6)
        // the keeper where they stand (the map no longer follows you while it frames the cluster)
        if (linked) { drawRim(ctx, S, near, zone); drawKeeper(ctx, X(p.x), Z(p.z), screenHeading(-Math.sin(p.yaw), -Math.cos(p.yaw)), 5); return }
      }
      drawRim(ctx, S, near, zone)
      drawKeeper(ctx, S / 2, S / 2, screenHeading(-Math.sin(p.yaw), -Math.cos(p.yaw)), 6)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [box.size, zone, world, pose, owned])

  return (
    <>
      <canvas ref={cv} onClick={onExpand} title="Fold map (M)" data-map="mini" style={{ position: 'fixed', top: box.top, right: box.right, width: box.size, height: box.size,
        zIndex: box.z, borderRadius: 12, cursor: 'pointer', boxShadow: '0 4px 18px rgba(0,0,0,0.35)' }} />
      <HearthMapFrame face="full" box={box} />
    </>
  )
}
