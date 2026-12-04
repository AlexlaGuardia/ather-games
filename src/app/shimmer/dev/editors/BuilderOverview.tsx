'use client'

// ── BETA M83: the whole-map overview under the tile editor (Alex 11-23). The whole selected map, top-down, from the same heights
// the tile view sculpts + the draft's edits; the open tile outlined; click a tile to open it. Redrawn when the tile changes and
// after each stroke / undo (rev), not per brush tick. Pure half: builder-overview.ts.
import { useEffect, useMemo, useRef, useState } from 'react'
import { POI_COLOR, ROAD_COLOR, OVERVIEW_MINOR, overviewLabels, overviewLabelText, type Overlay } from './builder-pois'
import { BAND_IDS, BAND_LABEL, BAND_PLACES, BAND_MAP_ALPHA, bandsDataURL, type BandGrid } from '../../open/ather/bands'   // M395 s0
import { TILE_M } from '../../open/ather/wilds-world'
import { overviewLayout, overviewHeights, overviewRGBA, tileAtPixel, tileBox, type OvTile, type OvSource } from './builder-overview'

export interface OverviewProps {
  tiles: OvTile[]
  tile: string
  onPick: (name: string) => void
  source: (t: OvTile) => OvSource | null
  edits: (name: string) => Record<string, number> | undefined
  waterY: number
  /** bump to redraw (strokes, undo, a tile's heights arriving) */
  rev: number
  px?: number
  tint?: boolean
  /** M260 s3: the Dash floor, coloured as sand */
  sand?: boolean
  maxW?: number
  note?: string
  /** M105: the POI + roads overlay in world coords. `c0` = the world centre of tile (0, 0), `tileM` = a tile's side (m) */
  overlay?: { data: Overlay; c0: { x: number; z: number }; tileM: number }
  /** M395 s0: the Wilds' climate bands over the map (world coords; the Wilds' tile (0, 0) is centred on the origin) */
  bands?: BandGrid
}

