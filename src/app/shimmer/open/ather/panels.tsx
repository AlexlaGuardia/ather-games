'use client'

// The two panels the plot opens: the GATE's fold map (fast travel through the fold network) and GREGORY's ground
// (buy garden squares with grey matter, once the grimoire allows the ring). Flat DOM over the canvas.

import { FogDriftLayer } from './fog-drift-layer'   // BETA M398 s2
import { fogDriftOn } from './fog-drift'
import { gregSendOff, gregRepeat } from '../business/errand-lines'
import { useEffect, useMemo, useRef } from 'react'
import { useMountSound } from '../shared/ui-sounds'   // M339
import { tileCentreWorld, type Wilds } from './wilds'
import { atherPlate } from './plate'
import { useBands, type BandGrid, type BandId } from './bands'   // M395 s0
import { composeTilePicture, mapSettlementsRev, getMapSettlements, type Region } from './tile-picture'
import { AREA_STATES, STATE_LOOK, STATE_WORD } from './spread-map'   // M70 s2, M121 s2
import { TILE_M, type WildsWorld } from './wilds-world'
import { GREG_WAYMARK, MAX_WAYMARKS, isLit, UNLIT_LABEL, PLANT_HINT, type Waymark } from './waymarks'
import { BIOME_NAME } from './wilds'
import { cellOrigin, FOG_CELL, walkedShare, isRevealed, type Fog } from './explored'
import { drawCloud, ATHER_CLOUD } from '../../ui/map-kit'
import type { Pitstop } from '../continent/pitstops'
import { HearthFrame, H } from '../../ui/hearth'
import { PanZoomBox, PIN_KEEP } from '../../ui/pan-zoom-view'
import { MapIcon, MapIconLegend } from '../../ui/map-icons'   // M397: one icon family + the click-to-filter legend
import type { MapIconKind } from '../../ui/map-filter'
import { GRID, sqId, ringOf, canBuy, RING_PAGES, GRIMOIRE_SIZE, type Garden } from './plot'
import { FriendDoor } from './brewing-card'   // M188 s4
import { MapPings, PingHint } from '../shared/party-ping-map'   // M347 s1: party pings on the fold map
import { MapWaypoints, WaypointPicker } from '../shared/waypoint-map'   // BETA M399 s1: player waypoints (own dropdown)
import { ALL_OPEN, type MapUnlock } from './map-unlock'   // M403 s1
import { BRIGHTSTEAD_GATE_ID } from './settlement-gates'   // BETA M399 s2
import { brightsteadRow } from './brightstead-stop'   // BETA M455
import { districtEdges } from './district-edits'   // BETA M445 s3
import type { City } from './districts'
import { gateName, GATE_SHUT } from './settlement-gate-words'

export type Dest =
  | { kind: 'home' }
  | { kind: 'glade' }   // M67 s1b (Alex 11-22): the closed Glade stays on the Ather map, under your garden, for every keeper
  | { kind: 'waymark'; w: Waymark }
  | { kind: 'landing'; id: string; name: string }
  | { kind: 'lingston' }   // BETA M402 s7 (spine only): the ATC's Green at Lingston
  | { kind: 'brightstead' }   // BETA M402 s5 (spine act 5 only): Brightstead's tower door
  | { kind: 'gate'; id: string }   // BETA M399 s2: a gate (settlement-gates.ts): Brightstead's (Greg's portal), or a cleared settlement's

/** Rune Hold's public gate-landing (gates.md 08-12): the first pitstop door, open from the start. THE HALLWAY
 *  (gates.md 11-14) adds a door per city the keeper has visited; the list comes from continent/pitstops.ts. */
export const LANDING: Pitstop = { id: 'rune-hold', name: 'Rune Hold', x: 255, z: 53 }

