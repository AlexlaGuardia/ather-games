'use client'

// ── QUICK MATCH, the phone's side (BETA M391) ─────────────────────────────────
// Tap PLAY → POST /api/magi/quick {op:'join'} and keep polling it (the poll IS the join, idempotent)
// until the line says `seated`; then the page sits at that table code like a party table, and the
// regulars play the empty chairs. Cancel / leaving the table → {op:'leave'}.
// The guest id is per TAB (sessionStorage), so two tabs are two players; signed in, the server keys
// on the account instead and ignores it.

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Ticket } from './quick-match'

const POLL_MS = 1_500
const GUEST_KEY = 'magi:qm-guest'

function guestId(): string {
  try {
    let g = sessionStorage.getItem(GUEST_KEY)
    if (!g) { g = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join(''); sessionStorage.setItem(GUEST_KEY, g) }
    return g
  } catch { return 'tab' + Math.random().toString(36).slice(2, 14) }
}

/** null = a network blip (keep polling); { refused } = the server said no (a hidden tavern / a buy-in it does not take) */
async function post(body: Record<string, unknown>): Promise<Ticket | { refused: string } | null> {
  try {
    const r = await fetch('/api/magi/quick', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    if (r.ok) return (await r.json()) as Ticket
    if (r.status === 400 || r.status === 403) {
      const j = await r.json().catch(() => null) as { error?: string } | null
      return { refused: j?.error || 'That table is not open to you.' }
    }
    return null
  } catch { return null }
}

/** M392 s2: a tavern room to wait in (same tavern + same buy-in = same table); absent = the public line */
export interface QuickRoom { tavern: string; stake: number; games: number }

export interface QuickMatch {
  /** null = not in the line; 'joining' before the first answer */
  ticket: Ticket | 'joining' | null
  start: (room?: QuickRoom) => void
  /** the room asked for (null = the public line) */
  room: QuickRoom | null
  /** the server's refusal of the last start (hidden tavern / wrong buy-in) */
  refused: string | null
  cancel: () => void
  /** let go of the table the line gave you (on leaving it) */
  release: () => void
}

export function useQuickMatch(name: string, onSeated: (code: string) => void): QuickMatch {
  const [ticket, setTicket] = useState<Ticket | 'joining' | null>(null)
  const [room, setRoom] = useState<QuickRoom | null>(null)
  const [refused, setRefused] = useState<string | null>(null)
  const roomRef = useRef<QuickRoom | null>(null)
  const active = useRef(false)
  const seatedRef = useRef(onSeated)
  seatedRef.current = onSeated
  const nameRef = useRef(name)
  nameRef.current = name

  useEffect(() => {
    if (ticket === null || (ticket !== 'joining' && ticket.state !== 'waiting')) return
    let stop = false
    const poll = async () => {
      const r = roomRef.current
      const t = await post({ op: 'join', guest: guestId(), name: nameRef.current, ...(r ? { tavern: r.tavern, stake: r.stake, games: r.games } : {}) })
      if (stop || !active.current) return
      if (!t) { timer = setTimeout(poll, POLL_MS); return }
      if ('refused' in t) { active.current = false; setRefused(t.refused); setTicket(null); return }
      if (t.state === 'seated') { setTicket(t); seatedRef.current(t.code); return }
      setTicket(t)
    }
    let timer: ReturnType<typeof setTimeout> = setTimeout(poll, ticket === 'joining' ? 0 : POLL_MS)
    return () => { stop = true; clearTimeout(timer) }
  }, [ticket])

  const start = useCallback((r?: QuickRoom) => {
    roomRef.current = r ?? null; setRoom(r ?? null); setRefused(null)
    active.current = true; setTicket('joining')
  }, [])
  const cancel = useCallback(() => {
    active.current = false
    roomRef.current = null; setRoom(null)
    setTicket(null)
    void post({ op: 'leave', guest: guestId() })
  }, [])
  const release = cancel

  // a tab closed mid-wait: the server drops a waiter that stops polling, so nothing else is needed
  return { ticket, start, cancel, release, room, refused }
}
