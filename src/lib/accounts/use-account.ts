'use client'

import { useCallback, useEffect, useState } from 'react'
import { setSaveOwner } from '@/lib/save-slot'

// Client-side view of "who am I". One fetch of /api/auth/session on mount; null means
// signed out, which is a normal state, not an error — every caller must render fine without
// an account.

export interface AccountSession {
  user_id: string
  username: string | null
  character_id: string | null
  avatar: string | null
}

// ── BETA M349 (Alex 12-01): a keeper who signs up / claims a name AFTER the page loaded kept the guest name in the chord
// until they left and rang back in. Every useAccount() instance read the session ONCE on mount, so a name claimed in
// another tab (The Room) or by another instance on this page never reached the chord's sockets (play-together.tsx
// OpenSocial, open-mp.tsx). Now each instance re-reads it when the tab comes back to the front (visible / focus), when any
// instance on this page says it changed (ACCOUNT_EVENT), and when another tab of this site says so (BroadcastChannel).
// A changed username re-keys the sockets' name in place (same lobby key, same /ws id): the mates see the new name, the
// keeper never leaves the chord. No storage key: the channel carries no state, only "read it again".
export const ACCOUNT_EVENT = 'ather:account'
const ACCOUNT_CHANNEL = 'ather-account'
/** Same "who am I" for the purposes of every consumer (ids + name + look). Pure. */
export function sameSession(a: AccountSession | null, b: AccountSession | null): boolean {
  if (!a || !b) return a === b
  return a.user_id === b.user_id && a.username === b.username && a.character_id === b.character_id && a.avatar === b.avatar
}
/** Tell every useAccount() here and in this site's other tabs to read the session again. */
export function announceAccountChange(): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(ACCOUNT_EVENT))
  try { const c = new BroadcastChannel(ACCOUNT_CHANNEL); c.postMessage('changed'); c.close() } catch { /* old browser: focus still re-reads */ }
}

export interface UseAccount {
  session: AccountSession | null
  loading: boolean
  signIn: () => void
  signOut: () => Promise<void>
  claimName: (username: string, characterId?: string) => Promise<{ ok: boolean; error?: string }>
  deleteAccount: () => Promise<{ ok: boolean; error?: string }>
  refresh: () => Promise<void>
}

export function useAccount(): UseAccount {
  const [session, setSession] = useState<AccountSession | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/session', { cache: 'no-store' })
      const data = (await res.json()) as { session: AccountSession | null }
      const next = data.session ?? null
      setSession(cur => (sameSession(cur, next) ? cur : next))   // keep the object when nothing changed: no socket churn
    } catch {
      setSession(null) // offline or server down — play on, anonymously
    }
    setLoading(false)
  }, [])

  useEffect(() => { refresh() }, [refresh])
  // M349: read it again when the keeper comes back to this tab, or when anything says the account changed
  useEffect(() => {
    const again = () => { void refresh() }
    const onVis = () => { if (document.visibilityState === 'visible') again() }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('focus', again)
    window.addEventListener(ACCOUNT_EVENT, again)
    let ch: BroadcastChannel | null = null
    try { ch = new BroadcastChannel(ACCOUNT_CHANNEL); ch.onmessage = again } catch { /* no channel: focus still re-reads */ }
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('focus', again)
      window.removeEventListener(ACCOUNT_EVENT, again)
      try { ch?.close() } catch { /* closed */ }
    }
  }, [refresh])

  const signIn = useCallback(() => {
    // Full-page redirect (OAuth cannot happen in a fetch); come back to exactly this page.
    const next = window.location.pathname + window.location.search
    window.location.href = `/api/auth/google/start?next=${encodeURIComponent(next)}`
  }, [])

  const signOut = useCallback(async () => {
    try { await fetch('/api/auth/logout', { method: 'POST' }) } catch { /* cookie may outlive this */ }
    setSession(null)
    // ★ AND THE SAVE OWNER WITH IT (2026-08-23). Sign-out does NOT reload the page — it only clears
    // React state — so without this the purse and every other scoped slot would keep reading and
    // WRITING into the account that just left, for as long as the tab stays open. Sign-IN needs no
    // equivalent: it is a full-page OAuth redirect, so `SaveOwnerBoot` runs again from scratch.
    setSaveOwner(null)
    announceAccountChange()
  }, [])

  const claimName = useCallback(async (username: string, characterId?: string) => {
    try {
      const res = await fetch('/api/shimmerfile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, characterId }),
      })
      const data = (await res.json()) as { error?: string; shimmerfile?: { username: string; character_id: string | null; user_id: string } }
      if (!res.ok || !data.shimmerfile) return { ok: false, error: data.error ?? 'Could not claim that name' }
      setSession(s => (s ? { ...s, username: data.shimmerfile!.username, character_id: data.shimmerfile!.character_id } : s))
      announceAccountChange()   // M349: the chord's sockets (another instance, another tab) take the new name
      return { ok: true }
    } catch {
      return { ok: false, error: 'Network error' }
    }
  }, [])

  const deleteAccount = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/account', { method: 'DELETE' })
      if (!res.ok) return { ok: false, error: 'Could not delete the account' }
      setSession(null)
      return { ok: true }
    } catch {
      return { ok: false, error: 'Network error' }
    }
  }, [])

  return { session, loading, signIn, signOut, claimName, deleteAccount, refresh }
}