// ★ Both panels wear the Carved Hearth frame with the red close (Alex 11-15: "the menu look as well with a red close
// button as all menus should have"). Body text is the frame's ink on parchment; the maps stay pictures.
const label: React.CSSProperties = { color: H.inkSoft, fontSize: 10, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase' }
const pin = (bg: string, size: number): React.CSSProperties => ({
  position: 'absolute', width: size, height: size, margin: -size / 2, borderRadius: size, background: bg,
  boxShadow: '0 0 0 2px rgba(20,24,28,0.75)', border: 0, padding: 0, cursor: 'pointer', ...PIN_KEEP,   // M100: same size on screen at any zoom
})

/** The streamed Wilds round you (your tile and its neighbours, 3 km), each tile composed exactly as the minimap does.
 *  ★ THE Ather Wilds map (Alex 11-27, M236 s2: "the Ather Wilds map is the TEMPLATE for every map"): the fold map draws it from the
 *  keeper's spread state; Greg's tutorial map (greg-wilds-map.tsx) draws the SAME component from a display-only state. */
export function AreaView({ world, regionsByTile, cx, cz, fog, tileOff, waymarks }: {
  world: WildsWorld; regionsByTile: Map<string, Region[]>; cx: number; cz: number; fog: Fog | null; tileOff: { x: number; z: number }; waymarks: Waymark[]
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  // M236 s2: each tile's picture is kept while its inputs are the same (same regions array, fog + rev, waymarks, plate), so a
  // change on one tile (Greg's ripple, a zone turning) recomposes that tile only
  const tiles = useRef(new Map<string, { c: HTMLCanvasElement; key: unknown[] }>())
  const bandG = useBands()   // M395 s0 (?bands=1): the tiles tint by band (tile-picture.ts); labels + places drawn over (null = off)
  useEffect(() => {
    const c = ref.current; if (!c) return
    const PER = 500; c.width = PER * 3; c.height = PER * 3
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#5c70b2'; ctx.fillRect(0, 0, c.width, c.height)   // sea where no tile stands (the Atlas Ather water)
    const tx0 = Math.round(cx / TILE_M), ty0 = Math.round(cz / TILE_M), keep = new Set<string>()
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const t = world.at(tx0 + dx, ty0 + dy), W = t && world.loaded.get(t.name)
      if (!t || !W) continue
      const regions = regionsByTile.get(t.name) ?? [], key = [W, regions, fog, fog?.rev, tileOff.x, tileOff.z, waymarks, mapSettlementsRev(), bandG]
      let e = tiles.current.get(t.name)
      if (!e || e.key.length !== key.length || e.key.some((v, i) => v !== key[i])) {
        const tmp = e?.c ?? document.createElement('canvas')
        composeTilePicture(tmp, W, { px: PER, regions, fog, tileOff, ox: t.tx * TILE_M, oz: t.ty * TILE_M, waymarks })
        tiles.current.set(t.name, e = { c: tmp, key })
      }
      keep.add(t.name); ctx.drawImage(e.c, (dx + 1) * PER, (dy + 1) * PER)
    }
    for (const k of [...tiles.current.keys()]) if (!keep.has(k)) tiles.current.delete(k)
  }, [world, regionsByTile, cx, cz, fog, fog?.rev, tileOff, waymarks, bandG])
  // M235 s2: over the picture, the zones lost (void, outlined) and the one under threat (pulses), in world metres
  const tx0 = Math.round(cx / TILE_M), ty0 = Math.round(cz / TILE_M)
  const marks = [...regionsByTile].flatMap(([name, rs]) => { const t = world.byName.get(name); return t && Math.abs(t.tx - tx0) <= 1 && Math.abs(t.ty - ty0) <= 1 ? rs.filter(r => r.threat || r.state === 'lost').map(r => ({ ...r, key: `${name}|${r.id}|${r.poly[0]?.x}`, pts: r.poly.map(p => `${p.x + t.tx * TILE_M},${p.z + t.ty * TILE_M}`).join(' ') })) : [] })
  return (
    <div data-wilds-map style={{ position: 'relative', width: '100%', height: '100%' }}>
      <canvas ref={ref} style={{ width: '100%', height: '100%', display: 'block' }} />
      {marks.length > 0 && (
        <svg viewBox={`${(tx0 - 1.5) * TILE_M} ${(ty0 - 1.5) * TILE_M} ${3 * TILE_M} ${3 * TILE_M}`} preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
          {marks.map(r => (
            <polygon key={r.key} points={r.pts} vectorEffect="non-scaling-stroke" data-area-state={r.state} data-threat={r.threat ? '1' : undefined}
              fill={r.threat ? 'rgba(200,120,255,0.18)' : 'none'} stroke={r.threat ? 'rgba(200,120,255,0.95)' : STATE_LOOK.lost.line} strokeWidth={r.threat ? 4 : 2} strokeLinejoin="round">
              {r.threat && <animate attributeName="stroke-opacity" values="1;0.15;1" dur="1.1s" repeatCount="indefinite" />}
            </polygon>
          ))}
        </svg>
      )}
      {bandG && <BandMarks g={bandG} x0={(tx0 - 1.5) * TILE_M} z0={(ty0 - 1.5) * TILE_M} span={3 * TILE_M} />}
    </div>
  )
}

/** BETA M445 s3: each city's ring and its district lines over the fold map, in world metres (district-edits.ts districtEdges) */
function DistrictLines({ cities, x0, z0, span }: { cities: readonly City[]; x0: number; z0: number; span: number }) {
  const segs = useMemo(() => cities.map(c => ({ c, e: districtEdges(c, 20) })), [cities])
  return (
    <svg viewBox={`${x0} ${z0} ${span} ${span}`} preserveAspectRatio="none" data-district-lines={segs.reduce((a, s) => a + s.e.length, 0)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      {segs.map(({ c, e }) => (
        <g key={c.id} data-district-city={c.id}>
          <circle cx={c.ring.x} cy={c.ring.z} r={c.ring.r} fill="none" stroke="rgba(255,236,190,0.75)" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeDasharray="6 4" />
          <path d={e.map(([a, b, cc, d]) => `M${a} ${b}L${cc} ${d}`).join('')} fill="none" stroke="rgba(255,236,190,0.6)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        </g>
      ))}
    </svg>
  )
}

/** M395 s0 (?bands=1): the band labels (plain directions) and the three places, over the fold map, in world metres */
function BandMarks({ g, x0, z0, span }: { g: BandGrid; x0: number; z0: number; span: number }) {
  const inView = (x: number, z: number) => x >= x0 && x <= x0 + span && z >= z0 && z <= z0 + span
  const f = span / 3000
  return (
    <svg viewBox={`${x0} ${z0} ${span} ${span}`} preserveAspectRatio="none" data-bands-map style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      {g.ids.map(b => { const p = g.labels[b as BandId]; return p && inView(p[0], p[1]) ? <text key={b} x={p[0]} y={p[1]} data-band={b} textAnchor="middle" fontSize={110 * f} fontWeight={800} fill="#fff" stroke="#000" strokeWidth={22 * f} paintOrder="stroke" fontFamily="ui-sans-serif, system-ui">{g.names[b]}</text> : null })}
      {g.places.map((p, k) => inView(p.x, p.z) && (
        <g key={p.id} data-band-place={p.id}>
          <circle cx={p.x} cy={p.z} r={26 * f} fill="#ffe07a" stroke="#1a1410" strokeWidth={8 * f} />
          <text x={p.x + 36 * f} y={p.z + (k === 1 ? 70 : -30) * f} fontSize={64 * f} fontWeight={700} fill="#fff" stroke="#000" strokeWidth={14 * f} paintOrder="stroke" fontFamily="ui-sans-serif, system-ui">{p.name}</text>
        </g>
      ))}
    </svg>
  )
}

/** The Ather's relief plate (plate.ts), the same picture the minimap draws. */
function PlateView({ W }: { W: Wilds }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => { const c = ref.current; if (!c) return; const p = atherPlate(W); c.width = p.width; c.height = p.height; c.getContext('2d')!.drawImage(p, 0, 0) }, [W])
  return <canvas ref={ref} style={{ width: '100%', height: '100%', display: 'block' }} />
}

/** The fog of war over the tile image, painted by the shared map kit (same cloud as the continent map). The fog
 *  is one continent-wide grid in world coords; this crops it to the tile. */
function FogLayer({ fog, W, cut = [] }: { fog: Fog; W: Wilds; /** M235 s1: uncovered zones, their mist cut away whole */ cut?: Region[] }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current; if (!cv) return
    const px = 640; cv.width = px; cv.height = px
    const c = tileCentreWorld(W.meta), x0 = c.x - W.meta.sizeX / 2, z0 = c.z - W.meta.sizeZ / 2
    const cellPx = px / (W.meta.sizeX / FOG_CELL)
    const ctx = cv.getContext('2d')!; ctx.clearRect(0, 0, px, px)
    drawCloud(ctx, fog, cellPx, -((x0 - cellOrigin.x) / FOG_CELL) * cellPx, -((z0 - cellOrigin.z) / FOG_CELL) * cellPx, ATHER_CLOUD)
    const k = px / W.meta.sizeX, open = cut.length > 1 ? cut.filter(r => r.state !== 'unseen') : []
    if (open.length) {
      ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'
      for (const r of open) { ctx.beginPath(); r.poly.forEach((p, i) => { const x = (p.x + W.meta.sizeX / 2) * k, y = (p.z + W.meta.sizeZ / 2) * k; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y) }); ctx.closePath(); ctx.fill() }
      ctx.globalCompositeOperation = 'source-over'
    }
  }, [fog, fog.rev, W, cut])
  return <canvas ref={ref} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />
}

