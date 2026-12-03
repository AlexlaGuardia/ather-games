// Magi FEEL2 (Alex 12-03 "the feel is close but still needs work"): DEFAULT ON since M376 (Alex 12-03); ?feel2=0 = the old table.
// Pure helpers only (the phone table + page read these); no rule change, the engine is untouched.

/** On by default; ?feel2=0 (or false/off) turns the feel pass off. */
export function parseFeel2(search: string): boolean {
  const v = new URLSearchParams(search).get('feel2')
  return !(v === '0' || v === 'false' || v === 'off')
}

/** How long a regular "thinks" before a move. feel1 = the old pace (draw 800-1400, discard 260-460 ms);
 *  feel2 = quicker but still readable (draw 420-620, discard 200-300 ms), so a round of three regulars
 *  is ~2 s instead of ~4 s. `r` in [0,1). */
export function npcDelayMs(drawing: boolean, feel2: boolean, r: number): number {
  if (!feel2) return drawing ? 800 + r * 600 : 260 + r * 200
  return drawing ? 420 + r * 200 : 200 + r * 100
}

/** The game-over overlay waits this long under feel2 so the Magi call / last card lands as a moment first. */
export const REVEAL_DELAY_MS = 1500

/** A score counting up on the tally: 0 at `start`, `score` at `start + dur`, ease-out cubic between.
 *  Negative scores (a false call, -50) count down the same way. Integer out. */
export function tallyAt(score: number, elapsed: number, start: number, dur: number): number {
  if (elapsed <= start) return 0
  if (elapsed >= start + dur) return score
  const k = (elapsed - start) / dur
  return Math.round(score * (1 - Math.pow(1 - k, 3)))
}

/** Where a card that just reached your PENDING slot came from: the seat whose discard top it was a moment ago
 *  (you took a lit discard), else the deck (null). `prevTops` = each seat's discard top id, last render. */
export function pendingSource(prevTops: (string | null)[], cardId: string, seat: number): number | null {
  for (let s = 0; s < prevTops.length; s++) if (s !== seat && prevTops[s] === cardId) return s
  return null
}

/** Short buzz on phones that have it (Android); a no-op elsewhere (iOS Safari has no vibrate). */
export function buzz(pattern: number | number[]): void {
  try { if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(pattern) } catch { /* ignore */ }
}