export default function BuilderOverview({ tiles, tile, onPick, source, edits, waterY, rev, px = 32, tint = true, maxW = 520, note, overlay, sand = false, bands }: OverviewProps) {
  const cv = useRef<HTMLCanvasElement>(null)
  const L = useMemo(() => overviewLayout(tiles, px), [tiles, px])
  const [hover, setHover] = useState<OvTile | null>(null)
  const drawn = useRef(0)
  const src = useRef(source); src.current = source
  const ed = useRef(edits); ed.current = edits

  useEffect(() => {
    const c = cv.current; if (!c || !L.w) return
    if (c.width !== L.w || c.height !== L.h) { c.width = L.w; c.height = L.h }
    const { H, edited, drawn: n } = overviewHeights(L, tiles, t => src.current(t), name => ed.current(name))
    drawn.current = n
    const img = new ImageData(L.w, L.h); img.data.set(overviewRGBA(L, H, edited, waterY, tint, sand))
    c.getContext('2d')!.putImageData(img, 0, 0)
  }, [L, tiles, waterY, rev, tint, sand])

  const at = (e: { clientX: number; clientY: number }) => {
    const c = cv.current; if (!c) return undefined
    const r = c.getBoundingClientRect()
    return tileAtPixel(L, tiles, (e.clientX - r.left) / r.width * L.w, (e.clientY - r.top) / r.height * L.h)
  }
  const cur = tiles.find(t => t.name === tile), box = cur ? tileBox(L, cur) : null, hb = hover && hover.name !== tile ? tileBox(L, hover) : null

  // test hook (scripts/builder-overview-check.mts): what is drawn, what is lit, and where a tile sits on screen
  useEffect(() => {
    ;(window as unknown as { __overview?: unknown }).__overview = {
      tiles: tiles.length, cols: L.cols, rows: L.rows, drawn: () => drawn.current, current: tile, lit: box,
      names: () => tiles.map(t => t.name),
      /** client coords of a tile's centre (for a real mouse click) */
      centre: (name: string) => {
        const t = tiles.find(q => q.name === name), c = cv.current; if (!t || !c) return null
        const r = c.getBoundingClientRect(), b = tileBox(L, t)
        return { x: r.left + (b.x + b.w / 2) * r.width, y: r.top + (b.y + b.h / 2) * r.height }
      },
      /** mean rgb inside a tile's box (proves pixels were drawn there) */
      rgb: (name: string) => {
        const t = tiles.find(q => q.name === name), c = cv.current; if (!t || !c) return null
        const x0 = (t.tx - L.tx0) * L.px, y0 = (t.ty - L.ty0) * L.px, d = c.getContext('2d')!.getImageData(x0, y0, L.px, L.px).data
        let r = 0, g = 0, b = 0; for (let o = 0; o < d.length; o += 4) { r += d[o]; g += d[o + 1]; b += d[o + 2] }
        const n = d.length / 4; return [r / n, g / n, b / n]
      },
    }
  })

  if (!L.w) return null
  return (
    <div className="flex flex-col gap-1" data-testid="overview-wrap">
      <div className="flex items-baseline gap-2 text-[10px] uppercase tracking-[0.18em] text-white/40">
        <span>Whole map</span>
        <span className="normal-case tracking-normal font-mono text-white/35">{hover ? `${hover.name} (${hover.tx},${hover.ty}) · click to open` : `${tile} lit${tiles.length > 1 ? ' · click a tile to open it' : ''}`}</span>
      </div>
      <div className="relative select-none" style={{ width: '100%', maxWidth: Math.min(maxW, L.w * 8), aspectRatio: `${L.cols} / ${L.rows}` }}>
        <canvas ref={cv} className="absolute inset-0 w-full h-full block rounded" style={{ cursor: tiles.length > 1 ? 'pointer' : 'default' }} data-testid="overview"
          onPointerMove={e => { const t = at(e); setHover(t ?? null) }} onPointerLeave={() => setHover(null)}
          onClick={e => { const t = at(e); if (t && t.name !== tile) onPick(t.name) }} />
        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 1 1" preserveAspectRatio="none">
          {hb && <rect x={hb.x} y={hb.y} width={hb.w} height={hb.h} fill="white" fillOpacity={0.12} stroke="white" strokeOpacity={0.6} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />}
          {box && <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="#fbbf24" fillOpacity={0.12} stroke="#fbbf24" strokeWidth={2.5} vectorEffect="non-scaling-stroke" data-testid="overview-lit" />}
        </svg>
        {bands && (() => {
          // M395 s0: one pixel a 64 m cell, stretched over the cells' world box; labels = plain directions; the three places
          const T = TILE_M, X0 = (L.tx0 - 0.5) * T, Z0 = (L.ty0 - 0.5) * T, W = L.cols * T, H = L.rows * T, f = W / 12000
          return (
            <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox={`${X0} ${Z0} ${W} ${H}`} preserveAspectRatio="none" data-testid="ov-bands">
              <image href={bandsDataURL(bands)} x={bands.x0} y={bands.z0} width={bands.nx * bands.cell} height={bands.nz * bands.cell} preserveAspectRatio="none" opacity={BAND_MAP_ALPHA + 0.1} style={{ imageRendering: 'pixelated' }} />
              {BAND_IDS.map(b => { const p = bands.labels[b]; return p ? <text key={b} x={p[0]} y={p[1]} data-band={b} textAnchor="middle" fontSize={300 * f} fontWeight={800} fill="#fff" stroke="#000" strokeWidth={50 * f} paintOrder="stroke" fontFamily="ui-sans-serif, system-ui">{BAND_LABEL[b]}</text> : null })}
              {BAND_PLACES.map((p, k) => (
                <g key={p.id} data-band-place={p.id}>
                  <circle cx={p.x} cy={p.z} r={70 * f} fill="#ffe07a" stroke="#1a1410" strokeWidth={18 * f} />
                  <text x={p.x + 100 * f} y={p.z + (k === 1 ? 220 : -90) * f} fontSize={180 * f} fontWeight={700} fill="#fff" stroke="#000" strokeWidth={36 * f} paintOrder="stroke" fontFamily="ui-sans-serif, system-ui">{p.name}</text>
                </g>
              ))}
            </svg>
          )
        })()}
        {overlay && (() => {
          // world coords straight in: the box is the tile grid's extent, so a marker sits where the game puts it
          const T = overlay.tileM, X0 = overlay.c0.x + (L.tx0 - 0.5) * T, Z0 = overlay.c0.z + (L.ty0 - 0.5) * T, W = L.cols * T, H = L.rows * T
          const m = T / (Math.min(maxW, L.w * 8) / L.cols)   // metres per screen px (about)
          return (
            <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox={`${X0} ${Z0} ${W} ${H}`} preserveAspectRatio="none" data-testid="ov-overview">
              {overlay.data.roads.map((r, k) => <polyline key={k} points={r.pts.map(q => `${q[0]},${q[1]}`).join(' ')} fill="none" stroke={ROAD_COLOR} strokeOpacity={0.85} strokeWidth={1.2} vectorEffect="non-scaling-stroke" strokeDasharray={r.kind === 'ferry' ? '3 2' : undefined} data-road={r.kind} />)}
              {/* M105 s2: minor kinds (crossings, necks, shop doors) first as faint specks, the major POIs on top; labels decluttered */}
              {(() => {
                const lab = overviewLabels(overlay.data.pois, m)
                const idx = overlay.data.pois.map((_, k) => k).sort((a, b) => +!OVERVIEW_MINOR.has(overlay.data.pois[a].kind) - +!OVERVIEW_MINOR.has(overlay.data.pois[b].kind))
                return idx.map(k => { const p = overlay.data.pois[k], minor = OVERVIEW_MINOR.has(p.kind)
                  return (
                    <g key={k} data-poi={p.kind} data-name={p.name} data-x={p.x} data-z={p.z} data-minor={minor ? '1' : undefined}>
                      {minor
                        ? <circle cx={p.x} cy={p.z} r={1.1 * m} fill={POI_COLOR[p.kind]} fillOpacity={0.45} />
                        : <circle cx={p.x} cy={p.z} r={3.2 * m} fill={POI_COLOR[p.kind]} stroke="black" strokeWidth={0.8} vectorEffect="non-scaling-stroke" />}
                      {lab[k] && <text x={p.x + lab[k]!.dx * m} y={p.z + lab[k]!.dy * m} textAnchor={lab[k]!.anchor} fontSize={9 * m} fill="white" stroke="black" strokeWidth={2.5 * m} paintOrder="stroke" fontFamily="ui-monospace, monospace">{overviewLabelText(p)}</text>}
                    </g>
                  ) })
              })()}
            </svg>
          )
        })()}
      </div>
      {note && <div className="text-[10px] font-mono text-white/30">{note}</div>}
    </div>
  )
}