/** M70 s2, M121 s2: the signed legend, word for word (batch 11-24d), one swatch per state in that state's own map look. Shared by the
 *  fold map and Greg's tutorial map (M236 s2). */
export function SpreadLegend({ style }: { style?: React.CSSProperties }) {
  return (
    <div data-spread-legend style={{ display: 'flex', flexWrap: 'wrap', gap: 4, fontSize: 11, margin: '2px 0 4px', ...style }}>
      {AREA_STATES.map((s, k) => { const L = STATE_LOOK[s]; return <span key={s} data-legend-state={s}>{k > 0 ? ' · ' : ''}<span style={{ display: 'inline-block', width: 14, height: 14, marginRight: 4, verticalAlign: -2, borderRadius: 2, boxShadow: '0 0 0 1px rgba(58,39,22,.45)', background: `linear-gradient(${L.fill}, ${L.fill}), #c3d8a0`, border: `1.5px ${L.dash ? (L.dash[0] < 5 ? 'dotted' : 'dashed') : 'solid'} ${L.line}` }} />{STATE_WORD[s]}</span> })}
    </div>
  )
}

/** M397: the icon kinds this Ather map shows, for its legend (gates / shops / nodes join when the map carries them, M399) */
function areaKinds(area: { cx: number; cz: number }, inWilds: boolean, quest?: readonly { zone: string }[], lost?: readonly unknown[], gates?: readonly { x: number; z: number }[]): MapIconKind[] {
  const span = 3 * TILE_M, inA = (x: number, z: number) => Math.abs(x - area.cx) < span / 2 && Math.abs(z - area.cz) < span / 2
  const k: MapIconKind[] = ['waymark', 'mate']
  if (inWilds) k.push('player')
  if (gates?.some(g => inA(g.x, g.z))) k.push('gate')
  if (getMapSettlements().some(st => inA(st.x, st.z))) k.push('settlement')
  if (quest?.some(q => q.zone === 'wilds')) k.push('quest')
  if (lost?.length) k.push('lost')
  return k
}

// BETA M73: The Dig's pulse (the flip button, then Rune Hold's door): an ember ring that breathes
const DIG_PULSE_CSS = '@keyframes dig-pulse{0%,100%{box-shadow:0 0 0 0 rgba(255,154,74,0)}50%{box-shadow:0 0 0 4px rgba(255,154,74,.55),0 0 14px rgba(255,154,74,.7)}}'

