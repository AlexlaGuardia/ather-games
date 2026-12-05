'use client'
// ── BETA M445 s3: the World Builder's DISTRICTS tool (the v2 Ather map). Each city's ring, its district lines, every district's
// line points (its Voronoi SEEDS: the lines are where two districts' nearest seeds meet) and its CHAMPION spot are drawn on the open
// tile; drag a point = move it (the lines follow), click one = SELECT its district: the panel lists the districts and Resets one to
// the proposal. The edits ride the draft as the layer's `districts` (Save / autosave / Publish), never districts.ts.
// Labels are plain functional placeholders (owner-only UI, @lark may reword); district names stay working labels (A, B...).
import { useMemo, useRef, useState } from 'react'
import { districtEdges, type DistrictEdits } from '../../open/ather/district-edits'
import { districtId, type City } from '../../open/ather/districts'

export const DISTRICT_LABEL = { title: 'Districts', none: 'No city on this map yet.', reset: 'Back to the proposal', edited: 'moved', go: 'Go',
  hint: 'Drag a small square to move a district line point (the lines follow). Drag a big ring to move its champion. Publish puts them in the game.' }
const COLS = ['#f87171', '#fb923c', '#facc15', '#4ade80', '#22d3ee', '#818cf8', '#e879f9', '#f472b6', '#a3e635', '#38bdf8']
export const districtCol = (k: number) => COLS[k % COLS.length]
type Handle = { city: string; key: string; seed: number | null }   // seed null = the champion
const hid = (h: Handle) => `${h.city}|${h.key}|${h.seed ?? 'c'}`

/** the handles over the top-down canvas, in WORLD coords (viewBox = the tile's square). Active = it takes the pointer. */
export function DistrictMarkers({ box, cities, sel, active, onSeed, onChamp, onSelect }: {
  box: { x0: number; z0: number; sx: number; sz: number }; cities: readonly City[]; sel: string | null; active: boolean
  onSeed: (city: string, key: string, i: number, x: number, z: number) => void; onChamp: (city: string, key: string, x: number, z: number) => void; onSelect: (id: string | null) => void
}) {
  const svg = useRef<SVGSVGElement>(null)
  const drag = useRef<{ h: Handle; moved: boolean; sx: number; sy: number } | null>(null)
  const [ghost, setGhost] = useState<{ id: string; x: number; z: number } | null>(null)
  // the lines show where the ghost is (a dragged seed redraws its district live)
  const shown = useMemo(() => {
    if (!ghost) return cities
    const [city, key, s] = ghost.id.split('|')
    return cities.map(c => c.id !== city ? c : { ...c, districts: c.districts.map(d => d.key !== key ? d : s === 'c' ? { ...d, champ: { x: ghost.x, z: ghost.z } } : { ...d, seeds: d.seeds.map((q, i) => (i === +s ? [ghost.x, ghost.z] as const : q)) }) })
  }, [cities, ghost])
  const edges = useMemo(() => shown.map(c => ({ c, e: districtEdges(c, 16) })), [shown])
  const world = (e: { clientX: number; clientY: number }) => {
    const rc = svg.current!.getBoundingClientRect()
    return { x: box.x0 + ((e.clientX - rc.left) / rc.width) * box.sx, z: box.z0 + ((e.clientY - rc.top) / rc.height) * box.sz }
  }
  const m = box.sx / 760
  return (
    <svg ref={svg} className={`absolute inset-0 w-full h-full ${active ? '' : 'pointer-events-none'}`} viewBox={`${box.x0} ${box.z0} ${box.sx} ${box.sz}`} preserveAspectRatio="none" data-testid="district-layer"
      onPointerDown={e => {
        if (!active || e.button !== 0) return
        const t = (e.target as Element).closest('[data-dhandle]'); if (!t) { onSelect(null); return }
        const [city, key, s] = t.getAttribute('data-dhandle')!.split('|')
        drag.current = { h: { city, key, seed: s === 'c' ? null : +s }, moved: false, sx: e.clientX, sy: e.clientY }; svg.current!.setPointerCapture(e.pointerId); onSelect(districtId(city, key))
      }}
      onPointerMove={e => {
        const d = drag.current; if (!d) return
        if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) return
        d.moved = true; const p = world(e); setGhost({ id: hid(d.h), x: p.x, z: p.z })
      }}
      onPointerUp={e => {
        const d = drag.current; drag.current = null; if (!d) return
        if (d.moved) { const p = world(e); if (d.h.seed === null) onChamp(d.h.city, d.h.key, p.x, p.z); else onSeed(d.h.city, d.h.key, d.h.seed, p.x, p.z) }
        setGhost(null)
      }}>
      {edges.map(({ c, e }) => (
        <g key={c.id} pointerEvents="none" data-district-city={c.id}>
          <circle cx={c.ring.x} cy={c.ring.z} r={c.ring.r} fill="none" stroke="#fde68a" strokeWidth={2} strokeDasharray="8 5" vectorEffect="non-scaling-stroke" />
          <path d={e.map(([a, b, cc, d]) => `M${a} ${b}L${cc} ${d}`).join('')} fill="none" stroke="#fde68a" strokeOpacity={0.85} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        </g>
      ))}
      {shown.map(c => c.districts.map((d, k) => {
        const id = districtId(c.id, d.key), on = id === sel, col = districtCol(k)
        return (
          <g key={id} data-district={id} data-champ-x={d.champ.x} data-champ-z={d.champ.z}>
            {d.seeds.map(([x, z], i) => <rect key={i} data-dhandle={`${c.id}|${d.key}|${i}`} data-x={x} data-z={z} x={x - 7 * m} y={z - 7 * m} width={14 * m} height={14 * m}
              fill={col} fillOpacity={on ? 0.95 : 0.6} stroke={on ? 'white' : 'black'} strokeWidth={on ? 2 : 1} vectorEffect="non-scaling-stroke" style={{ cursor: active ? 'grab' : undefined }} />)}
            <circle data-dhandle={`${c.id}|${d.key}|c`} cx={d.champ.x} cy={d.champ.z} r={16 * m} fill="black" fillOpacity={0.35} stroke={col} strokeWidth={on ? 4 : 2.5} vectorEffect="non-scaling-stroke" style={{ cursor: active ? 'grab' : undefined }} />
            <text x={d.champ.x + 20 * m} y={d.champ.z + 5 * m} fontSize={14 * m} fill="white" stroke="black" strokeWidth={3 * m} paintOrder="stroke" fontFamily="ui-monospace, monospace" pointerEvents="none">{d.key}</text>
          </g>)
      }))}
    </svg>
  )
}

