'use client'
// ── BETA M347 s1: party pings on the fold map (ather/panels.tsx › FoldMap, the streamed-Wilds area view). In a party, a click on
// the map (not a drag: PanZoomBox swallows the click that ends a drag, and a pin keeps its own click) pings that map point;
// every standing ping shows as a ringed pin in the pinger's chord colour, fading with the world beam. M347 s3: every chord
// mate in the map's area is a small dot in their chord colour (the compass shows only those within CHORD_COMPASS_RANGE_M).
import { useEffect, useState, useSyncExternalStore } from 'react'
import { chordColour } from './chord'
import { seenPings, pingAlpha, pingAt, pingReady, pingRev, subscribePings } from './party-ping'
import { liveMates } from './party-ping-view'   // M347 s3: the chord mates show on the map (all of them; the compass only near)

const now = () => performance.now() / 1000
export const PING_MAP_HINT = 'Click the map to ping your chord · '   // Alex 12-01 (athernyx c33c2c9): the players' group is the CHORD; 'party' is the spirits' word

/** the map's own line, only while a party can hear a ping */
export function PingHint() {
  return pingReady() ? <span data-ping-hint>{PING_MAP_HINT}</span> : null
}

/** Inside the map's picture box: `x0` / `z0` = the world point at its top-left, `span` = metres across (square). */
export function MapPings({ x0, z0, span }: { x0: number; z0: number; span: number }) {
  const rev = useSyncExternalStore(subscribePings, pingRev, pingRev)
  const [tick, setTick] = useState(0)
  const live = seenPings(now())   // M364: a mate's aim ping only within 90 m
  const ready = pingReady()
  const mates = ready ? liveMates() : []
  useEffect(() => {
    if (!live.length && !ready) return   // in a chord the mates move: keep re-reading them
    const id = setInterval(() => setTick(k => k + 1), 250)
    return () => clearInterval(id)
  }, [rev, tick, live.length, ready])
  return (
    <>
      {ready && <div data-ping-map data-x0={x0} data-z0={z0} data-span={span} onClick={e => {
        const r = e.currentTarget.getBoundingClientRect()
        if (!r.width || !r.height) return
        pingAt(x0 + ((e.clientX - r.left) / r.width) * span, z0 + ((e.clientY - r.top) / r.height) * span)
      }} style={{ position: 'absolute', inset: 0, cursor: 'crosshair' }} />}
      {live.filter(p => p.x >= x0 && p.x <= x0 + span && p.z >= z0 && p.z <= z0 + span).map(p => {
        const col = chordColour(p.from)
        return (
          <div key={`${p.from}:${p.at}`} data-ping-pin={p.from} title={p.mine ? 'your ping' : `${p.name || 'a mate'}'s ping`} style={{
            position: 'absolute', left: `${((p.x - x0) / span) * 100}%`, top: `${((p.z - z0) / span) * 100}%`, width: 16, height: 16, margin: -8,
            borderRadius: 16, background: col, border: '2px solid #fff', boxShadow: `0 0 0 3px ${col}66, 0 0 10px ${col}`,
            opacity: pingAlpha(p.at, now()), pointerEvents: 'none',
          }} />
        )
      })}
      {mates.filter(m => m.x >= x0 && m.x <= x0 + span && m.z >= z0 && m.z <= z0 + span).map(m => {
        const col = chordColour(m.id)
        return (
          <div key={`mate:${m.id}`} data-mate-pin={m.id} title={m.name || 'a mate'} style={{
            position: 'absolute', left: `${((m.x - x0) / span) * 100}%`, top: `${((m.z - z0) / span) * 100}%`, width: 10, height: 10, margin: -5,
            borderRadius: 10, background: col, border: '2px solid #fff', boxShadow: '0 0 0 1px rgba(0,0,0,0.5)', pointerEvents: 'none',
          }} />
        )
      })}
    </>
  )
}