export function FoldMap({ view, travel, W, fog, waymarks, infected, here, inWilds, onTravel, tile, pitstops, nodes = [], regions = [], onClose, onFlip, area, goal, flipPulse, digGoal, quest, lost, hasPlot = true, unlock = ALL_OPEN, lingstonGo = false, brightsteadGo = false, gates, districts }: {
  /** BETA M445 s3 (v2 Wilds): the cities as the game plays them (proposal + published edits): their ring + district lines are drawn */
  districts?: readonly City[]
  /** BETA M399 s2 (v2 Wilds only): the gates (settlement-gates.ts) with their place names; `seen` = the fog shows it. Set = the old
   *  "Gregory's waymark" stop becomes Brightstead's gate (Greg's portal), open gates are stops, shut seen ones show greyed */
  gates?: readonly { id: string; name: string; x: number; z: number; open: boolean; seen: boolean }[]
  /** BETA M402 s5: the Brightstead row is a stop (to the tower's door) while the spine's act 5 is open */
  brightsteadGo?: boolean
  /** BETA M402 s7: on the spine (?spine=1) the Lingston place is a stop that travels (act 7); off it, a place row as before */
  lingstonGo?: boolean
  /** M403 s1 (map-unlock.ts): the toggle shows once the keeper has visited Greg; the Stops list opens in story order */
  unlock?: MapUnlock
  /** BETA M384 s1 (?lostgrounds=1): the season's lost grounds, pinned in world coords (labels UNSIGNED placeholders) */
  lost?: readonly { id: string; x: number; z: number; label: string }[]
  /** M156: false = Greg has not folded this keeper's garden yet, so there is no plot to stop at */
  hasPlot?: boolean
  /** M146: First Steps' current step: its Wilds spots are pinned, and a step in the Glade lights the Glade's stop */
  quest?: readonly { zone: string; x: number; z: number }[]
  /** BETA M73 The Dig: the Flip map button pulses until the keeper turns the map over (opening-chain.ts › flipPulse) */
  flipPulse?: boolean
  /** BETA M73 The Dig: `goal` (Rune Hold) is The Dig's, not the errand's: its pin + door pulse, the door keeps its own sub */
  digGoal?: boolean
  /** BETA M32 trail: the pitstop the keeper's errand runs through (Rune Hold for the runesmith): its pin glows, its door says so */
  goal?: string
  view: 'ather' | 'athernyx'; travel: boolean; W: Wilds | null; fog: Fog | null; waymarks: Waymark[]
  /** M75 s2: the spread's infected nodes: a waymark on one is DARK (listed unlit, never removed; travel refuses on the page) */
  infected?: ReadonlySet<string>
  onClose: () => void; onFlip: () => void
  here: { x: number; z: number }; inWilds: boolean; onTravel: (d: Dest) => void; tile: string; pitstops: Pitstop[]
  /** Infected nodes still welling on this tile: grey blots, not stops (you walk to a fight). */
  nodes?: { id: string; x: number; z: number }[]
  /** Each node's country (tile metres) and whether it is still infected: the borders Alex asked for (11-15). */
  regions?: Region[]
  /** THE STREAMED WILDS (Alex 11-15): show your tile and its neighbours (3 km round the centre of your tile) instead
   *  of the one tile. Positions in WORLD coords; the single-tile props above are then unused for the picture. */
  area?: { world: WildsWorld; regionsByTile: Map<string, Region[]>; cx: number; cz: number; tileOff: { x: number; z: number }
    nodes: { id: string; x: number; z: number }[]; here: { x: number; z: number; /** M397: the player's facing (the arrow turns) */ yaw?: number } }
}) {
  useMountSound('map-open', 'map-close')   // M339 (ather/page.tsx skips the generic panel sound for 'map')
  const sx = W?.meta.sizeX ?? 1000, sz = W?.meta.sizeZ ?? 1000
  const pct = (x: number, z: number) => ({ left: `${((x + sx / 2) / sx) * 100}%`, top: `${((z + sz / 2) / sz) * 100}%` })
  const src = W?.meta.source ?? { x0: 770, y0: 420, x1: 870, y1: 520 }
  const go = (d: Dest) => travel && onTravel(d)
  const lit = (w: Waymark) => !infected || isLit(w, infected)
  const stop = (name: string, sub: string, d: Dest, colour: string, data?: Record<string, string>) => (
    <button key={name} disabled={!travel} onClick={() => go(d)} {...data} style={{
      display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left', padding: '6px 8px', borderRadius: 6,
      border: `1px solid ${H.rule}`, background: 'rgba(255,250,235,0.55)', color: H.ink, font: 'inherit', fontWeight: 600, cursor: travel ? 'pointer' : 'default',
    }}>
      <span style={{ width: 9, height: 9, borderRadius: 9, background: colour, flex: 'none' }} />
      <span style={{ flex: 1 }}>{name}<br /><span style={{ opacity: 0.55, fontSize: 11 }}>{sub}</span></span>
    </button>
  )
  /** M403 s1: a place on the list with no door of its own yet (Brightstead, Lingston: their act slices make them travel) */
  const place = (id: string, name: string, sub?: string) => (
    <div key={id} data-map-place={id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 6, border: `1px dashed ${H.rule}`, background: 'rgba(255,250,235,0.35)', color: H.ink, fontWeight: 600 }}>
      <span style={{ width: 9, height: 9, borderRadius: 9, background: '#c9b37a', flex: 'none' }} />
      <span style={{ flex: 1 }}>{name}{sub && <><br /><span style={{ opacity: 0.55, fontSize: 11 }}>{sub}</span></>}</span>
    </div>
  )
  // M100: on a phone the stops list goes under the map, so the map gets the whole width to pan + pinch in
  const holdOpen = pitstops.some(p => p.id === LANDING.id)   // M181: a newborn's map has no doors until Rune Hold's unlocks (map-doors.ts)
  const cols = typeof window !== 'undefined' && window.innerWidth < 560 ? 'minmax(0,1fr)' : 'minmax(0,1fr) 200px'
  return (
    <HearthFrame title={view === 'ather' ? 'The fold map · the Ather' : 'The fold map · Athernyx'} maxWidth={820} onClose={onClose} fixed dataPanel="fold-map">
      {(flipPulse || digGoal) && <style>{DIG_PULSE_CSS}</style>}
      <div style={{ padding: '26px 16px 14px', fontSize: 13 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 10 }}>
          <div style={label}>{travel ? 'Click a stop to travel · ' : ''}<PingHint />{unlock.toggle ? 'Tab flips · ' : ''}Esc closes</div>
          {/* M403 s1 (Alex 12-03): the toggle is BIGGER and only there once the keeper has visited Greg */}
          {unlock.toggle && <span data-flip-pulse={flipPulse || undefined} data-map-toggle style={{ borderRadius: 999, animation: flipPulse ? 'dig-pulse 1.4s ease-in-out infinite' : undefined }}>
            <button type="button" onClick={onFlip} className="h-11 px-6 rounded-full font-extrabold whitespace-nowrap hover:-translate-y-px active:translate-y-[2px] transition-transform"
              style={{ fontSize: 16, letterSpacing: '0.04em', background: 'linear-gradient(180deg, #f6ead2, #e7d5b2)', color: H.ink, border: `1.5px solid ${H.rule}`, boxShadow: '0 3px 0 #b99a6c, 0 4px 8px rgba(74,45,24,.25), inset 0 1px 0 #fffaf0' }}>
              Flip map
            </button>
          </span>}
        </div>
        {view === 'ather' ? (
          <div style={{ display: 'grid', gridTemplateColumns: cols, gap: 14 }}>
            {/* M100 (Alex 11-23): drag pans, wheel / pinch zooms about the pointer, Reset view brings the whole map back */}
            <PanZoomBox key="ather" glide style={{ position: 'relative', aspectRatio: '1', width: 'min(100%, calc(92vh - 120px))', justifySelf: 'center', borderRadius: 8, background: '#334' }}>
              {area ? (() => {
                // 3 km round your tile's centre: every pin in world coords
                const span = 3 * TILE_M, ap = (x: number, z: number) => ({ left: `${((x - area.cx + span / 2) / span) * 100}%`, top: `${((z - area.cz + span / 2) / span) * 100}%` })
                const inA = (x: number, z: number) => Math.abs(x - area.cx) < span / 2 && Math.abs(z - area.cz) < span / 2
                const offOf = (t: string) => area.world.byName.has(t) ? area.world.offsetOf(t) : null
                return (
                  <>
                    <AreaView world={area.world} regionsByTile={area.regionsByTile} cx={area.cx} cz={area.cz} fog={fog} tileOff={area.tileOff} waymarks={waymarks} />
                    {fog && typeof location !== 'undefined' && fogDriftOn(location.search) && <FogDriftLayer fog={fog} x0={area.cx - span / 2 + area.tileOff.x} z0={area.cz - span / 2 + area.tileOff.z} span={span} />}   {/* BETA M398 s2 (?fog=1): the unwalked land's drifting cloud */}
                    <MapPings x0={area.cx - span / 2} z0={area.cz - span / 2} span={span} />   {/* M347 s1: click pings (in a party); the party's pings */}
                    <MapWaypoints x0={area.cx - span / 2} z0={area.cz - span / 2} span={span} />   {/* M399 s1: the keeper's waypoints; Add arms a click */}
                    {districts?.length ? <DistrictLines cities={districts} x0={area.cx - span / 2} z0={area.cz - span / 2} span={span} /> : null}   {/* M445 s3 */}
                    {/* M397: ONE icon family (ui/map-icons.tsx): hover tooltips, labels fade in with zoom, the legend filters a kind */}
                    {/* M399 s2: with gates (v2) Greg's portal IS Brightstead's gate (its pin below), so his old waymark pin goes */}
                    {[...(gates ? [] : [{ w: GREG_WAYMARK, col: '#e7c766', t: "Gregory's waymark", l: "Gregory's waymark" }]), ...waymarks.map((w, k) => ({ w, col: lit(w) ? '#6fd3c4' : '#5c6066', t: `Your waymark · ${BIOME_NAME[w.biome]}${lit(w) ? '' : ` · ${UNLIT_LABEL}`}`, l: `Waymark ${k + 1}` }))].map(({ w, col, t, l }) => {
                      const o = offOf(w.tile); if (!o || !inA(w.x + o.x, w.z + o.z)) return null
                      return <MapIcon key={w.id} kind="waymark" fill={col} tip={t} label={l} onClick={() => go({ kind: 'waymark', w })} at={ap(w.x + o.x, w.z + o.z)} />
                    })}
                    {getMapSettlements().filter(st => inA(st.x, st.z)).map((st, k) => <MapIcon key={`st${k}`} kind="settlement" tip="Settlement" at={ap(st.x, st.z)} />)}
                    {/* M399 s2: gates; a shut one is grey and does nothing (it opens once its settlement is cleared) */}
                    {(gates ?? []).filter(g => (g.open || g.seen) && inA(g.x, g.z)).map(g => <MapIcon key={`gate-${g.id}`} kind="gate" fill={g.open ? undefined : '#6b6672'} tip={`${gateName(g.name)}${g.open ? '' : ` · ${GATE_SHUT}`}`} label={gateName(g.name)} data={{ 'data-gate-pin': g.id, 'data-gate-open': g.open ? '1' : '0' }} onClick={g.open ? () => go({ kind: 'gate', id: g.id }) : undefined} at={ap(g.x, g.z)} />)}
                    {(quest ?? []).filter(q => q.zone === 'wilds' && inA(q.x, q.z)).map((q, k) => <MapIcon key={`q${k}`} kind="quest" tip="Your next step" label="Your step" data={{ 'data-quest-pin': '' }} at={ap(q.x, q.z)} />)}
                    {(lost ?? []).filter(g => inA(g.x, g.z)).map(g => <MapIcon key={g.id} kind="lost" tip={g.label} label={g.label} data={{ 'data-lost-pin': g.id }} at={ap(g.x, g.z)} />)}
                    {/* no node blots: the player tracks the champion (Alex 11-18); the section tint shows infected ground */}
                    {inWilds && <MapIcon kind="player" tip="You are here" yaw={area.here.yaw} data={{ 'data-map-player': '' }} at={ap(area.here.x, area.here.z)} />}
                  </>
                )
              })() : (<>
              {W ? <PlateView W={W} /> : <img src={`/open/wilds/${tile}-map.png`} alt="" draggable={false} style={{ width: '100%', height: '100%', imageRendering: 'pixelated', display: 'block' }} />}
              {fog && W && <FogLayer fog={fog} W={W} cut={regions} />}
              {!gates && <button title="Gregory's waymark" onClick={() => go({ kind: 'waymark', w: GREG_WAYMARK })} style={{ ...pin('#e7c766', 13), ...pct(GREG_WAYMARK.x, GREG_WAYMARK.z) }} />}
              {waymarks.filter(w => w.tile === tile).map(w => (
                <button key={w.id} title={`Your waymark · ${BIOME_NAME[w.biome]}${lit(w) ? '' : ` · ${UNLIT_LABEL}`}`} onClick={() => go({ kind: 'waymark', w })} style={{ ...pin(lit(w) ? '#6fd3c4' : '#5c6066', 13), ...pct(w.x, w.z) }} />
              ))}
              {regions.length > 1 && (
                <svg viewBox={`${-sx / 2} ${-sz / 2} ${sx} ${sz}`} preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
                  {regions.filter(r => r.state !== 'unseen').map(r => (   // M70 s2: Unseen areas stay the plain map
                    <polygon key={r.id} points={r.poly.map(p => `${p.x},${p.z}`).join(' ')} vectorEffect="non-scaling-stroke"
                      data-area-state={r.state} fill={STATE_LOOK[r.state].fill}
                      stroke={r.threat ? 'rgba(200,120,255,0.95)' : STATE_LOOK[r.state].line} strokeWidth={r.threat ? 4 : 2} strokeDasharray={STATE_LOOK[r.state].dash?.join(' ')} strokeLinejoin="round" data-threat={r.threat ? '1' : undefined}>
                      {r.threat && <animate attributeName="stroke-opacity" values="1;0.15;1" dur="1.1s" repeatCount="indefinite" />}{/* M235 s2: a zone under threat pulses */}
                    </polygon>
                  ))}
                </svg>
              )}
              {inWilds && <div style={{ ...pin('#ffffff', 8), cursor: 'default', ...pct(here.x, here.z) }} />}
              </>)}
            </PanZoomBox>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={label}>Stops</div>
              {/* M403 s1 (Alex 12-03): the places open in story order (map-unlock.ts): Glade -> Brightstead -> your garden -> friends -> Lingston */}
              <div data-map-place="glade" style={{ display: 'contents' }}>{quest?.some(q => q.zone === 'glade')
                ? <div data-quest-stop style={{ borderRadius: 6, boxShadow: '0 0 0 2px #ff9a4a' }}>{stop('Moonwell Glade', "Gregory's garden", { kind: 'glade' }, '#ff9a4a')}</div>
                : stop('Moonwell Glade', "Gregory's garden", { kind: 'glade' }, '#9fd27a')}</div>
              {/* BETA M455 (Alex 12-05): ONE Brightstead row: to Brightstead's gate (M399 s5: the city centre, act 5 too); old Wilds act 5: the tower door */}
              {(() => { const b = brightsteadRow(unlock.places.has('brightstead'), gates, brightsteadGo); if (!b) return null
                const row = !b.dest ? place('brightstead', b.name, b.sub)
                  : <div data-map-place="brightstead" data-brightstead-stop={b.tower ? '' : undefined} style={{ display: 'contents' }}>{b.dest.kind === 'gate'
                    ? stop(b.name, b.sub, b.dest, '#e7c766', { 'data-gate-stop': b.dest.id, 'data-gate-open': '1' })
                    : stop(b.name, b.sub, b.dest, '#c9b37a')}</div>
                return <>{row}{!gates && stop("Gregory's waymark", 'the Wilds · meadow', { kind: 'waymark', w: GREG_WAYMARK }, '#e7c766')}</> })()}
              {/* M399 s2: each settlement's gate: open once the settlement is cleared (a stop), shut + seen = a greyed row */}
              {gates && unlock.places.has('brightstead') && gates.filter(g => g.id !== BRIGHTSTEAD_GATE_ID && (g.open || g.seen)).map(g => g.open
                ? stop(gateName(g.name), 'the Wilds', { kind: 'gate', id: g.id }, '#c9a0ff', { 'data-gate-stop': g.id, 'data-gate-open': '1' })
                : <div key={`gate-${g.id}`} data-gate-stop={g.id} data-gate-open="0" title={GATE_SHUT} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 6, border: `1px dashed ${H.rule}`, background: 'rgba(120,115,125,0.18)', color: H.ink, fontWeight: 600, opacity: 0.6 }}>
                    <span style={{ width: 9, height: 9, borderRadius: 9, background: '#6b6672', flex: 'none' }} />
                    <span style={{ flex: 1 }}>{gateName(g.name)}<br /><span style={{ opacity: 0.7, fontSize: 11 }}>{GATE_SHUT}</span></span>
                  </div>)}
              {unlock.places.has('garden') && hasPlot && <div data-map-place="garden" style={{ display: 'contents' }}>{stop('Your plot', 'home', { kind: 'home' }, '#f2d88a')}</div>}
              {unlock.places.has('friends') && <div data-map-place="friends" style={{ display: 'contents' }}><FriendDoor onGo={onClose} /></div>}   {/* M188 s4: friends online to visit, a brewing host's garden */}
              {unlock.places.has('lingston') && (lingstonGo ? <div data-map-place="lingston" data-lingston-stop style={{ display: 'contents' }}>{stop('Lingston', 'the Ather Trading Co.', { kind: 'lingston' }, '#c9b37a')}</div> : place('lingston', 'Lingston'))}
              {area && <WaypointPicker labelStyle={label} />}   {/* M399 s1 (Alex 12-03): the waypoints' OWN dropdown, apart from the Stops */}
              {area && <MapIconLegend kinds={areaKinds(area, inWilds, quest, lost, gates?.filter(g => g.open || g.seen))} />}
              {regions.length > 1 && (
                <SpreadLegend />
              )}
              {unlock.places.has('brightstead') && waymarks.map((w, k) => { const on = lit(w); return stop(`Waymark ${k + 1}`, `the Wilds · ${BIOME_NAME[w.biome]}${on ? '' : ` · ${UNLIT_LABEL}`}`, { kind: 'waymark', w }, on ? '#6fd3c4' : '#5c6066', { 'data-waymark-stop': w.id, 'data-lit': on ? '1' : '0' }) })}
              {unlock.places.has('brightstead') && <div style={{ opacity: 0.6, fontSize: 11, marginTop: 6 }}>{waymarks.length} / {MAX_WAYMARKS} waymarks. {PLANT_HINT}</div>}
              {fog && W && (() => { const c = tileCentreWorld(W.meta); return <div style={{ opacity: 0.6, fontSize: 11 }}>Walked: {Math.round(walkedShare(fog, c.x - sx / 2, c.z - sz / 2, c.x + sx / 2, c.z + sz / 2) * 100)}% of this country</div> })()}
            </div>
          </div>
        ) : (
          <div>
            <PanZoomBox key="athernyx" glide style={{ borderRadius: 8 }}>
              <img src="/open/wilds/continent-relief.jpg" alt="" draggable={false} style={{ width: '100%', display: 'block' }} />
              <div title="Your Wilds stand here" style={{ position: 'absolute', left: `${(src.x0 / 1168) * 100}%`, top: `${(src.y0 / 784) * 100}%`, width: `${((src.x1 - src.x0) / 1168) * 100}%`, height: `${((src.y1 - src.y0) / 784) * 100}%`, border: '2px solid #6fd3c4', boxShadow: '0 0 0 2px rgba(0,0,0,0.5)', pointerEvents: 'none' }} />
              {pitstops.map(p => (
                <button key={p.id} title={`${p.name} · a door off the hall`} onClick={() => go({ kind: 'landing', id: p.id, name: p.name })} data-goal={p.id === goal || undefined}
                  style={{ ...pin(p.id === goal ? '#ff9a4a' : '#f2d88a', p.id === goal ? 18 : 13), left: `${((p.x + 5835) / 11670) * 100}%`, top: `${((p.z + 3915) / 7830) * 100}%`, ...(p.id === goal ? { boxShadow: '0 0 0 3px rgba(255,154,74,.45), 0 0 14px #ff9a4a' } : {}) }} />
              ))}
            </PanZoomBox>
            <div style={{ display: 'grid', gridTemplateColumns: cols, gap: 14, marginTop: 10, alignItems: 'start' }}>
              <div style={{ opacity: 0.75, fontSize: 12 }}>The same ground in its other state. Each city keeps a door off the hall; visit a city and its door opens to you.{holdOpen && <> {LANDING.name}&apos;s is open from the start.</>}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {holdOpen && <div style={label}>Doors</div>}
                {pitstops.map(p => { const b = stop(p.name, p.id === goal && !digGoal ? 'your errand: the way to your runesmith' : p.id === LANDING.id ? 'the gate-landing' : 'city door', { kind: 'landing', id: p.id, name: p.name }, p.id === goal ? '#ff9a4a' : '#f2d88a'); return digGoal && p.id === goal ? <div key={p.id} data-dig-door={p.id} style={{ borderRadius: 6, animation: 'dig-pulse 1.4s ease-in-out infinite' }}>{b}</div> : b })}
              </div>
            </div>
          </div>
        )}
      </div>
    </HearthFrame>
  )
}

