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

async function post(body: Record<string, unknown>): Promise<Ticket | null> {
  try {
    const r = await fetch('/api/magi/quick', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    return r.ok ? (await r.json()) as Ticket : null
  } catch { return null }
}

export interface QuickMatch {
  /** null = not in the line; 'joining' before the first answer */
  ticket: Ticket | 'joining' | null
  start: () => void
  cancel: () => void
  /** let go of the table the line gave you (on leaving it) */
  release: () => void
}

export function useQuickMatch(name: string, onSeated: (code: string) => void): QuickMatch {
  const [ticket, setTicket] = useState<Ticket | 'joining' | null>(null)
  const active = useRef(false)
  const seatedRef = useRef(onSeated)
  seatedRef.current = onSeated
  const nameRef = useRef(name)
  nameRef.current = name

  useEffect(() => {
    if (ticket === null || (ticket !== 'joining' && ticket.state !== 'waiting')) return
    let stop = false
    const poll = async () => {
      const t = await post({ op: 'join', guest: guestId(), name: nameRef.current })
      if (stop || !active.current) return
      if (!t) { timer = setTimeout(poll, POLL_MS); return }
      if (t.state === 'seated') { setTicket(t); seatedRef.current(t.code); return }
      setTicket(t)
    }
    let timer: ReturnType<typeof setTimeout> = setTimeout(poll, ticket === 'joining' ? 0 : POLL_MS)
    return () => { stop = true; clearTimeout(timer) }
  }, [ticket])

  const start = useCallback(() => { active.current = true; setTicket('joining') }, [])
  const cancel = useCallback(() => {
    active.current = false
    setTicket(null)
    void post({ op: 'leave', guest: guestId() })
  }, [])
  const release = cancel

  // a tab closed mid-wait: the server drops a waiter that stops polling, so nothing else is needed
  return { ticket, start, cancel, release }
}
