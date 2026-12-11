// Magi FEEL2 (Alex 12-03 "the feel is close but still needs work"): DEFAULT ON since M376 (Alex 12-03); ?feel2=0 = the old table.
// Pure helpers only (the phone table + page read these); no rule change, the engine is untouched.

/** On by default; ?feel2=0 (or false/off) turns the feel pass off. */
export function parseFeel2(search: string): boolean {
  const v = new URLSearchParams(search).get('feel2')
  return !(v === '0' || v === 'false' || v === 'off')
}

// ── M543 COZY PACE (Alex 12-10 eve: "a real pause between every player's move so a match feels cozy, not a speed run").
// THE ONE PLACE TO TUNE THE TABLE'S PACE. Every number is milliseconds; a [lo, hi] pair = a random spread per move.
// Only the regulars (bots) wait: your own turn never waits on any of these.
export const MAGI_PACE = {
  /** a regular's turn begins: its seat lights, the thinking dots run, then it draws. This is also the hand-off beat
   *  after the previous player's discard, so no two moves at the table land closer than its low end. */
  thinkMs: [1200, 2000] as const,
  /** after a regular's draw lands (the card travels to its seat), before its discard: the discard is its own moment */
  discardBeatMs: [1000, 1400] as const,
  /** how long a regular's discard takes to travel onto its pile and land (the phone table's drop + ring) */
  landMs: 520,
  /** a regular's drawn card flying from the deck (or a discard) to its seat */
  drawFlyMs: 480,
  /** how long the "Bo drew from deck" line stays up */
  toastMs: 1800,
} as const

/** ?cozy=0 (or false/off) = the quick pace before M543 (feel2's), for comparing; default on. */
export function parseCozy(search: string): boolean {
  const v = new URLSearchParams(search).get('cozy')
  return !(v === '0' || v === 'false' || v === 'off')
}

const spread = (lohi: readonly [number, number], r: number) => lohi[0] + r * (lohi[1] - lohi[0])

/** How long a regular waits before a move. `r` in [0,1).
 *  cozy (default, M543) = MAGI_PACE: think 1.2-2 s before the draw, 1-1.4 s before the discard.
 *  cozy off: feel1 = the old pace (draw 800-1400, discard 260-460 ms); feel2 = quick (draw 420-620, discard 200-300 ms). */
export function npcDelayMs(drawing: boolean, feel2: boolean, r: number, cozy = true): number {
  if (cozy) return spread(drawing ? MAGI_PACE.thinkMs : MAGI_PACE.discardBeatMs, r)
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