/** the first errand at Greg's (business/errand.ts): he hands the gems for the birth letter, then points the way.
 *  Neutral copy until lark's lines land (CANON/game/first-errand-citadel-script.md, a DRAFT for Alex). */
export interface GregErrand { stage: 'none' | 'greg' | 'smith' | 'temple' | 'done'; seatName: string; where: string; citadel: boolean; onTake: () => void }
export function GregPanel({ garden, onBuy, onClose, errand }: { garden: Garden; onBuy: (i: number, j: number) => void; onClose: () => void; errand?: GregErrand }) {
  const owned = new Set(garden.owned)
  const size = GRIMOIRE_SIZE(garden.pages)
  const nextRing = RING_PAGES.findIndex(p => garden.pages < p)
  return (
    <HearthFrame title="Gregory · your ground" maxWidth={560} onClose={onClose} fixed dataPanel="greg">
      <div style={{ padding: '26px 16px 14px', fontSize: 13 }}>
        {errand && (errand.stage === 'greg' || errand.stage === 'smith' || errand.stage === 'temple') && (
          <div data-errand={errand.stage} style={{ marginBottom: 14, padding: '10px 12px', borderRadius: 10, background: 'rgba(224,130,63,.12)', boxShadow: 'inset 0 0 0 1.5px rgba(224,130,63,.55)' }}>
            <div style={{ ...label, marginBottom: 4 }}>Your first letter</div>
            {errand.stage === 'greg' ? (
              <div style={{ display: 'grid', gap: 8 }}>
                <div style={{ fontStyle: 'italic', opacity: 0.75 }}>Greg sets a plain stone and a small handful of gems in your palm and closes your fingers over them.</div>
                {gregSendOff(errand.seatName, errand.where, errand.citadel).map((l, k) => <div key={k} data-greg-line style={{ lineHeight: 1.5 }}><b>Greg:</b> {l}</div>)}
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="button" data-errand-take onClick={errand.onTake} style={{ border: 0, borderRadius: 999, padding: '6px 14px', background: '#e0823f', color: '#fff', font: '700 12px system-ui', cursor: 'pointer', whiteSpace: 'nowrap' }}>Take them</button>
                </div>
              </div>
            ) : errand.stage === 'smith' ? (
              <span style={{ lineHeight: 1.5 }} data-greg-line><b>Greg:</b> {gregRepeat(errand.where)}</span>
            ) : (
              <span style={{ lineHeight: 1.5 }}>Take your letter to the <b>Enchant Temple</b> in the Citadel.</span>
            )}
          </div>
        )}
        <div style={{ display: 'flex', gap: 18, marginBottom: 12 }}>
          <div><div style={label}>Grey matter</div><span style={{ fontVariantNumeric: 'tabular-nums', fontSize: 16 }}>{garden.grey}</span></div>
          <div><div style={label}>Grimoire</div><span style={{ fontVariantNumeric: 'tabular-nums', fontSize: 16 }}>{garden.pages} / {size}</span> pages</div>
          <div><div style={label}>Ground</div><span style={{ fontVariantNumeric: 'tabular-nums', fontSize: 16 }}>{owned.size} / {GRID * GRID}</span> squares</div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${GRID}, 1fr)`, gap: 3, aspectRatio: '1', maxWidth: 420, margin: '0 auto' }}>
          {Array.from({ length: GRID * GRID }, (_, k) => {
            const i = k % GRID, j = Math.floor(k / GRID), id = sqId(i, j)
            const mine = owned.has(id), v = canBuy(owned, i, j, garden.pages, garden.grey)
            const ring = ringOf(i, j), sealed = garden.pages < RING_PAGES[ring]
            const forSale = !mine && !sealed && (v.ok || v.cost !== undefined && !v.why.startsWith('It has to touch'))
            const bg = mine ? '#7fae5a' : forSale ? (v.ok ? '#d9b85c' : '#8a7a4a') : '#3a3f46'
            return (
              <button key={id} title={mine ? 'Yours' : v.ok ? `Buy for ${v.cost} grey matter` : v.why}
                onClick={() => v.ok && onBuy(i, j)}
                style={{ border: 0, borderRadius: 3, background: bg, color: '#1b1e22', font: '600 10px system-ui', cursor: v.ok ? 'pointer' : 'default', opacity: mine || forSale ? 1 : 0.7 }}>
                {!mine && forSale ? v.cost : !mine && sealed ? RING_PAGES[ring] + 'p' : ''}
              </button>
            )
          })}
        </div>
        <div style={{ marginTop: 12, fontSize: 12, lineHeight: 1.55, opacity: 0.8 }}>
          {nextRing > 0
            ? <>Next ring opens at <b>{RING_PAGES[nextRing]}</b> grimoire pages. </>
            : <>Every ring is open. </>}
          Gold squares are for sale now (number = grey matter). Squares marked with <b>p</b> need that many pages. Hollows in the Wilds drop grey matter.
        </div>
      </div>
    </HearthFrame>
  )
}
