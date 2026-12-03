'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { getMarks, addMarks, spendMarks, setMarks, MARKS_EVENT } from './wallet'
import { saveOwnerResolved, SAVE_OWNER_EVENT } from './save-slot'

// The Magi table's purse (BETA M368 s3). Signed in: the ONE server purse (/api/purse, lib/accounts/purse.ts), the same
// Marks the keeper's ledger mirrors in the open world; the server checks every buy-in and pays every table once.
// Signed out: the old browser purse, shown as PLAY COINS, never as Marks (`real: false`).
//
// Migration: the first signed-in visit pours this browser's old Magi purse (lib/wallet.ts, per account) into the server
// purse under source 'magi:local' (the server refuses a second pour), then the local purse is retired to 0.
// A player who never had one (local 0, card save never seeded) gets the old one-time welcome stake through the same door.

export interface Purse {
  marks: number
  loading: boolean
  /** true = the server purse (real Marks); false = local play coins */
  real: boolean
  spend: (n: number) => Promise<boolean>
  /** sit down: buy-in checked by the server. Answers false when refused (not enough Marks). */
  buyIn: (table: string, stake: number) => Promise<boolean>
  /** the table ended: the server pays once. Answers what was paid. */
  settle: (table: string, won: boolean, score: number, guestPrize: number) => Promise<number>
  /** M389: a server route that moved the purse itself (a packet bought) hands back the new balance */
  sync: (marks: number) => void
}

async function post(body: Record<string, unknown>): Promise<{ ok: boolean; j: Record<string, unknown> }> {
  try {
    const r = await fetch('/api/purse', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    const j = (await r.json().catch(() => ({}))) as Record<string, unknown>
    return { ok: r.ok, j }
  } catch { return { ok: false, j: {} } }
}

export function usePurse(welcomeStake: number, cardSaveSeeded: () => boolean | null): Purse {
  const [marks, setM] = useState(0)
  const [loading, setLoading] = useState(true)
  const [real, setReal] = useState(false)
  const realRef = useRef(false)
  const started = useRef(false)

  useEffect(() => {
    let alive = true
    const localSync = () => { if (!realRef.current) setM(getMarks()) }
    const boot = async () => {
      if (started.current || !saveOwnerResolved()) return
      const seeded = cardSaveSeeded()
      if (seeded === null) return                     // the card save has not answered yet
      started.current = true
      let r: Response | null = null
      try { r = await fetch('/api/purse', { cache: 'no-store' }) } catch { r = null }
      if (!alive) return
      if (!r || !r.ok) { setM(getMarks()); setLoading(false); return }   // signed out / offline: local play coins
      const p = (await r.json()) as { marks: number; migrated: string[] }
      let m = p.marks
      if (!p.migrated.includes('magi:local')) {
        const local = getMarks()
        const amount = local > 0 ? local : (seeded ? 0 : welcomeStake)
        const g = await post({ op: 'migrate', source: 'magi:local', amount })
        if (g.ok) { m = Number(g.j.marks); if (local > 0) setMarks(0) }   // retired: the coins live on the server now
        else if (typeof g.j.marks === 'number') m = g.j.marks
      }
      if (!alive) return
      realRef.current = true
      setReal(true); setM(m); setLoading(false)
    }
    void boot()
    const onOwner = () => { void boot() }
    window.addEventListener(SAVE_OWNER_EVENT, onOwner)
    window.addEventListener(MARKS_EVENT, localSync)
    const poll = setInterval(() => { void boot() }, 250)   // waits on the card save's answer; boot() is once-only
    return () => { alive = false; clearInterval(poll); window.removeEventListener(SAVE_OWNER_EVENT, onOwner); window.removeEventListener(MARKS_EVENT, localSync) }
  }, [welcomeStake, cardSaveSeeded])

  const take = (j: Record<string, unknown>) => { if (typeof j.marks === 'number') setM(j.marks) }

  const spend = useCallback(async (n: number) => {
    if (!realRef.current) { const ok = spendMarks(n); setM(getMarks()); return ok }
    const r = await post({ op: 'spend', amount: n }); take(r.j); return r.ok
  }, [])

  const buyIn = useCallback(async (table: string, stake: number) => {
    if (!realRef.current) { if (stake > 0 && !spendMarks(stake)) return false; setM(getMarks()); return true }
    const r = await post({ op: 'buyin', table, stake }); take(r.j); return r.ok
  }, [])

  const settle = useCallback(async (table: string, won: boolean, score: number, guestPrize: number) => {
    if (!realRef.current) { addMarks(guestPrize); setM(getMarks()); return guestPrize }
    const r = await post({ op: 'settle', table, won, score }); take(r.j)
    return r.ok ? Number(r.j.paid ?? 0) : 0
  }, [])

  const sync = useCallback((m: number) => { if (realRef.current && Number.isFinite(m)) setM(m) }, [])

  return { marks, loading, real, spend, buyIn, settle, sync }
}
