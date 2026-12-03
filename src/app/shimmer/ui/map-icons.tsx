'use client'
// BETA M397 (Alex 12-03, "so it looks and feels nicer"): ONE icon family for every mark on the map. A round badge, one
// dark ring, a white glyph; the kind sets the colour + glyph. Hover shows a tooltip, labels fade in as the map is
// magnified and the small icons (settlements, shops, nodes, lost grounds) only come in once you zoom, so the whole-map view
// stays clean. The legend's entries click a kind off/on (ui/map-filter.ts, per keeper).
// Words here are PLACEHOLDERS for @lark (the M397 row lists them).
import { useState, type CSSProperties, type ReactNode } from 'react'
import { PIN_KEEP, useMapZoom } from './pan-zoom-view'
import { FILTERABLE, MAP_ICON_KINDS, setHidden, toggleHidden, useHiddenKinds, type MapIconKind } from './map-filter'

type Look = { fill: string; size: number; word: string; glyph: string; small?: boolean }
/** glyphs in a 12 x 12 box */
export const ICON_LOOK: Record<MapIconKind, Look> = {
  player:     { fill: '#ffffff', size: 18, word: 'You', glyph: 'M6 1L10.5 10.5L6 8.2L1.5 10.5Z' },
  mate:       { fill: '#8fb8ff', size: 16, word: 'Chord mates', glyph: 'M6 2a2 2 0 1 1 0 4a2 2 0 1 1 0-4zM2.5 11c0-2.5 1.6-4 3.5-4s3.5 1.5 3.5 4z' },
  waymark:    { fill: '#6fd3c4', size: 18, word: 'Waymarks', glyph: 'M6 1.2c1.7 1.9 2.5 3.2 2.5 4.5a2.5 2.5 0 0 1-5 0c0-1.3.8-2.6 2.5-4.5zM3.8 9h4.4v2H3.8z' },
  gate:       { fill: '#c9a0ff', size: 18, word: 'Gates', glyph: 'M2 11V5a4 4 0 0 1 8 0v6H8V5.5a2 2 0 0 0-4 0V11z' },
  settlement: { fill: '#d9b27c', size: 15, word: 'Settlements', glyph: 'M6 1.5L11 6H9.5v4.5h-7V6H1z', small: true },
  shop:       { fill: '#f2d88a', size: 15, word: 'Shops', glyph: 'M2.5 4.5h7l.7 6.5H1.8zM4.6 4.5V3.6a1.4 1.4 0 0 1 2.8 0v.9h-.9v-.9a.5.5 0 0 0-1 0v.9z', small: true },
  node:       { fill: '#9a7fb8', size: 14, word: 'Nodes', glyph: 'M6 1.5L10.5 6L6 10.5L1.5 6z', small: true },
  quest:      { fill: '#ff9a4a', size: 20, word: 'Your step', glyph: 'M6 1l1.5 3.2 3.5.4-2.6 2.4.7 3.5L6 8.8 2.9 10.5l.7-3.5L1 4.6l3.5-.4z' },
  lost:       { fill: '#9a8f86', size: 15, word: 'Lost grounds', glyph: 'M2.5 3.9L3.9 2.5 6 4.6 8.1 2.5 9.5 3.9 7.4 6 9.5 8.1 8.1 9.5 6 7.4 3.9 9.5 2.5 8.1 4.6 6z', small: true },
}

/** 0 below `lo`, 1 above `hi`, linear between: how far a label / small icon has faded in at zoom k. */
export const fadeIn = (k: number, lo: number, hi: number) => Math.max(0, Math.min(1, (k - lo) / (hi - lo)))
/** labels come in from x1.8 to x2.6; small icons from x1.3 to x2 */
export const LABEL_FADE: [number, number] = [1.8, 2.6]
export const SMALL_FADE: [number, number] = [1.3, 2]

function Badge({ kind, fill, size, yaw }: { kind: MapIconKind; fill?: string; size: number; yaw?: number }) {
  const L = ICON_LOOK[kind], f = fill ?? L.fill, dark = kind === 'player'
  return (
    <svg width={size} height={size} viewBox="-1 -1 14 14" aria-hidden style={{ display: 'block', pointerEvents: 'none', overflow: 'visible' }}>
      <circle cx={6} cy={6} r={6.4} fill={dark ? '#1b2430' : f} stroke="rgba(20,24,28,0.85)" strokeWidth={1.3} />
      <g transform={yaw !== undefined ? `rotate(${(-yaw * 180) / Math.PI} 6 6)` : undefined}>
        <path d={L.glyph} transform="translate(1.8 1.8) scale(0.7)" fill={dark ? f : '#ffffff'} stroke={dark ? 'none' : 'rgba(20,24,28,0.35)'} strokeWidth={0.6} />
      </g>
    </svg>
  )
}

