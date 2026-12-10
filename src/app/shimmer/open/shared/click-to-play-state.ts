// BETA M515: the first-load card's pure half (words + the session store + the centre-prompt choice), kept apart from the component
// so node checks and tests can import it (the component pulls the Carved Hearth kit, which imports CSS).
// Words: SIGNED lark batch 12-09d (Alex 12-10), MAIN lines, word for word (/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-09d.md;
// click-to-play.test.ts reads the canon file and checks these match).
export const COPY = {
  title: 'Click to play',                                              // click-play:title MAIN
  sub: '"W" "A" "S" "D" to move · mouse to look · "Esc" to pause',     // click-play:sub MAIN
} as const
export const CLICK_TO_PLAY = COPY.title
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
export const subscribeClickPlayed = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

/** which centre prompt an unlocked, unpaused screen shows: the first-load card, or the resume pill */
export function centrePrompt(o: { unlocked: boolean; played: boolean }): 'card' | 'resume' | null {
  if (!o.unlocked) return null
  return o.played ? 'resume' : 'card'
}
