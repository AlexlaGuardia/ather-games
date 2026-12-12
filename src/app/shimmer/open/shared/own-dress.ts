// M411 s4: THIS KEEPER'S DRESS, sent to the chord's party lobby from IN THE GAME too (not only from the landing lobby), so a mate
// standing on the landing stage draws you in your own body with your own trio while you play. shimmer-server lobby.clean_dress
// caps + cleans it (the s2 server; no server change). The trio is the one this page already tells its peers (remote-spirits
// useShareTrio publishes it here); a page that never publishes one (no grimoire on it) sends NO dress, so it never wipes the trio
// a mate saw: the server keeps a member's last dress.
import { useSyncExternalStore } from 'react'
import { packLook, type Look } from './keeper-look'
import type { LobbyDress } from '@/lib/party-lobby'

export type DressTrio = readonly { sp: string; el?: string; aw?: string }[]

/** The dress for a look + trio; null when the trio is not known on this page (send nothing rather than an empty trio). */
export function ownDress(look: Look | null, trio: DressTrio | null): LobbyDress | null {
  if (!trio) return null
  return { k: look ? packLook(look) : '', t: trio.slice(0, 3).map(e => ({ sp: e.sp, ...(e.el ? { el: e.el } : {}), ...(e.aw ? { aw: e.aw } : {}) })) }
}

const key = (t: DressTrio | null) => (t ? t.map(e => `${e.sp}.${e.el ?? ''}.${e.aw ?? ''}`).join('|') : '')
// M520 s4: the trio this TAB last published rides a page change (sessionStorage). The server keeps a member's dress only while
// a socket holds the seat: a walk from the Ather to the continent closes the old socket before the new one joins, the seat is
// dropped with its dress, and the continent (no grimoire, never publishes) sent none, so the mate's Crucible lobby drew the
// host as a name with no body (edesk prod run m520-lobby-check-world-1212-105730-3479657). Per tab, not per keeper: a fresh
// tab knows nothing until its own page publishes, as before.
export const TRIO_SESSION_KEY = 'ather:own-trio'
const TOKEN = /^[\w-]{1,16}$/   // shimmer-server lobby.clean_dress: [A-Za-z0-9_-], <= 16
/** a stored trio, cleaned (junk = null: send nothing rather than something wrong) */
export function storedTrio(raw: string | null): DressTrio | null {
  if (!raw) return null
  try {
    const v = JSON.parse(raw)
    if (!Array.isArray(v) || v.length > 3) return null
    const out: { sp: string; el?: string; aw?: string }[] = []
    for (const e of v) {
      if (!e || typeof e.sp !== 'string' || !TOKEN.test(e.sp)) return null
      if ((e.el !== undefined && (typeof e.el !== 'string' || !TOKEN.test(e.el))) || (e.aw !== undefined && (typeof e.aw !== 'string' || !TOKEN.test(e.aw)))) return null
      out.push({ sp: e.sp, ...(e.el ? { el: e.el } : {}), ...(e.aw ? { aw: e.aw } : {}) })
    }
    return out
  } catch { return null }
}
const session = (): Storage | null => { try { return typeof sessionStorage === 'undefined' ? null : sessionStorage } catch { return null } }
let trio: DressTrio | null = null
let loaded = false
const subs = new Set<() => void>()
/** What walks with this keeper, as this page knows it (null = this page does not know). Same trio = no notify. */
export function publishOwnTrio(t: DressTrio | null) {
  ownTrio()
  if (t === trio || (t && trio && key(t) === key(trio))) return
  trio = t
  if (t) try { session()?.setItem(TRIO_SESSION_KEY, JSON.stringify(t.slice(0, 3))) } catch { /* full / private: this page only */ }
  subs.forEach(f => f())
}
/** this page's trio, else the one this tab published last (a page change), else null */
export const ownTrio = () => {
  if (!loaded) { loaded = true; if (!trio) try { trio = storedTrio(session()?.getItem(TRIO_SESSION_KEY) ?? null) } catch { /* none */ } }
  return trio
}
/** tests only: forget this page's trio (as a fresh page load would) */
export function reloadOwnTrioForTest() { trio = null; loaded = false }
export const useOwnTrio = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, ownTrio, () => null)