/** One mark on a <PanZoomBox> map. `at` = its left/top (percent of the map). A mark with `onClick` is a button (a stop). */
export function MapIcon({ kind, at, tip, label, fill, yaw, onClick, data, size, ring }: {
  kind: MapIconKind; at: CSSProperties; tip: string; label?: string; fill?: string
  /** the player's facing (radians, the game's yaw): the arrow turns with it */
  yaw?: number
  onClick?: () => void; data?: Record<string, string | undefined>; size?: number
  /** an extra glow ring (a goal) */
  ring?: string
}) {
  const k = useMapZoom(), hidden = useHiddenKinds(), [hover, setHover] = useState(false)
  if (hidden.includes(kind)) return null
  const L = ICON_LOOK[kind], s = size ?? L.size
  const show = L.small ? fadeIn(k, ...SMALL_FADE) : 1
  const lab = fadeIn(k, ...LABEL_FADE)
  const style: CSSProperties = {
    position: 'absolute', width: s, height: s, margin: -s / 2, padding: 0, border: 0, background: 'none', borderRadius: s,
    opacity: show, pointerEvents: show < 0.5 ? 'none' : 'auto', cursor: onClick ? 'pointer' : 'default',
    zIndex: hover ? 6 : kind === 'player' ? 4 : 2, boxShadow: ring, ...PIN_KEEP, ...at,
  }
  const kids: ReactNode = (
    <>
      <Badge kind={kind} fill={fill} size={s} yaw={yaw} />
      {label && <span data-map-label={kind} style={{ position: 'absolute', top: s + 2, left: '50%', transform: 'translateX(-50%)', whiteSpace: 'nowrap', pointerEvents: 'none',
        font: '700 10px system-ui', color: '#fff8e8', textShadow: '0 1px 2px #000, 0 0 3px #000', opacity: lab }}>{label}</span>}
      {hover && <span data-map-tip style={{ position: 'absolute', bottom: s + 6, left: '50%', transform: 'translateX(-50%)', whiteSpace: 'nowrap', pointerEvents: 'none',
        padding: '3px 8px', borderRadius: 6, background: 'rgba(246,236,210,0.97)', color: '#3a2614', font: '600 11px system-ui', boxShadow: '0 2px 8px rgba(0,0,0,0.45)' }}>{tip}</span>}
    </>
  )
  const ev = { onPointerEnter: () => setHover(true), onPointerLeave: () => setHover(false), 'data-map-icon': kind, 'aria-label': tip, ...data }
  return onClick
    ? <button type="button" {...ev} onClick={onClick} style={style}>{kids}</button>
    : <div {...ev} style={style}>{kids}</div>
}

/** The icon legend: one entry per kind on this map; click one to hide that kind, again to bring it back (per keeper). */
export function MapIconLegend({ kinds, style }: { kinds: readonly MapIconKind[]; style?: CSSProperties }) {
  const hidden = useHiddenKinds()
  const list = MAP_ICON_KINDS.filter(k => kinds.includes(k))
  return (
    <div data-map-legend-list style={{ display: 'flex', flexWrap: 'wrap', gap: 4, margin: '2px 0 4px', ...style }}>
      {list.map(k => {
        const off = hidden.includes(k), can = FILTERABLE(k)
        return (
          <button key={k} type="button" data-map-legend={k} data-off={off ? '1' : undefined} disabled={!can}
            title={can ? (off ? 'Show on the map' : 'Hide on the map') : undefined}
            onClick={() => setHidden(toggleHidden(hidden, k))}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 7px 2px 3px', borderRadius: 999, border: '1px solid rgba(90,61,34,0.35)',
              background: off ? 'transparent' : 'rgba(255,250,235,0.6)', color: 'inherit', font: '600 11px system-ui', cursor: can ? 'pointer' : 'default',
              opacity: off ? 0.45 : 1, textDecoration: off ? 'line-through' : undefined }}>
            <Badge kind={k} size={14} />{ICON_LOOK[k].word}
          </button>
        )
      })}
    </div>
  )
}
