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
let trio: DressTrio | null = null
const subs = new Set<() => void>()
/** What walks with this keeper, as this page knows it (null = this page does not know). Same trio = no notify. */
export function publishOwnTrio(t: DressTrio | null) {
  if (t === trio || (t && trio && key(t) === key(trio))) return
  trio = t
  subs.forEach(f => f())
}
export const ownTrio = () => trio
export const useOwnTrio = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, ownTrio, () => null)
