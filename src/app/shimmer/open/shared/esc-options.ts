// BETA M446 s6 (play-M145): when does an Escape open the Options menu? Pure, so the rule is tested (esc-options.test.ts).
// The rule (Alex's, from the brief): Esc closes whatever is open (a talk, a panel, a tour); Options opens on an Esc only when
// NOTHING is open. The hook (options.tsx useOptionsKeys) waits ~120 ms before it opens (the Esc that frees the mouse must not
// open it, see there), so the open is asked TWICE: at the key, and again when the wait ends, against the page's LIVE busy.
// Before this the wait asked only about the mouse: an Esc read against a stale 'nothing open' (a talk that opened in the same
// beat, a slow box whose effect had not re-run yet) opened the menu over the talk, and its answers then sat under the menu.

export type EscAtKey = 'close' | 'ignore' | 'wait'

/** The keypress: the menu is up -> close it; something else is open or the mouse is still held -> leave it to them; else wait. */
export function escAtKey(s: { optionsOpen: boolean; busy: boolean; locked: boolean }): EscAtKey {
  if (s.optionsOpen) return 'close'
  if (s.busy || s.locked) return 'ignore'
  return 'wait'
}

/** The wait's end: open only if still nothing is open, the mouse is free and this Esc was not the one that freed it. */
/** M521: `spent` = a panel or talk closed on this very Esc (options.tsx spendEsc): one Esc closes one thing, never Options too */
export function escOpensAfterWait(s: { busy: boolean; locked: boolean; unlockedNear: boolean; optionsOpen: boolean; spent?: boolean }): boolean {
  return !s.busy && !s.locked && !s.unlockedNear && !s.optionsOpen && !s.spent
}
