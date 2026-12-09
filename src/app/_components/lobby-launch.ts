// M520 s1 (Alex 12-09): the universal chord lobby's LAUNCH. "After Launch: search up to 300 s for other teams, then bots fill; a
// 'Launch now' (bots at once) option until beta. Abort cancels."
//   open       the lobby is up, the chord stands on the stage; Launch / Launch now / Abort
//   searching  in the line (the event's queue server): up to SEARCH_CAP_S for other teams, then bots fill. Launch now still works
//              (rush: bots at once); Abort leaves the line and goes back to open.
//   going      matched: walking into the match (nothing more to press)
//   closed     Abort from open: the lobby shuts
// PURE (no React, no clock): the component feeds events and the queue's ticket. Test: lobby-launch.test.ts.

/** how long the line searches for other teams before bots fill the empty seats (seconds) */
export const SEARCH_CAP_S = 300
/** 'Launch now' (bots at once) is offered until beta (Alex 12-09) */
export const LAUNCH_NOW_UNTIL_BETA = true
/** the search bar's segments (mock B's segmented bar) */
export const BAR_SEGMENTS = 15

export type LaunchPhase = 'open' | 'searching' | 'going' | 'closed'
export interface LaunchState { phase: LaunchPhase; rush: boolean }
export type LaunchEvent =
  | { type: 'launch' } | { type: 'launchNow' } | { type: 'abort' }
  | { type: 'matched' } | { type: 'left' }

export const LAUNCH_START: LaunchState = Object.freeze({ phase: 'open', rush: false }) as LaunchState

export function launchStep(s: LaunchState, e: LaunchEvent): LaunchState {
  if (s.phase === 'going' || s.phase === 'closed') return s   // nothing undoes a walk-in or a shut lobby
  switch (e.type) {
    case 'launch': return s.phase === 'open' ? { phase: 'searching', rush: false } : s
    case 'launchNow': return LAUNCH_NOW_UNTIL_BETA ? { phase: 'searching', rush: true } : s
    case 'abort': return s.phase === 'searching' ? { phase: 'open', rush: false } : { phase: 'closed', rush: false }
    case 'matched': return s.phase === 'searching' ? { phase: 'going', rush: s.rush } : s
    case 'left': return s.phase === 'searching' ? { phase: 'open', rush: false } : s   // the line dropped us (server restart / stale)
  }
}

/** seconds of search left (the line's own clock: waited / waitMs from the ticket), never past the cap, never below 0 */
export function searchLeftS(waitedMs: number, waitMs: number = SEARCH_CAP_S * 1000): number {
  const cap = Math.min(Math.max(0, waitMs), SEARCH_CAP_S * 1000)
  if (!Number.isFinite(waitedMs)) return Math.ceil(cap / 1000)
  return Math.max(0, Math.ceil((cap - Math.max(0, waitedMs)) / 1000))
}
/** segments lit on the bar for the search so far (0..n) */
export function barLit(waitedMs: number, waitMs: number = SEARCH_CAP_S * 1000, n = BAR_SEGMENTS): number {
  const cap = Math.min(Math.max(1, waitMs), SEARCH_CAP_S * 1000)
  return Math.max(0, Math.min(n, Math.floor((Math.max(0, waitedMs) / cap) * n)))
}
/** m:ss */
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, '0')}`

/** plain placeholders for @lark (dotted in the UI) */
export const LOBBY_LAUNCH_UI = {
  launch: 'Launch',
  launchNow: 'Launch now',
  abort: 'Abort',
  searching: 'Searching for keepers',
  fill: 'Bots fill the empty seats in {s}',
  rush: 'Bots are taking the empty seats',
  you: 'You',
  host: 'Host',
} as const
