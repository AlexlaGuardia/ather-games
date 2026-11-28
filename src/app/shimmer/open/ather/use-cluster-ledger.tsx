'use client'
// BETA M161: the socket-free half of the cluster's one Wilds ledger (cluster-ledger.ts is the pure half, /api/cluster/ledger the
// record). While this keeper stands in a cluster it sends what its own save holds and writes the cluster's record back into its own
// save: on a timer, and soon after its own spread ledger changes (a clear). Writing back every time IS "leave keeps everything".
// The spread ledger lives in the page's state (it saves it), so the page applies it; the clue count is written here, into the
// infection save the infection hook re-reads every tick (the page never reads that save itself).
// s2: the grey's retakes / lost zones come back through the same spread write, and the settlement infection (held / saved / lost
// places + clocks) through the same infection write; what she sent rides along so her own newer step is never undone.
import { useEffect, useRef } from 'react'
import { contribution, infectOf, intoInfection, intoSpread, parseLedger, type ClusterLedger } from './cluster-ledger'
import { loadInfection, saveInfection } from './infection'
import type { SpreadState } from './spread'
import type { SpreadMap } from './spread-map'

export const LEDGER_SYNC_MS = 10_000
/** after a change in this keeper's own ledger: send it this soon (one clear = one step for all, without the timer's wait) */
export const LEDGER_SOON_MS = 1_200

export function useClusterLedger(o: {
  /** standing in a cluster, on her own ground (not visiting) */
  on: boolean
  spread: () => SpreadState | null
  smap: () => SpreadMap
  season: () => number | null
  /** the page writes the merged spread ledger + map into its own state and save */
  apply: (s: SpreadState, m: SpreadMap) => void
  /** changes when this keeper's own clear list changes */
  rev: string
}): void {
  const live = useRef(o); live.current = o
  const last = useRef<ClusterLedger | null>(null)
  const busy = useRef(false)
  const sync = useRef(async () => {
    const { on, spread, smap, season } = live.current
    const s = spread(); if (!on || !s || busy.current) return null
    const sn = season(), inf = sn === null ? null : loadInfection(sn)
    busy.current = true
    try {
      const sent = inf ? infectOf(inf) : null
      const r = await fetch('/api/cluster/ledger', { method: 'POST', cache: 'no-store', headers: { 'content-type': 'application/json' }, body: JSON.stringify(contribution(s, smap(), inf?.told ?? 0, inf)) })
      if (!r.ok) return null
      const l = parseLedger((await r.json().catch(() => null))?.ledger)
      if (!l || !live.current.on) return null
      last.current = l
      const s1 = live.current.spread(); if (!s1) return l   // re-read: a clear may have landed while the request was out
      const sn1 = live.current.season()
      const m = intoSpread(s1, live.current.smap(), l, sn1)
      if (m.added.length || m.retaken.length || m.fell.length) live.current.apply(m.s, m.m)
      if (sn1 !== null) { const i0 = loadInfection(sn1), i1 = intoInfection(i0, l, sn1 === sn ? sent : null); if (i1 !== i0) saveInfection(i1) }
      return l
    } catch { return null } finally { busy.current = false }
  })
  useEffect(() => {
    if (!o.on) { last.current = null; return }
    void sync.current()
    const id = setInterval(() => void sync.current(), LEDGER_SYNC_MS)
    return () => clearInterval(id)
  }, [o.on])
  useEffect(() => {
    if (!o.on) return
    const t = setTimeout(() => void sync.current(), LEDGER_SOON_MS)
    return () => clearTimeout(t)
  }, [o.on, o.rev])
  useEffect(() => {   // checks read it (m262-cluster-merge-check M161 leg): the last record heard, and a sync now
    const g = window as unknown as { __clusterLedger?: unknown }
    g.__clusterLedger = { last: () => last.current, sync: () => sync.current(), on: () => live.current.on }
  }, [])
}
