'use client'
// BETA M515 (Alex 12-09, M510 walk 1 #8): the first unlocked screen of a session is ONE friendly 'Click to play' card, not the
// paused-game 'Click to resume' pill. The first click on the game (or the first pointer lock, whichever comes first) retires the
// card for the rest of the tab's session (sessionStorage, so the continent hop after the creator and a later reload keep it
// retired); after that an unlocked screen shows the page's own 'Click to resume' pill as before.
// Words are PLACEHOLDERS for @lark (CLICK_TO_PLAY below).
import { useSyncExternalStore } from 'react'

export const CLICK_TO_PLAY = 'Click to play'   // placeholder, @lark
export const CLICK_PLAYED_KEY = 'open.clickToPlay'   // sessionStorage, this tab only

let played: boolean | null = null
const subs = new Set<() => void>()
function store(): Storage | null { try { return typeof sessionStorage === 'undefined' ? null : sessionStorage } catch { return null } }

/** true once this tab's session has had its first click on the game */
export function clickPlayed(): boolean {
  if (played === null) { try { played = store()?.getItem(CLICK_PLAYED_KEY) === '1' } catch { played = false } }
  return played
}
/** the first click (or lock): retires the card for the session. Idempotent. */
export function markClickPlayed(): void {
  if (clickPlayed()) return
  played = true
  try { store()?.setItem(CLICK_PLAYED_KEY, '1') } catch { /* private mode: this page still remembers */ }
  subs.forEach(f => f())
}
/** test hook: forget the module's copy (the next read goes back to storage) */
export function resetClickPlayedForTest(): void { played = null }

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useClickPlayed = () => useSyncExternalStore(subscribe, clickPlayed, () => true)   // server: no card (it hydrates in)

/** which centre prompt an unlocked, unpaused screen shows: the first-load card, or the resume pill */
export function centrePrompt(o: { unlocked: boolean; played: boolean }): 'card' | 'resume' | null {
  if (!o.unlocked) return null
  return o.played ? 'resume' : 'card'
}

export function ClickToPlayCard() {
  return (
    <div data-click-play style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
      <div style={{ padding: '16px 34px', borderRadius: 12, background: 'rgba(12,16,20,0.72)', border: '1px solid rgba(212,168,67,0.45)', boxShadow: '0 8px 30px rgba(0,0,0,0.35)',
        color: '#f4efe2', font: '600 20px var(--font-game), system-ui', letterSpacing: '0.12em', textAlign: 'center' }}>
        {CLICK_TO_PLAY}
      </div>
    </div>
  )
}