/** the side panel: every district (go to its champion's tile), the selected one marked, Reset to the proposal */
export function DistrictsPanel({ cities, edits, sel, onSelect, onGo, onReset, btn, on, off }: {
  cities: readonly City[]; edits: DistrictEdits; sel: string | null; onSelect: (id: string) => void; onGo: (x: number, z: number) => void; onReset: (city: string, key: string) => void
  btn: string; on: string; off: string
}) {
  if (!cities.length) return <div className="text-[11px] text-white/45 mt-1">{DISTRICT_LABEL.none}</div>
  return (
    <div className="mt-1 flex flex-col gap-1" data-testid="districts-panel">
      <div className="text-[11px] text-white/55">{DISTRICT_LABEL.hint}</div>
      {cities.map(c => (
        <div key={c.id} className="flex flex-col gap-0.5">
          <div className="text-[11px] font-bold text-white/70">{c.id}</div>
          {c.districts.map((d, k) => {
            const id = districtId(c.id, d.key), moved = edits.some(e => e.city === c.id && e.key === d.key)
            return (
              <div key={id} className="flex items-center gap-1 text-[11px]" data-district-row={id} data-moved={moved ? '1' : undefined}>
                <span style={{ width: 9, height: 9, background: districtCol(k), display: 'inline-block', borderRadius: 2 }} />
                <button className={`${btn} ${sel === id ? on : off} !py-0.5 flex-1 text-left`} onClick={() => { onSelect(id); onGo(d.champ.x, d.champ.z) }}>{d.key}{moved ? ` · ${DISTRICT_LABEL.edited}` : ''}</button>
                {moved && sel === id && <button className={`${btn} ${off} !py-0.5`} onClick={() => onReset(c.id, d.key)}>{DISTRICT_LABEL.reset}</button>}
              </div>)
          })}
        </div>
      ))}
    </div>
  )
}
