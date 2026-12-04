'use client'
// ── BETA M399 s1: PLAYER WAYPOINTS on the Ather Wilds fold map (ather/panels.tsx › FoldMap, the streamed area view). Rules +
// store: shared/waypoints.ts. Two pieces:
//   MapWaypoints    inside the map's picture box: the keeper's waypoint pins (the map icon family, kind 'waymark' per M397) and,
//                   while Add is armed, a crosshair layer whose next click drops the waypoint there (same maths as the ping layer).
//   WaypointPicker  in the side column, BELOW the Stops: the waypoints' OWN dropdown (players only: only this keeper's
//                   waypoints, never a place row) + Add / Rename / Delete. Picking one points the compass at it (ather/page.tsx).
// Visible words are plain UI labels (listed for @lark in the M399 report): Waypoints, None, Add, Cancel, Rename, Save, Delete,
// 'Click the map to place it', default names 'Waypoint N'.
import { useEffect, useState } from 'react'
import { MapIcon } from '../../ui/map-icons'
import { H } from '../../ui/hearth'
import { useWaypoints, putWaypoints, addWaypoint, renameWaypoint, removeWaypoint, pickWaypoint, pickedWaypoint, newWaypointId, setPlacing, usePlacing,
  MAX_WAYPOINTS, WAYPOINT_NAME_MAX, WAYPOINT_COLOUR } from './waypoints'

/** Inside the map's picture box: `x0` / `z0` = the world point at its top-left, `span` = metres across (square). */
export function MapWaypoints({ x0, z0, span }: { x0: number; z0: number; span: number }) {
  const s = useWaypoints(), placing = usePlacing()
  useEffect(() => () => setPlacing(false), [])   // the map closing disarms Add
  const inA = (x: number, z: number) => x >= x0 && x <= x0 + span && z >= z0 && z <= z0 + span
  return (
    <>
      {placing && <div data-waypoint-layer onClick={e => {
        e.stopPropagation()
        const r = e.currentTarget.getBoundingClientRect()
        if (!r.width || !r.height) return
        const x = x0 + ((e.clientX - r.left) / r.width) * span, z = z0 + ((e.clientY - r.top) / r.height) * span
        putWaypoints(w => addWaypoint(w, Math.round(x * 10) / 10, Math.round(z * 10) / 10, newWaypointId()))
        setPlacing(false)
      }} style={{ position: 'absolute', inset: 0, cursor: 'crosshair', zIndex: 8, boxShadow: `inset 0 0 0 2px ${WAYPOINT_COLOUR}` }} />}
      {s.list.filter(w => inA(w.x, w.z)).map(w => (
        <MapIcon key={w.id} kind="waymark" fill={WAYPOINT_COLOUR} tip={w.name} label={w.name} data={{ 'data-waypoint-pin': w.id, 'data-picked': s.picked === w.id ? '1' : undefined }}
          ring={s.picked === w.id ? `0 0 0 3px ${WAYPOINT_COLOUR}88, 0 0 10px ${WAYPOINT_COLOUR}` : undefined}
          onClick={() => putWaypoints(v => pickWaypoint(v, w.id))}
          at={{ left: `${((w.x - x0) / span) * 100}%`, top: `${((w.z - z0) / span) * 100}%` }} />
      ))}
    </>
  )
}

const btn = (on = true): React.CSSProperties => ({
  flex: 1, padding: '4px 6px', borderRadius: 6, border: `1px solid ${H.rule}`, background: on ? 'rgba(255,250,235,0.75)' : 'rgba(255,250,235,0.3)',
  color: H.ink, font: 'inherit', fontSize: 12, fontWeight: 700, cursor: on ? 'pointer' : 'default', opacity: on ? 1 : 0.5,
})

/** The waypoints' own dropdown + Add / Rename / Delete (side column of the fold map). */
export function WaypointPicker({ labelStyle }: { labelStyle: React.CSSProperties }) {
  const s = useWaypoints(), placing = usePlacing(), cur = pickedWaypoint(s)
  const [naming, setNaming] = useState<string | null>(null)   // the draft name while Rename is open
  const full = s.list.length >= MAX_WAYPOINTS
  const save = () => { if (cur && naming !== null) putWaypoints(v => renameWaypoint(v, cur.id, naming)); setNaming(null) }
  return (
    <div data-waypoints style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
      <div style={labelStyle}>Waypoints <span style={{ opacity: 0.7 }}>{s.list.length} / {MAX_WAYPOINTS}</span></div>
      {naming !== null && cur ? (
        <input data-waypoint-name autoFocus onFocus={e => e.currentTarget.select()} value={naming} maxLength={WAYPOINT_NAME_MAX} onChange={e => setNaming(e.target.value)}
          onKeyDown={e => { e.stopPropagation(); if (e.key === 'Enter') save(); if (e.key === 'Escape') setNaming(null) }}
          style={{ font: 'inherit', fontSize: 12, padding: '4px 6px', borderRadius: 6, border: `1px solid ${H.rule}`, background: '#fffaf0', color: H.ink }} />
      ) : (
        <select data-waypoint-select aria-label="waypoints" value={s.picked ?? ''} onChange={e => putWaypoints(v => pickWaypoint(v, e.target.value || null))}
          style={{ font: 'inherit', fontSize: 12, fontWeight: 700, padding: '4px 6px', borderRadius: 6, border: `1px solid ${H.rule}`, background: '#fffaf0', color: H.ink }}>
          <option value="">None</option>
          {s.list.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
      )}
      <div style={{ display: 'flex', gap: 4 }}>
        {naming !== null && cur
          ? <><button type="button" data-waypoint-save onClick={save} style={btn()}>Save</button><button type="button" onClick={() => setNaming(null)} style={btn()}>Cancel</button></>
          : <>
              <button type="button" data-waypoint-add disabled={full && !placing} onClick={() => setPlacing(!placing)} style={btn(!full || placing)}>{placing ? 'Cancel' : 'Add'}</button>
              <button type="button" data-waypoint-rename disabled={!cur} onClick={() => cur && setNaming(cur.name)} style={btn(!!cur)}>Rename</button>
              <button type="button" data-waypoint-delete disabled={!cur} onClick={() => cur && putWaypoints(v => removeWaypoint(v, cur.id))} style={btn(!!cur)}>Delete</button>
            </>}
      </div>
      {placing && <div data-waypoint-hint style={{ opacity: 0.7, fontSize: 11 }}>Click the map to place it</div>}
    </div>
  )
}
